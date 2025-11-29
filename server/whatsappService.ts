import type { Invoice, Buyer, Office, OfficeSettings, User, Plan } from "@shared/schema";

function getZApiConfig(): { instanceId: string; token: string; clientToken: string; endpoint: string } | null {
  const instanceId = process.env.ZAPI_INSTANCE_ID;
  const token = process.env.ZAPI_TOKEN;
  const clientToken = process.env.ZAPI_CLIENT_TOKEN;
  
  if (!instanceId || !token) {
    console.log("[WhatsApp] Z-API credentials not configured");
    return null;
  }
  
  if (!clientToken) {
    console.log("[WhatsApp] Z-API Client-Token not configured");
    return null;
  }
  
  return {
    instanceId,
    token,
    clientToken,
    endpoint: `https://api.z-api.io/instances/${instanceId}/token/${token}/send-text`
  };
}

interface WhatsAppResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

interface PhoneValidationResult {
  valid: boolean;
  formatted: string;
  error?: string;
}

function validateAndFormatPhoneNumber(phone: string): PhoneValidationResult {
  const cleaned = phone.replace(/\D/g, '');
  
  if (cleaned.length < 10) {
    return {
      valid: false,
      formatted: '',
      error: `Número de telefone inválido: muito curto (${cleaned.length} dígitos). Esperado: 10-13 dígitos.`
    };
  }
  
  if (cleaned.length > 15) {
    return {
      valid: false,
      formatted: '',
      error: `Número de telefone inválido: muito longo (${cleaned.length} dígitos). Esperado: 10-13 dígitos.`
    };
  }
  
  if (cleaned.startsWith('55')) {
    const localNumber = cleaned.substring(2);
    if (localNumber.length < 10 || localNumber.length > 11) {
      return {
        valid: false,
        formatted: '',
        error: `Número brasileiro inválido após código do país: ${localNumber.length} dígitos. Esperado: 10-11 dígitos.`
      };
    }
    return { valid: true, formatted: cleaned };
  }
  
  if (cleaned.length === 10 || cleaned.length === 11) {
    return { valid: true, formatted: `55${cleaned}` };
  }
  
  return {
    valid: false,
    formatted: '',
    error: `Formato de telefone não reconhecido: ${cleaned.length} dígitos. Use formato brasileiro (DDD + número).`
  };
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

export async function sendWhatsAppMessage(phone: string, message: string): Promise<WhatsAppResponse> {
  try {
    const config = getZApiConfig();
    
    if (!config) {
      return {
        success: false,
        error: 'Z-API não configurado. Configure ZAPI_INSTANCE_ID e ZAPI_TOKEN nas variáveis de ambiente.',
      };
    }
    
    const phoneValidation = validateAndFormatPhoneNumber(phone);
    if (!phoneValidation.valid) {
      console.log(`[WhatsApp] ${phoneValidation.error}`);
      return {
        success: false,
        error: phoneValidation.error,
      };
    }
    
    const formattedPhone = phoneValidation.formatted;
    console.log(`[WhatsApp] Enviando mensagem para ${formattedPhone.substring(0, 4)}...`);
    
    const response = await fetch(config.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Client-Token': config.clientToken,
      },
      body: JSON.stringify({
        phone: formattedPhone,
        message: message,
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    
    if (!contentType.includes('application/json')) {
      const textBody = await response.text();
      console.log(`[WhatsApp] Resposta inesperada do servidor (${response.status})`);
      return {
        success: false,
        error: `Resposta inesperada do servidor: ${response.status}`,
      };
    }
    
    let data: any;
    try {
      data = await response.json();
    } catch {
      console.log(`[WhatsApp] Erro ao parsear resposta JSON`);
      return {
        success: false,
        error: 'Erro ao processar resposta do servidor',
      };
    }

    if (response.ok) {
      console.log(`[WhatsApp] Mensagem enviada com sucesso`);
      return {
        success: true,
        messageId: data.messageId || data.zapiMessageId,
      };
    } else {
      console.log(`[WhatsApp] Erro ao enviar mensagem: ${data.message || data.error || 'desconhecido'}`);
      return {
        success: false,
        error: data.message || data.error || 'Erro desconhecido',
      };
    }
  } catch (error) {
    console.log(`[WhatsApp] Erro de conexão: ${error instanceof Error ? error.message : 'desconhecido'}`);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erro de conexão',
    };
  }
}

export async function sendInvoiceCreatedNotification(data: {
  invoice: Invoice;
  buyer: Buyer;
  office: Office;
}): Promise<boolean> {
  const { invoice, buyer, office } = data;
  
  if (!buyer.phone) {
    console.log(`⚠️ [WhatsApp] Comprador ${buyer.name} não possui telefone cadastrado`);
    return false;
  }

  const message = `⚡ HYPERAI | Nova fatura criada!

Cliente: ${buyer.name}
Fatura Nº: ${invoice.invoiceNumber}
Valor: ${formatCurrency(invoice.total)}
Vencimento: ${formatDate(invoice.dueDate)}

Acesse seu painel para mais detalhes.

${office.name}`;

  const result = await sendWhatsAppMessage(buyer.phone, message);
  return result.success;
}

export async function sendInvoiceReminder(data: {
  invoice: Invoice;
  buyer: Buyer;
  office: Office;
  settings?: OfficeSettings;
  daysUntilDue: number;
}): Promise<boolean> {
  const { invoice, buyer, office, daysUntilDue } = data;
  
  if (!buyer.phone) {
    console.log(`⚠️ [WhatsApp] Comprador ${buyer.name} não possui telefone cadastrado`);
    return false;
  }

  const dueText = daysUntilDue > 0 
    ? `vence em ${daysUntilDue} dia${daysUntilDue !== 1 ? 's' : ''}`
    : 'vence HOJE';

  const message = `⚡ HYPERAI | Lembrete de Fatura

Olá ${buyer.name}!

Sua fatura ${invoice.invoiceNumber} ${dueText}.

📄 Fatura Nº: ${invoice.invoiceNumber}
💰 Valor: ${formatCurrency(invoice.total)}
📅 Vencimento: ${formatDate(invoice.dueDate)}

Por favor, efetue o pagamento para evitar atrasos.

${office.name}`;

  const result = await sendWhatsAppMessage(buyer.phone, message);
  return result.success;
}

export async function sendOverdueNotification(data: {
  invoice: Invoice;
  buyer: Buyer;
  office: Office;
  daysOverdue: number;
}): Promise<boolean> {
  const { invoice, buyer, office, daysOverdue } = data;
  
  if (!buyer.phone) {
    console.log(`⚠️ [WhatsApp] Comprador ${buyer.name} não possui telefone cadastrado`);
    return false;
  }

  const message = `⚠️ HYPERAI | Fatura em Atraso

Olá ${buyer.name},

Sua fatura ${invoice.invoiceNumber} está ${daysOverdue} dia${daysOverdue !== 1 ? 's' : ''} em atraso.

📄 Fatura Nº: ${invoice.invoiceNumber}
💰 Valor: ${formatCurrency(invoice.total)}
📅 Vencimento: ${formatDate(invoice.dueDate)}

Por favor, regularize seu pagamento o mais breve possível.

${office.name}`;

  const result = await sendWhatsAppMessage(buyer.phone, message);
  return result.success;
}

export async function sendInvoicePaidConfirmation(data: {
  invoice: Invoice;
  buyer: Buyer;
  office: Office;
}): Promise<boolean> {
  const { invoice, buyer, office } = data;
  
  if (!buyer.phone) {
    console.log(`⚠️ [WhatsApp] Comprador ${buyer.name} não possui telefone cadastrado`);
    return false;
  }

  const message = `✅ HYPERAI | Pagamento Confirmado!

Olá ${buyer.name}!

Recebemos o pagamento da sua fatura.

📄 Fatura Nº: ${invoice.invoiceNumber}
💰 Valor: ${formatCurrency(invoice.total)}

Obrigado pela confiança!

${office.name}`;

  const result = await sendWhatsAppMessage(buyer.phone, message);
  return result.success;
}

export async function sendPlanLimitWarning(data: {
  user: User;
  currentUsage: number;
  limit: number;
  plan: Plan;
  adminPhone?: string;
}): Promise<boolean> {
  const { user, currentUsage, limit, plan, adminPhone } = data;
  const percentageUsed = Math.round((currentUsage / limit) * 100);
  const remaining = limit - currentUsage;
  
  const phone = adminPhone || user.phone;
  if (!phone) {
    console.log(`⚠️ [WhatsApp] Usuário não possui telefone cadastrado`);
    return false;
  }

  const message = `⚠️ HYPERAI | Alerta de Limite

Você já utilizou ${percentageUsed}% do seu plano ${plan.name}.

📊 Uso Atual: ${currentUsage} de ${limit} faturas
📉 Restantes: ${remaining} fatura${remaining !== 1 ? 's' : ''}

${remaining <= 5 
  ? 'Você está quase no limite! Considere fazer upgrade do seu plano.'
  : 'Continue assim! Bom trabalho.'}

Acesse o painel para gerenciar seu plano.`;

  const result = await sendWhatsAppMessage(phone, message);
  return result.success;
}

export async function sendBuyerCreatedNotification(data: {
  buyer: Buyer;
  office: Office;
  adminPhone: string;
}): Promise<boolean> {
  const { buyer, office, adminPhone } = data;
  
  const message = `✅ HYPERAI | Novo Cliente Cadastrado

Cliente: ${buyer.name}
Email: ${buyer.email || 'Não informado'}
Telefone: ${buyer.phone || 'Não informado'}

Escritório: ${office.name}`;

  const result = await sendWhatsAppMessage(adminPhone, message);
  return result.success;
}

export async function sendAdminLoginNotification(data: {
  user: User;
  adminPhone: string;
}): Promise<boolean> {
  const { user, adminPhone } = data;
  
  const message = `🔐 HYPERAI | Login Administrativo

Usuário: ${user.firstName || ''} ${user.lastName || ''}
Email: ${user.email || 'N/A'}
Cargo: ${user.role === 'superadmin' ? 'Super Admin' : 'Usuário'}
Horário: ${new Date().toLocaleString('pt-BR')}`;

  const result = await sendWhatsAppMessage(adminPhone, message);
  return result.success;
}

export async function sendTestMessage(adminPhone: string): Promise<boolean> {
  const message = `HYPERAI conectado com sucesso ao WhatsApp! 🚀
As notificações automáticas foram ativadas.`;

  const result = await sendWhatsAppMessage(adminPhone, message);
  
  if (result.success) {
    console.log("WhatsApp notifications active OK");
  }
  
  return result.success;
}

export function getWhatsAppServiceStatus(): { 
  configured: boolean; 
  provider: string;
  message: string;
} {
  const instanceId = process.env.ZAPI_INSTANCE_ID;
  const token = process.env.ZAPI_TOKEN;
  const clientToken = process.env.ZAPI_CLIENT_TOKEN;
  
  if (!instanceId || !token) {
    return {
      configured: false,
      provider: "Z-API",
      message: "Configure ZAPI_INSTANCE_ID e ZAPI_TOKEN nas variáveis de ambiente."
    };
  }
  
  if (!clientToken) {
    return {
      configured: false,
      provider: "Z-API",
      message: "Configure ZAPI_CLIENT_TOKEN (token de segurança da conta Z-API) nas variáveis de ambiente."
    };
  }
  
  return {
    configured: true,
    provider: "Z-API",
    message: "Serviço de WhatsApp configurado e ativo via Z-API."
  };
}

export const whatsappService = {
  sendText: sendWhatsAppMessage,
  sendInvoiceCreated: sendInvoiceCreatedNotification,
  sendInvoiceReminder,
  sendOverdueNotification,
  sendInvoicePaidConfirmation,
  sendPlanLimitWarning,
  sendBuyerCreatedNotification,
  sendAdminLoginNotification,
  sendTestMessage,
  getStatus: getWhatsAppServiceStatus,
};
