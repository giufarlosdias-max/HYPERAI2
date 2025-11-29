import { storage } from "./storage";
import { whatsappService } from "./whatsappService";
import type { Subscription, Plan, Office, SubscriptionInvoice } from "@shared/schema";

export interface BillingResult {
  success: boolean;
  invoicesGenerated: number;
  errors: string[];
}

function calculateNextBillingDate(currentDate: Date, periodicity: string): Date {
  const next = new Date(currentDate);
  switch (periodicity) {
    case 'weekly':
      next.setDate(next.getDate() + 7);
      break;
    case 'biweekly':
      next.setDate(next.getDate() + 14);
      break;
    case 'monthly':
      next.setMonth(next.getMonth() + 1);
      break;
    case 'quarterly':
      next.setMonth(next.getMonth() + 3);
      break;
    case 'semiannual':
      next.setMonth(next.getMonth() + 6);
      break;
    case 'annual':
      next.setFullYear(next.getFullYear() + 1);
      break;
    default:
      next.setMonth(next.getMonth() + 1);
  }
  return next;
}

function getPeriodicityLabel(periodicity: string): string {
  const labels: Record<string, string> = {
    weekly: 'Semanal',
    biweekly: 'Quinzenal',
    monthly: 'Mensal',
    quarterly: 'Trimestral',
    semiannual: 'Semestral',
    annual: 'Anual',
  };
  return labels[periodicity] || 'Mensal';
}

async function generateInvoiceNumber(): Promise<string> {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `SUB-${year}${month}-${random}`;
}

