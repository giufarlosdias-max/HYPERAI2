import { sql, relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  decimal,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
// Extended with role for multi-tenant support
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  password: varchar("password"), // For local authentication
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  phone: varchar("phone"), // Phone number for contact
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role").default("office"), // 'superadmin' or 'office'
  officeId: varchar("office_id"), // Links to office if role is 'office'
  planId: varchar("plan_id").default("starter"),
  invoicesUsedThisMonth: integer("invoices_used_this_month").default(0),
  billingCycleStart: timestamp("billing_cycle_start").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const usersRelations = relations(users, ({ one }) => ({
  office: one(offices, {
    fields: [users.officeId],
    references: [offices.id],
  }),
}));

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Plans table - Dynamic pricing with periodicity
export const plans = pgTable("plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  description: text("description"),
  periodicity: varchar("periodicity").notNull().default("monthly"), // 'monthly', 'quarterly', 'annual'
  price: decimal("price", { precision: 10, scale: 2 }).notNull(), // Price defined by Super Admin
  monthlyLimit: integer("monthly_limit").default(-1), // -1 for unlimited invoices
  features: text("features").array(),
  isPopular: boolean("is_popular").default(false),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPlanSchema = createInsertSchema(plans).omit({ 
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertPlan = z.infer<typeof insertPlanSchema>;
export type Plan = typeof plans.$inferSelect;

// Subscriptions table - Links offices to plans with billing cycle
export const subscriptions = pgTable("subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  officeId: varchar("office_id").notNull().references(() => offices.id, { onDelete: "cascade" }),
  planId: varchar("plan_id").notNull(),
  status: varchar("status").notNull().default("active"), // 'active', 'past_due', 'blocked', 'cancelled'
  currentPeriodStart: timestamp("current_period_start").notNull().defaultNow(),
  currentPeriodEnd: timestamp("current_period_end").notNull(),
  nextBillingDate: timestamp("next_billing_date").notNull(),
  lastPaymentDate: timestamp("last_payment_date"),
  lastPaymentAmount: decimal("last_payment_amount", { precision: 10, scale: 2 }),
  stripeCustomerId: varchar("stripe_customer_id"),
  stripeSubscriptionId: varchar("stripe_subscription_id"),
  cancelledAt: timestamp("cancelled_at"),
  blockedAt: timestamp("blocked_at"),
  blockedReason: varchar("blocked_reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  office: one(offices, {
    fields: [subscriptions.officeId],
    references: [offices.id],
  }),
}));

export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptions.$inferSelect;

// Subscription Invoices table - Billing invoices for subscriptions
export const subscriptionInvoices = pgTable("subscription_invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  subscriptionId: varchar("subscription_id").notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
  officeId: varchar("office_id").notNull().references(() => offices.id, { onDelete: "cascade" }),
  invoiceNumber: varchar("invoice_number").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  status: varchar("status").notNull().default("pending"), // 'pending', 'paid', 'overdue', 'cancelled'
  dueDate: timestamp("due_date").notNull(),
  paidAt: timestamp("paid_at"),
  paymentMethod: varchar("payment_method"), // 'pix', 'boleto', 'card'
  pixCode: text("pix_code"), // PIX copia e cola
  pixQrCode: text("pix_qr_code"), // Base64 QR Code
  boletoUrl: varchar("boleto_url"),
  boletoBarcode: varchar("boleto_barcode"),
  stripePaymentIntentId: varchar("stripe_payment_intent_id"),
  remindersSent: integer("reminders_sent").default(0), // Track how many reminders sent
  lastReminderAt: timestamp("last_reminder_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const subscriptionInvoicesRelations = relations(subscriptionInvoices, ({ one }) => ({
  subscription: one(subscriptions, {
    fields: [subscriptionInvoices.subscriptionId],
    references: [subscriptions.id],
  }),
  office: one(offices, {
    fields: [subscriptionInvoices.officeId],
    references: [offices.id],
  }),
}));

