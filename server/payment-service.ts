import Stripe from "stripe";
import { storage } from "./storage";
import { sendWhatsAppMessage } from "./whatsappService";

function getStripeConfig(): Stripe | null {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  
  if (!secretKey) {
    console.log("[Payment] Stripe not configured");
    return null;
  }
  
  return new Stripe(secretKey, {
    apiVersion: "2025-01-27.acacia" as any,
  });
}

interface PaymentResult {
  success: boolean;
  paymentId?: string;
  checkoutUrl?: string;
  error?: string;
}

function formatCurrency(amount: string | number): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export async function createCheckoutSession(data: {
  subscriptionInvoiceId: string;
  officeId: string;
  amount: number;
  description: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<PaymentResult> {
  const stripe = getStripeConfig();
  
  if (!stripe) {
    return {
      success: false,
      error: "Stripe não configurado. Configure STRIPE_SECRET_KEY nas variáveis de ambiente."
    };
  }
  
  try {
    const office = await storage.getOffice(data.officeId);
    if (!office) {
      return { success: false, error: "Escritório não encontrado" };
    }
    
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card", "boleto"],
      line_items: [
        {
          price_data: {
            currency: "brl",
            product_data: {
              name: data.description,
              description: `Fatura do escritório ${office.name}`,
            },
            unit_amount: Math.round(data.amount * 100),
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${data.successUrl}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: data.cancelUrl,
      customer_email: office.email || undefined,
      metadata: {
        subscriptionInvoiceId: data.subscriptionInvoiceId,
        officeId: data.officeId,
      },
      payment_intent_data: {
        metadata: {
          subscriptionInvoiceId: data.subscriptionInvoiceId,
          officeId: data.officeId,
        },
      },
    });
    
    return {
      success: true,
      paymentId: session.id,
      checkoutUrl: session.url || undefined,
    };
  } catch (error) {
    console.error("[Payment] Error creating checkout session:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erro ao criar sessão de pagamento",
    };
  }
}

export async function createPixPayment(data: {
  subscriptionInvoiceId: string;
  officeId: string;
  amount: number;
  description: string;
}): Promise<PaymentResult & { pixCode?: string; qrCodeUrl?: string }> {
  const stripe = getStripeConfig();
  
  if (!stripe) {
    return {
      success: false,
      error: "Stripe não configurado. Configure STRIPE_SECRET_KEY nas variáveis de ambiente."
    };
  }
  
  try {
    const office = await storage.getOffice(data.officeId);
    if (!office) {
      return { success: false, error: "Escritório não encontrado" };
    }
    
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(data.amount * 100),
      currency: "brl",
      payment_method_types: ["pix"],
      description: data.description,
      metadata: {
        subscriptionInvoiceId: data.subscriptionInvoiceId,
        officeId: data.officeId,
      },
    });
    
    return {
      success: true,
      paymentId: paymentIntent.id,
      pixCode: paymentIntent.next_action?.pix_display_qr_code?.data || undefined,
      qrCodeUrl: paymentIntent.next_action?.pix_display_qr_code?.image_url_svg || undefined,
    };
  } catch (error) {
    console.error("[Payment] Error creating PIX payment:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erro ao criar pagamento PIX",
    };
  }
}

export async function handleWebhook(
  rawBody: Buffer,
  signature: string
): Promise<{ processed: boolean; eventType?: string }> {
  const stripe = getStripeConfig();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  
  if (!stripe || !webhookSecret) {
    console.log("[Payment] Webhook not configured");
    return { processed: false };
  }
  
  try {
    const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    
    console.log(`[Payment] Processing webhook: ${event.type}`);
    
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handlePaymentSuccess(session.metadata?.subscriptionInvoiceId);
        break;
      }
      
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentSuccess(paymentIntent.metadata?.subscriptionInvoiceId);
        break;
      }
      
      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentFailed(
          paymentIntent.metadata?.subscriptionInvoiceId,
          paymentIntent.last_payment_error?.message || "Pagamento falhou"
        );
        break;
      }
    }
    
    return { processed: true, eventType: event.type };
  } catch (error) {
    console.error("[Payment] Webhook error:", error);
    return { processed: false };
  }
}

async function handlePaymentSuccess(invoiceId?: string): Promise<void> {
  if (!invoiceId) return;
  
  console.log(`[Payment] Payment successful for invoice ${invoiceId}`);
  
  const invoice = await storage.getSubscriptionInvoice(invoiceId);
  if (!invoice) return;
  
  await storage.updateSubscriptionInvoice(invoiceId, {
    status: "paid",
    paidAt: new Date(),
    paymentMethod: "stripe",
  });
  
  if (invoice.subscriptionId) {
    const subscription = await storage.getSubscription(invoice.subscriptionId);
    if (subscription) {
      const plan = await storage.getPlan(subscription.planId);
      const nextBillingDate = new Date(subscription.nextBillingDate);
      
      switch (plan?.periodicity) {
        case "monthly":
          nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);
          break;
        case "quarterly":
          nextBillingDate.setMonth(nextBillingDate.getMonth() + 3);
          break;
        case "biannual":
          nextBillingDate.setMonth(nextBillingDate.getMonth() + 6);
          break;
        case "yearly":
          nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1);
          break;
      }
      
      await storage.updateSubscription(subscription.id, {
        status: "active",
        lastPaymentDate: new Date(),
        lastPaymentAmount: invoice.amount,
        nextBillingDate,
      });
      
      if (subscription.status === "blocked") {
        await storage.updateOffice(subscription.officeId, { isActive: true });
      }
    }
  }
  
  const office = invoice.officeId ? await storage.getOffice(invoice.officeId) : null;
  if (office?.ownerWhatsapp) {
    await sendWhatsAppMessage(
      office.ownerWhatsapp,
      `*Pagamento Confirmado!*\n\n` +
      `Recebemos seu pagamento de ${formatCurrency(invoice.amount)}.\n\n` +
      `Obrigado por usar o HYPERAI! Seu acesso esta liberado.`
    );
  }
}

async function handlePaymentFailed(invoiceId?: string, reason?: string): Promise<void> {
  if (!invoiceId) return;
  
  console.log(`[Payment] Payment failed for invoice ${invoiceId}: ${reason}`);
  
  const invoice = await storage.getSubscriptionInvoice(invoiceId);
  if (!invoice) return;
  
  const office = invoice.officeId ? await storage.getOffice(invoice.officeId) : null;
  if (office?.ownerWhatsapp) {
    await sendWhatsAppMessage(
      office.ownerWhatsapp,
      `*Pagamento nao processado*\n\n` +
      `Houve um problema com seu pagamento.\n` +
      `Motivo: ${reason || "Erro desconhecido"}\n\n` +
      `Por favor, tente novamente ou entre em contato conosco.`
    );
  }
}

export function getPaymentStatus(): {
  configured: boolean;
  provider: string;
  message: string;
} {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  
  if (!secretKey) {
    return {
      configured: false,
      provider: "Stripe",
      message: "Configure STRIPE_SECRET_KEY nas variáveis de ambiente."
    };
  }
  
  return {
    configured: true,
    provider: "Stripe",
    message: "Stripe configurado e ativo."
  };
}

export const paymentService = {
  createCheckoutSession,
  createPixPayment,
  handleWebhook,
  getStatus: getPaymentStatus,
};
