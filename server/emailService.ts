import type { Invoice, Buyer, Office, OfficeSettings, User, Plan } from "@shared/schema";

interface EmailConfig {
  from: string;
  replyTo?: string;
}

interface InvoiceReminderData {
  invoice: Invoice;
  buyer: Buyer;
  office: Office;
  settings?: OfficeSettings;
  daysUntilDue: number;
}

interface PlanLimitWarningData {
  user: User;
  currentUsage: number;
  limit: number;
  plan: Plan;
}

interface OverdueNotificationData {
  invoice: Invoice;
  buyer: Buyer;
  office: Office;
  daysOverdue: number;
}

function getConfig(office: Office, settings?: OfficeSettings): EmailConfig {
  return {
    from: settings?.contactEmail || office.email || "noreply@accountpro.com",
    replyTo: settings?.contactEmail || office.email,
  };
}

function formatCurrency(amount: string | number): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return `$${num.toFixed(2)}`;
}

export async function sendInvoiceReminder(data: InvoiceReminderData): Promise<boolean> {
  const { invoice, buyer, office, settings, daysUntilDue } = data;
  const config = getConfig(office, settings);
  
  const subject = daysUntilDue > 0
    ? `Reminder: Invoice ${invoice.invoiceNumber} due in ${daysUntilDue} day${daysUntilDue !== 1 ? 's' : ''}`
    : `Reminder: Invoice ${invoice.invoiceNumber} is due today`;
  
  const body = `
Dear ${buyer.name},

This is a friendly reminder that invoice ${invoice.invoiceNumber} for ${formatCurrency(invoice.total)} is due ${
    daysUntilDue > 0 
      ? `in ${daysUntilDue} day${daysUntilDue !== 1 ? 's' : ''}` 
      : 'today'
  }.

Invoice Details:
- Invoice Number: ${invoice.invoiceNumber}
- Amount Due: ${formatCurrency(invoice.total)}
- Due Date: ${invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : 'N/A'}

Please ensure timely payment to avoid any late fees.

If you have already made the payment, please disregard this reminder.

Thank you for your business.

Best regards,
${office.name}
${settings?.contactEmail || office.email || ''}
${office.phone || ''}
  `.trim();
  
  console.log('📧 [Email Service] Would send invoice reminder:');
  console.log(`   To: ${buyer.email}`);
  console.log(`   From: ${config.from}`);
  console.log(`   Subject: ${subject}`);
  
  return true;
}

export async function sendOverdueNotification(data: OverdueNotificationData): Promise<boolean> {
  const { invoice, buyer, office, daysOverdue } = data;
  
  const subject = `Overdue Notice: Invoice ${invoice.invoiceNumber} is ${daysOverdue} day${daysOverdue !== 1 ? 's' : ''} past due`;
  
  const body = `
Dear ${buyer.name},

This is to notify you that invoice ${invoice.invoiceNumber} for ${formatCurrency(invoice.total)} is now ${daysOverdue} day${daysOverdue !== 1 ? 's' : ''} past the due date.

Invoice Details:
- Invoice Number: ${invoice.invoiceNumber}
- Amount Due: ${formatCurrency(invoice.total)}
- Original Due Date: ${invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : 'N/A'}

Please make the payment at your earliest convenience to avoid any additional late fees or service interruptions.

If you have already made the payment or have any questions, please contact us immediately.

Thank you,
${office.name}
  `.trim();
  
  console.log('📧 [Email Service] Would send overdue notification:');
  console.log(`   To: ${buyer.email}`);
  console.log(`   Subject: ${subject}`);
  
  return true;
}

export async function sendPlanLimitWarning(data: PlanLimitWarningData): Promise<boolean> {
  const { user, currentUsage, limit, plan } = data;
  const percentageUsed = Math.round((currentUsage / limit) * 100);
  const remaining = limit - currentUsage;
  
  const subject = `Plan Usage Alert: ${percentageUsed}% of your ${plan.name} plan used`;
  
  const body = `
Hello,

This is a friendly reminder that you have used ${percentageUsed}% of your monthly invoice limit on the ${plan.name} plan.

Current Usage:
- Invoices Used: ${currentUsage} of ${limit}
- Remaining: ${remaining} invoice${remaining !== 1 ? 's' : ''}

${remaining <= 5 
  ? `You're running low on invoices this month. Consider upgrading your plan for more capacity.`
  : `You're making great progress! Keep up the good work.`
}

If you need more invoices, you can upgrade your plan at any time from your dashboard.

Best regards,
The AccountPro Team
  `.trim();
  
  console.log('📧 [Email Service] Would send plan limit warning:');
  console.log(`   To: ${user.email || 'No email on file'}`);
  console.log(`   Subject: ${subject}`);
  
  return true;
}

export async function sendInvoicePaidConfirmation(data: {
  invoice: Invoice;
  buyer: Buyer;
  office: Office;
}): Promise<boolean> {
  const { invoice, buyer, office } = data;
  
  const subject = `Payment Received: Invoice ${invoice.invoiceNumber}`;
  
  console.log('📧 [Email Service] Would send payment confirmation:');
  console.log(`   To: ${buyer.email}`);
  console.log(`   Subject: ${subject}`);
  
  return true;
}

export async function sendInvoiceCreatedNotification(data: {
  invoice: Invoice;
  buyer: Buyer;
  office: Office;
  pdfUrl?: string;
}): Promise<boolean> {
  const { invoice, buyer, office } = data;
  
  const subject = `New Invoice: ${invoice.invoiceNumber} from ${office.name}`;
  
  console.log('📧 [Email Service] Would send new invoice notification:');
  console.log(`   To: ${buyer.email}`);
  console.log(`   Subject: ${subject}`);
  
  return true;
}

export function getEmailServiceStatus(): { 
  configured: boolean; 
  provider: string | null;
  message: string;
} {
  return {
    configured: false,
    provider: null,
    message: "Email service is not configured. Set up SendGrid or Resend integration to enable email notifications."
  };
}
