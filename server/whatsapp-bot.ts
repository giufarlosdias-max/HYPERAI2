import { storage } from "./storage";
import { sendWhatsAppMessage } from "./whatsappService";
import { generateInvoicePDF } from "./pdfService";

interface BotCommand {
  command: string;
  description: string;
  handler: (phone: string, args: string[], officeId?: string) => Promise<string>;
}

function formatCurrency(amount: string | number): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return 'N/A';
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('pt-BR');
}

async function findOfficeByPhone(phone: string): Promise<{ id: string; name: string } | null> {
  const offices = await storage.getOffices();
  const cleanPhone = phone.replace(/\D/g, '');
  
  for (const office of offices) {
    if (office.ownerWhatsapp) {
      const officePhone = office.ownerWhatsapp.replace(/\D/g, '');
      if (officePhone.includes(cleanPhone) || cleanPhone.includes(officePhone)) {
        return { id: office.id, name: office.name };
      }
    }
  }
  
  return null;
}

async function findBuyerByPhone(phone: string): Promise<{ id: string; name: string; officeId: string } | null> {
  const cleanPhone = phone.replace(/\D/g, '');
  
  const offices = await storage.getOffices();
  for (const office of offices) {
    const buyers = await storage.getBuyers(office.id);
    for (const buyer of buyers) {
      if (buyer.phone) {
        const buyerPhone = buyer.phone.replace(/\D/g, '');
        if (buyerPhone.includes(cleanPhone) || cleanPhone.includes(buyerPhone)) {
          return { id: buyer.id, name: buyer.name, officeId: office.id };
        }
      }
    }
  }
  
  return null;
}

const commands: BotCommand[] = [
  {
    command: "/ajuda",
    description: "Mostra todos os comandos disponíveis",
    handler: async () => {
      return `🤖 *HYPERAI Bot - Comandos Disponíveis*

📋 */faturas* - Lista suas faturas pendentes
📊 */status* - Mostra status da sua assinatura
📄 */pdf [número]* - Recebe o PDF de uma fatura
❓ */ajuda* - Mostra esta mensagem

💡 _Envie um comando para começar!_`;
    }
  },
  {
    command: "/faturas",
    description: "Lista faturas pendentes",
    handler: async (phone: string) => {
      const office = await findOfficeByPhone(phone);
      const buyer = await findBuyerByPhone(phone);
      
      if (office) {
        const invoices = await storage.getInvoicesByOffice(office.id);
        const pending = invoices.filter(inv => 
          inv.status === 'pending' || inv.status === 'overdue'
        );
        
        if (pending.length === 0) {
          return `✅ *Parabéns!*\n\nVocê não possui faturas pendentes no momento.`;
        }
        
        let message = `📋 *Suas Faturas Pendentes*\n\n`;
        
        for (const inv of pending.slice(0, 10)) {
          const statusIcon = inv.status === 'overdue' ? '⚠️' : '📄';
          message += `${statusIcon} *#${inv.invoiceNumber}*\n`;
          message += `   Valor: ${formatCurrency(inv.total)}\n`;
          message += `   Vencimento: ${formatDate(inv.dueDate)}\n\n`;
        }
        
        if (pending.length > 10) {
          message += `_E mais ${pending.length - 10} faturas..._\n`;
        }
        
        message += `\n💡 Use */pdf [número]* para receber o PDF de uma fatura.`;
        
        return message;
      }
      
      if (buyer) {
        const invoices = await storage.getInvoicesByOffice(buyer.officeId);
        const pending = invoices.filter((inv: any) => 
          inv.buyerId === buyer.id && 
          (inv.status === 'pending' || inv.status === 'overdue' || inv.status === 'sent')
        );
        
        if (pending.length === 0) {
          return `✅ *Parabéns!*\n\nVocê não possui faturas pendentes no momento.`;
        }
        
        let message = `📋 *Suas Faturas Pendentes*\n\n`;
        
        for (const inv of pending.slice(0, 5)) {
          const statusIcon = inv.status === 'overdue' ? '⚠️' : '📄';
          message += `${statusIcon} *#${inv.invoiceNumber}*\n`;
          message += `   Valor: ${formatCurrency(inv.total)}\n`;
          message += `   Vencimento: ${formatDate(inv.dueDate)}\n\n`;
        }
        
        return message;
      }
      
      return `❓ *Não encontrei seu cadastro*\n\nSeu número não está vinculado a nenhum escritório ou cliente.\n\nEntre em contato com seu contador para regularizar.`;
    }
  },
  {
    command: "/status",
    description: "Mostra status da assinatura",
    handler: async (phone: string) => {
      const office = await findOfficeByPhone(phone);
      
      if (!office) {
        const buyer = await findBuyerByPhone(phone);
        if (buyer) {
          return `📊 *Seu Status*\n\nVocê é cliente do escritório.\nUse */faturas* para ver suas pendências.`;
        }
        return `❓ *Não encontrei seu cadastro*\n\nSeu número não está vinculado a nenhum escritório.\n\nEntre em contato para regularizar.`;
      }
      
      const subscription = await storage.getSubscriptionByOffice(office.id);
      
      if (!subscription) {
        return `⚠️ *Sem Assinatura Ativa*\n\nO escritório *${office.name}* não possui assinatura ativa.\n\nEntre em contato para contratar um plano.`;
      }
      
      const plan = await storage.getPlan(subscription.planId);
      const statusIcon = subscription.status === 'active' ? '✅' : 
                        subscription.status === 'blocked' ? '🚫' : '⚠️';
      
      const statusText = {
        'active': 'Ativo',
        'blocked': 'Bloqueado',
        'cancelled': 'Cancelado',
        'pending': 'Pendente',
        'trial': 'Em Teste',
        'past_due': 'Pagamento Atrasado'
      }[subscription.status] || subscription.status;
      
      const periodicityText = {
        'monthly': 'mês',
        'quarterly': 'trimestre',
        'biannual': 'semestre',
        'yearly': 'ano'
      }[plan?.periodicity || 'monthly'] || 'mês';
      
      let message = `📊 *Status da Assinatura*\n\n`;
      message += `${statusIcon} Status: *${statusText}*\n`;
      message += `📦 Plano: *${plan?.name || 'N/A'}*\n`;
      message += `💰 Valor: *${formatCurrency(plan?.price || 0)}*/${periodicityText}\n`;
      message += `📅 Próximo pagamento: *${formatDate(subscription.nextBillingDate)}*\n`;
      
      if (subscription.status === 'blocked') {
        message += `\n⚠️ *Sua assinatura está bloqueada.*\nRegularize o pagamento para continuar usando o sistema.`;
      }
      
      return message;
    }
  },
  {
    command: "/pdf",
    description: "Recebe PDF de uma fatura",
    handler: async (phone: string, args: string[]) => {
      if (args.length === 0) {
        return `❓ *Use:* /pdf [número da fatura]\n\n_Exemplo: /pdf 001_`;
      }
      
      const invoiceNumber = args[0];
      const office = await findOfficeByPhone(phone);
      
      if (!office) {
        return `❓ *Não encontrei seu cadastro*\n\nSeu número não está vinculado a nenhum escritório.`;
      }
      
      const invoices = await storage.getInvoicesByOffice(office.id);
      const invoice = invoices.find(inv => 
        inv.invoiceNumber.toLowerCase().includes(invoiceNumber.toLowerCase())
      );
      
      if (!invoice) {
        return `❌ *Fatura não encontrada*\n\nNão encontrei a fatura #${invoiceNumber}.\n\nUse */faturas* para ver suas faturas.`;
      }
      
      return `📄 *Fatura #${invoice.invoiceNumber}*\n\nPara baixar o PDF, acesse o painel administrativo.\n\n💰 Valor: ${formatCurrency(invoice.total)}\n📅 Vencimento: ${formatDate(invoice.dueDate)}`;
    }
  }
];