export const billingService = {
  async generateRecurringInvoices(): Promise<BillingResult> {
    const result: BillingResult = {
      success: true,
      invoicesGenerated: 0,
      errors: [],
    };

    try {
      const subscriptions = await storage.getSubscriptions();
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      for (const subscription of subscriptions) {
        if (subscription.status !== 'active') continue;

        const nextBilling = new Date(subscription.nextBillingDate);
        const nextBillingDay = new Date(nextBilling.getFullYear(), nextBilling.getMonth(), nextBilling.getDate());

        if (nextBillingDay <= today) {
          try {
            const plan = await storage.getPlan(subscription.planId);
            if (!plan) {
              result.errors.push(`Plano não encontrado para assinatura ${subscription.id}`);
              continue;
            }

            const office = await storage.getOffice(subscription.officeId);
            if (!office) {
              result.errors.push(`Escritório não encontrado para assinatura ${subscription.id}`);
              continue;
            }

            const invoiceNumber = await generateInvoiceNumber();
            const dueDate = new Date(now);
            dueDate.setDate(dueDate.getDate() + 7);

            const invoice = await storage.createSubscriptionInvoice({
              subscriptionId: subscription.id,
              officeId: subscription.officeId,
              invoiceNumber,
              amount: plan.price,
              status: 'pending',
              dueDate,
              remindersSent: 0,
            });

            const newNextBilling = calculateNextBillingDate(now, plan.periodicity);
            await storage.updateSubscription(subscription.id, {
              nextBillingDate: newNextBilling,
              currentPeriodStart: now,
              currentPeriodEnd: newNextBilling,
            });

            if (office.ownerWhatsapp) {
              const message = `🧾 *Nova Fatura de Assinatura*\n\n` +
                `📋 Fatura: ${invoiceNumber}\n` +
                `📦 Plano: ${plan.name} (${getPeriodicityLabel(plan.periodicity)})\n` +
                `💰 Valor: R$ ${parseFloat(plan.price).toFixed(2).replace('.', ',')}\n` +
                `📅 Vencimento: ${dueDate.toLocaleDateString('pt-BR')}\n\n` +
                `Acesse o painel para mais detalhes.`;
              
              await whatsappService.sendText(office.ownerWhatsapp, message);
            }

            result.invoicesGenerated++;
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
            result.errors.push(`Erro ao gerar fatura para assinatura ${subscription.id}: ${errorMessage}`);
          }
        }
      }
    } catch (error) {
      result.success = false;
      const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
      result.errors.push(`Erro geral no billing: ${errorMessage}`);
    }

    return result;
  },

  async sendBillingReminders(): Promise<{ sent: number; errors: string[] }> {
    const result = { sent: 0, errors: [] as string[] };

    try {
      const invoices = await storage.getSubscriptionInvoices();
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      for (const invoice of invoices) {
        if (invoice.status !== 'pending') continue;

        const dueDate = new Date(invoice.dueDate);
        const dueDateDay = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate());
        const diffTime = dueDateDay.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        let shouldSendReminder = false;
        let reminderType = '';

        if (diffDays === 3 && (invoice.remindersSent || 0) < 1) {
          shouldSendReminder = true;
          reminderType = '3 dias antes';
        } else if (diffDays === 0 && (invoice.remindersSent || 0) < 2) {
          shouldSendReminder = true;
          reminderType = 'no dia';
        } else if (diffDays === -7 && (invoice.remindersSent || 0) < 3) {
          shouldSendReminder = true;
          reminderType = '7 dias após vencimento';
          await storage.updateSubscriptionInvoice(invoice.id, { status: 'overdue' });
          
          const subscription = await storage.getSubscription(invoice.subscriptionId);
          if (subscription && subscription.status === 'active') {
            await storage.updateSubscription(subscription.id, { status: 'past_due' });
          }
        }

        if (shouldSendReminder) {
          const office = await storage.getOffice(invoice.officeId);
          if (office?.ownerWhatsapp) {
            const isOverdue = diffDays < 0;
            const emoji = isOverdue ? '⚠️' : '📢';
            const urgency = isOverdue ? 'URGENTE: ' : '';
            
            const message = `${emoji} *${urgency}Lembrete de Fatura*\n\n` +
              `📋 Fatura: ${invoice.invoiceNumber}\n` +
              `💰 Valor: R$ ${parseFloat(invoice.amount).toFixed(2).replace('.', ',')}\n` +
              `📅 Vencimento: ${dueDate.toLocaleDateString('pt-BR')}\n` +
              `📍 Status: ${isOverdue ? 'VENCIDA' : 'Pendente'}\n\n` +
              `${isOverdue ? 
                'Sua fatura está vencida. Regularize para evitar bloqueio.' : 
                'Lembre-se de efetuar o pagamento até a data de vencimento.'}`;

            await whatsappService.sendText(office.ownerWhatsapp, message);
            await storage.updateSubscriptionInvoice(invoice.id, {
              remindersSent: (invoice.remindersSent || 0) + 1,
              lastReminderAt: now,
            });
            result.sent++;
          }
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
      result.errors.push(`Erro ao enviar lembretes: ${errorMessage}`);
    }

    return result;
  },

  async blockOverdueOffices(): Promise<{ blocked: number; errors: string[] }> {
    const result = { blocked: 0, errors: [] as string[] };

    try {
      const subscriptions = await storage.getSubscriptions();
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      for (const subscription of subscriptions) {
        if (subscription.status !== 'past_due') continue;

        const invoices = await storage.getSubscriptionInvoicesBySubscription(subscription.id);
        const overdueInvoices = invoices.filter(inv => {
          const dueDate = new Date(inv.dueDate);
          const diffTime = today.getTime() - dueDate.getTime();
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          return inv.status === 'overdue' && diffDays >= 15;
        });

        if (overdueInvoices.length > 0) {
          await storage.updateSubscription(subscription.id, {
            status: 'blocked',
            blockedAt: now,
            blockedReason: 'Faturas vencidas há mais de 15 dias',
          });

          await storage.updateOffice(subscription.officeId, { isActive: false });

          const office = await storage.getOffice(subscription.officeId);
          if (office?.ownerWhatsapp) {
            const message = `🚫 *Escritório Bloqueado*\n\n` +
              `Seu escritório "${office.name}" foi bloqueado devido a faturas vencidas.\n\n` +
              `Regularize suas pendências para reativar o acesso.\n` +
              `Entre em contato conosco para mais informações.`;
            
            await whatsappService.sendText(office.ownerWhatsapp, message);
          }

          result.blocked++;
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
      result.errors.push(`Erro ao bloquear escritórios: ${errorMessage}`);
    }

    return result;
  },

  async unblockOffice(subscriptionId: string): Promise<boolean> {
    try {
      const subscription = await storage.getSubscription(subscriptionId);
      if (!subscription) return false;

      await storage.updateSubscription(subscriptionId, {
        status: 'active',
        blockedAt: undefined,
        blockedReason: undefined,
      });

      await storage.updateOffice(subscription.officeId, { isActive: true });

      const office = await storage.getOffice(subscription.officeId);
      if (office?.ownerWhatsapp) {
        const message = `✅ *Escritório Reativado*\n\n` +
          `Seu escritório "${office.name}" foi reativado com sucesso!\n\n` +
          `Você já pode acessar normalmente o sistema.\n` +
          `Obrigado por regularizar sua situação.`;
        
        await whatsappService.sendText(office.ownerWhatsapp, message);
      }

      return true;
    } catch (error) {
      console.error('Error unblocking office:', error);
      return false;
    }
  },

  async processPayment(invoiceId: string, paymentMethod: string): Promise<boolean> {
    try {
      const invoice = await storage.getSubscriptionInvoice(invoiceId);
      if (!invoice) return false;

      const now = new Date();
      await storage.updateSubscriptionInvoice(invoiceId, {
        status: 'paid',
        paidAt: now,
        paymentMethod,
      });

      const subscription = await storage.getSubscription(invoice.subscriptionId);
      if (subscription) {
        if (subscription.status === 'past_due' || subscription.status === 'blocked') {
          const pendingInvoices = await storage.getSubscriptionInvoicesBySubscription(subscription.id);
          const hasPending = pendingInvoices.some(inv => 
            inv.id !== invoiceId && (inv.status === 'pending' || inv.status === 'overdue')
          );
          
          if (!hasPending) {
            await storage.updateSubscription(subscription.id, {
              status: 'active',
              lastPaymentDate: now,
              lastPaymentAmount: invoice.amount,
              blockedAt: undefined,
              blockedReason: undefined,
            });

            await storage.updateOffice(subscription.officeId, { isActive: true });
          }
        } else {
          await storage.updateSubscription(subscription.id, {
            lastPaymentDate: now,
            lastPaymentAmount: invoice.amount,
          });
        }

        const office = await storage.getOffice(subscription.officeId);
        if (office?.ownerWhatsapp) {
          const message = `✅ *Pagamento Confirmado*\n\n` +
            `📋 Fatura: ${invoice.invoiceNumber}\n` +
            `💰 Valor: R$ ${parseFloat(invoice.amount).toFixed(2).replace('.', ',')}\n` +
            `💳 Método: ${paymentMethod.toUpperCase()}\n` +
            `📅 Data: ${now.toLocaleDateString('pt-BR')}\n\n` +
            `Obrigado pelo pagamento!`;
          
          await whatsappService.sendText(office.ownerWhatsapp, message);
        }
      }

      return true;
    } catch (error) {
      console.error('Error processing payment:', error);
      return false;
    }
  },

  async runDailyBillingCycle(): Promise<{
    invoices: BillingResult;
    reminders: { sent: number; errors: string[] };
    blocks: { blocked: number; errors: string[] };
  }> {
    console.log('[Billing] Starting daily billing cycle...');
    
    const invoices = await this.generateRecurringInvoices();
    console.log(`[Billing] Generated ${invoices.invoicesGenerated} invoices`);
    
    const reminders = await this.sendBillingReminders();
    console.log(`[Billing] Sent ${reminders.sent} reminders`);
    
    const blocks = await this.blockOverdueOffices();
    console.log(`[Billing] Blocked ${blocks.blocked} offices`);
    
    return { invoices, reminders, blocks };
  },
};