export const insertSubscriptionInvoiceSchema = createInsertSchema(subscriptionInvoices).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSubscriptionInvoice = z.infer<typeof insertSubscriptionInvoiceSchema>;
export type SubscriptionInvoice = typeof subscriptionInvoices.$inferSelect;

// Offices table - Represents the clients of the Super Admin (virtual offices)
export const offices = pgTable("offices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(), // Office name
  ownerName: varchar("owner_name"), // Owner's full name
  ownerDocument: varchar("owner_document"), // CPF or CNPJ
  ownerWhatsapp: varchar("owner_whatsapp"), // WhatsApp phone
  email: varchar("email").notNull(),
  password: varchar("password"), // Password for office owner login
  phone: varchar("phone"),
  address: text("address"),
  logo: varchar("logo"), // URL to logo image
  planId: varchar("plan_id").default("starter"),
  monthlyInvoiceLimit: integer("monthly_invoice_limit").default(50),
  invoicesUsedThisMonth: integer("invoices_used_this_month").default(0),
  billingCycleStart: timestamp("billing_cycle_start").defaultNow(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const officesRelations = relations(offices, ({ many, one }) => ({
  buyers: many(buyers),
  invoices: many(invoices),
  users: many(users),
  clientUsers: many(clientUsers),
  settings: one(officeSettings),
}));

export const insertOfficeSchema = createInsertSchema(offices).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertOffice = z.infer<typeof insertOfficeSchema>;
export type Office = typeof offices.$inferSelect;

// Buyers table - Clients of each Office
export const buyers = pgTable("buyers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  officeId: varchar("office_id").notNull().references(() => offices.id, { onDelete: "cascade" }),
  name: varchar("name").notNull(),
  email: varchar("email"),
  phone: varchar("phone"),
  company: varchar("company"),
  address: text("address"),
  status: varchar("status").default("active"), // active, inactive
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const buyersRelations = relations(buyers, ({ one, many }) => ({
  office: one(offices, {
    fields: [buyers.officeId],
    references: [offices.id],
  }),
  invoices: many(invoices),
}));

export const insertBuyerSchema = createInsertSchema(buyers).omit({
  id: true,
  officeId: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBuyer = z.infer<typeof insertBuyerSchema>;
export type Buyer = typeof buyers.$inferSelect;

// Invoices table - Extended with office/buyer relationships and line items
export const invoices = pgTable("invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  officeId: varchar("office_id").notNull().references(() => offices.id, { onDelete: "cascade" }),
  buyerId: varchar("buyer_id").notNull().references(() => buyers.id, { onDelete: "cascade" }),
  invoiceNumber: varchar("invoice_number").notNull(),
  status: varchar("status").notNull().default("open"), // open, pending, overdue, paid
  issueDate: timestamp("issue_date").defaultNow(),
  dueDate: timestamp("due_date"),
  subtotal: decimal("subtotal", { precision: 12, scale: 2 }).default("0"),
  tax: decimal("tax", { precision: 12, scale: 2 }).default("0"),
  total: decimal("total", { precision: 12, scale: 2 }).notNull(),
  notes: text("notes"),
  pdfUrl: varchar("pdf_url"),
  sentAt: timestamp("sent_at"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  office: one(offices, {
    fields: [invoices.officeId],
    references: [offices.id],
  }),
  buyer: one(buyers, {
    fields: [invoices.buyerId],
    references: [buyers.id],
  }),
  items: many(invoiceItems),
}));

export const insertInvoiceSchema = createInsertSchema(invoices).omit({
  id: true,
  officeId: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type Invoice = typeof invoices.$inferSelect;

// Invoice Items table - Line items for each invoice
export const invoiceItems = pgTable("invoice_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  invoiceId: varchar("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  description: varchar("description").notNull(),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  unitPrice: decimal("unit_price", { precision: 12, scale: 2 }).notNull(),
  total: decimal("total", { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const invoiceItemsRelations = relations(invoiceItems, ({ one }) => ({
  invoice: one(invoices, {
    fields: [invoiceItems.invoiceId],
    references: [invoices.id],
  }),
}));

export const insertInvoiceItemSchema = createInsertSchema(invoiceItems).omit({
  id: true,
  createdAt: true,
});
export type InsertInvoiceItem = z.infer<typeof insertInvoiceItemSchema>;
export type InvoiceItem = typeof invoiceItems.$inferSelect;

// Reports table - Generated reports history
export const reports = pgTable("reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ownerId: varchar("owner_id").notNull(), // Can be office_id or 'superadmin'
  ownerType: varchar("owner_type").notNull(), // 'office' or 'superadmin'
  type: varchar("type").notNull(), // 'sales', 'receivables', 'overdue', 'monthly'
  period: varchar("period").notNull(), // e.g., '2025-01', '2025-Q1'
  title: varchar("title").notNull(),
  fileUrl: varchar("file_url"),
  status: varchar("status").default("generated"), // 'generating', 'generated', 'failed'
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertReportSchema = createInsertSchema(reports).omit({
  id: true,
  createdAt: true,
});
export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reports.$inferSelect;

// Office Settings table - Configuration for each office
export const officeSettings = pgTable("office_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  officeId: varchar("office_id").notNull().unique().references(() => offices.id, { onDelete: "cascade" }),
  contactEmail: varchar("contact_email"),
  contactPhone: varchar("contact_phone"),
  businessAddress: text("business_address"),
  taxId: varchar("tax_id"),
  invoicePrefix: varchar("invoice_prefix").default("INV"),
  invoiceNextNumber: integer("invoice_next_number").default(1),
  paymentTerms: text("payment_terms"),
  footerText: text("footer_text"),
  primaryColor: varchar("primary_color").default("#3b82f6"),
  logoUrl: text("logo_url"), // Base64 or URL to the logo
  ga4MeasurementId: varchar("ga4_measurement_id"), // Google Analytics 4 ID
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const officeSettingsRelations = relations(officeSettings, ({ one }) => ({
  office: one(offices, {
    fields: [officeSettings.officeId],
    references: [offices.id],
  }),
}));

export const insertOfficeSettingsSchema = createInsertSchema(officeSettings).omit({
  id: true,
  updatedAt: true,
});
export type InsertOfficeSettings = z.infer<typeof insertOfficeSettingsSchema>;
export type OfficeSettings = typeof officeSettings.$inferSelect;

// System Settings table - Global settings (for Super Admin)
export const systemSettings = pgTable("system_settings", {
  id: varchar("id").primaryKey().default("global"),
  ga4MeasurementId: varchar("ga4_measurement_id"),
  adminPhone: varchar("admin_phone").default("38988289588"),
  whatsappNotificationsEnabled: boolean("whatsapp_notifications_enabled").default(true),
  emailNotificationsEnabled: boolean("email_notifications_enabled").default(false),
  reminderDaysBefore: integer("reminder_days_before").default(1),
  overdueGraceDays: integer("overdue_grace_days").default(1),
  webhookInvoiceCreatedEnabled: boolean("webhook_invoice_created_enabled").default(false),
  webhookInvoiceStatusEnabled: boolean("webhook_invoice_status_enabled").default(false),
  webhookInvoiceOverdueEnabled: boolean("webhook_invoice_overdue_enabled").default(false),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSystemSettingsSchema = createInsertSchema(systemSettings).omit({
  id: true,
  updatedAt: true,
});
export type InsertSystemSettings = z.infer<typeof insertSystemSettingsSchema>;
export type SystemSettings = typeof systemSettings.$inferSelect;

// Webhook Logs table - Stores all webhook events
export const webhookLogs = pgTable("webhook_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventType: varchar("event_type").notNull(),
  invoiceId: varchar("invoice_id"),
  payload: jsonb("payload").notNull(),
  status: varchar("status").notNull().default("pending"),
  responseStatus: integer("response_status"),
  responseBody: text("response_body"),
  error: text("error"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWebhookLogSchema = createInsertSchema(webhookLogs).omit({
  id: true,
  createdAt: true,
});
export type InsertWebhookLog = z.infer<typeof insertWebhookLogSchema>;
export type WebhookLog = typeof webhookLogs.$inferSelect;

// Admin Invoices table - Personal invoices for Super Admin
export const adminInvoices = pgTable("admin_invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  invoiceNumber: varchar("invoice_number").notNull(),
  clientName: varchar("client_name").notNull(),
  clientCpf: varchar("client_cpf"),
  clientWhatsapp: varchar("client_whatsapp"),
  clientAddress: text("client_address"),
  productName: varchar("product_name").notNull(),
  quantity: integer("quantity").notNull().default(1),
  unitPrice: decimal("unit_price", { precision: 12, scale: 2 }).notNull(),
  total: decimal("total", { precision: 12, scale: 2 }).notNull(),
  installments: integer("installments").default(1),
  status: varchar("status").notNull().default("open"), // open, paid, overdue, cancelled
  dueDate: timestamp("due_date"),
  pdfUrl: varchar("pdf_url"),
  sentAt: timestamp("sent_at"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAdminInvoiceSchema = createInsertSchema(adminInvoices).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertAdminInvoice = z.infer<typeof insertAdminInvoiceSchema>;
export type AdminInvoice = typeof adminInvoices.$inferSelect;

// Client Users table - Users that belong to specific clients/offices
// Allows each client to have their own login credentials
export const clientUsers = pgTable("client_users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  officeId: varchar("office_id").notNull().references(() => offices.id, { onDelete: "cascade" }),
  name: varchar("name").notNull(),
  email: varchar("email").notNull().unique(),
  password: varchar("password").notNull(), // bcrypt hash
  role: varchar("role").notNull().default("client_user"), // 'client_admin' or 'client_user'
  isActive: boolean("is_active").default(true),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const clientUsersRelations = relations(clientUsers, ({ one }) => ({
  office: one(offices, {
    fields: [clientUsers.officeId],
    references: [offices.id],
  }),
}));

export const insertClientUserSchema = createInsertSchema(clientUsers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastLoginAt: true,
});
export type InsertClientUser = z.infer<typeof insertClientUserSchema>;
export type ClientUser = typeof clientUsers.$inferSelect;

// Legacy support: Keep clients table for backward compatibility
// This will be deprecated in favor of buyers
export const clients = pgTable("clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name").notNull(),
  email: varchar("email"),
  phone: varchar("phone"),
  company: varchar("company"),
  address: text("address"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const clientsRelations = relations(clients, ({ one }) => ({
  user: one(users, {
    fields: [clients.userId],
    references: [users.id],
  }),
}));

export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clients.$inferSelect;

// Extended types for frontend
export type InvoiceWithBuyer = Invoice & { buyer: Buyer };
export type InvoiceWithDetails = Invoice & { buyer: Buyer; items: InvoiceItem[] };
export type OfficeWithSettings = Office & { settings?: OfficeSettings };
export type InvoiceWithClient = Invoice & { client: Client }; // Legacy support
export type SubscriptionWithPlan = Subscription & { plan?: Plan };
export type SubscriptionWithOffice = Subscription & { office: Office; plan?: Plan };
export type SubscriptionInvoiceWithDetails = SubscriptionInvoice & { 
  subscription?: Subscription; 
  office: Office;
  plan?: Plan;
};

// Dashboard stats types
export interface DashboardStats {
  totalBuyers: number;
  totalInvoices: number;
  totalSold: string;
  totalReceived: string;
  totalToReceive: string;
  overdueAmount: string;
  defaultPercentage: number;
}

export interface SuperAdminStats extends DashboardStats {
  totalOffices: number;
  activeOffices: number;
  totalSubscriptions?: number;
  activeSubscriptions?: number;
  monthlyRecurringRevenue?: string;
}

// User with office info
export type UserWithOffice = User & { office?: Office };

// Client user with office info
export type ClientUserWithOffice = ClientUser & { office?: Office };

// Plan periodicity helper
export type PlanPeriodicity = 'monthly' | 'quarterly' | 'annual';

// Subscription status helper
export type SubscriptionStatus = 'active' | 'past_due' | 'blocked' | 'cancelled';