export async function processWhatsAppCommand(
  phone: string,
  message: string
): Promise<{ processed: boolean; response: string }> {
  const trimmedMessage = message.trim();
  
  if (!trimmedMessage.startsWith('/')) {
    return { processed: false, response: '' };
  }
  
  const parts = trimmedMessage.split(/\s+/);
  const commandName = parts[0].toLowerCase();
  const args = parts.slice(1);
  
  const command = commands.find(cmd => cmd.command === commandName);
  
  if (!command) {
    return {
      processed: true,
      response: `❓ *Comando não reconhecido*\n\nUse */ajuda* para ver os comandos disponíveis.`
    };
  }
  
  try {
    const response = await command.handler(phone, args);
    return { processed: true, response };
  } catch (error) {
    console.error(`[WhatsApp Bot] Error processing command ${commandName}:`, error);
    return {
      processed: true,
      response: `❌ *Erro ao processar comando*\n\nTente novamente mais tarde.`
    };
  }
}

export async function handleWebhookMessage(data: {
  phone: string;
  message: string;
  messageId?: string;
}): Promise<void> {
  const { phone, message } = data;
  
  console.log(`[WhatsApp Bot] Received message from ${phone.substring(0, 6)}...`);
  
  const result = await processWhatsAppCommand(phone, message);
  
  if (result.processed && result.response) {
    await sendWhatsAppMessage(phone, result.response);
    console.log(`[WhatsApp Bot] Response sent to ${phone.substring(0, 6)}...`);
  }
}

export const whatsappBot = {
  processCommand: processWhatsAppCommand,
  handleWebhook: handleWebhookMessage,
  getCommands: () => commands.map(c => ({ command: c.command, description: c.description }))
};
