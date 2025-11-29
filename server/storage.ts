import {
  users,
  clients,
  invoices,
  plans,
  offices,
  buyers,
  invoiceItems,
  reports,
  officeSettings,
  systemSettings,
  webhookLogs,
  clientUsers,
  adminInvoices,
  subscriptions,
  subscriptionInvoices,
  type User,
  type UpsertUser,
  type Client,
  type InsertClient,
  type Invoice,
  type InsertInvoice,
  type Plan,
  type InsertPlan,
  type Office,
  type InsertOffice,
  type Buyer,
  type InsertBuyer,
  type InvoiceItem,
  type InsertInvoiceItem,
  type Report,
  type InsertReport,
  type OfficeSettings,
  type InsertOfficeSettings,
  type SystemSettings,
  type InsertSystemSettings,
  type WebhookLog,
  type InsertWebhookLog,
  type InvoiceWithBuyer,
  type DashboardStats,
  type SuperAdminStats,
  type ClientUser,
  type InsertClientUser,
  type AdminInvoice,
  type InsertAdminInvoice,
  type Subscription,
  type InsertSubscription,
  type SubscriptionInvoice,
  type InsertSubscriptionInvoice,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, gte, or, ne } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  createLocalUser(userData: { email: string; password: string; firstName: string; lastName: string; phone?: string; role?: string }): Promise<User>;
  updateUserRole(userId: string, role: string, officeId?: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;

  // Legacy Client operations (backward compatibility)
  getClients(userId: string): Promise<Client[]>;
  getClient(id: string, userId: string): Promise<Client | undefined>;
  createClient(userId: string, client: InsertClient): Promise<Client>;
  updateClient(id: string, userId: string, client: Partial<InsertClient>): Promise<Client | undefined>;
  deleteClient(id: string, userId: string): Promise<boolean>;

  // Office operations
  getOffices(): Promise<Office[]>;
  getOffice(id: string): Promise<Office | undefined>;
  getOfficeByEmail(email: string): Promise<Office | undefined>;
  createOffice(office: InsertOffice): Promise<Office>;
  updateOffice(id: string, office: Partial<InsertOffice>): Promise<Office | undefined>;
  deleteOffice(id: string): Promise<boolean>;
  incrementOfficeInvoiceCount(officeId: string): Promise<void>;
  decrementOfficeInvoiceCount(officeId: string): Promise<void>;
  resetOfficeMonthlyInvoiceCounts(): Promise<void>;

  // Buyer operations
  getAllBuyers(): Promise<Buyer[]>;
  getBuyers(officeId: string): Promise<Buyer[]>;
  getBuyer(id: string, officeId: string): Promise<Buyer | undefined>;
  createBuyer(officeId: string, buyer: InsertBuyer): Promise<Buyer>;
  updateBuyer(id: string, officeId: string, buyer: Partial<InsertBuyer>): Promise<Buyer | undefined>;
  deleteBuyer(id: string, officeId: string): Promise<boolean>;

  // Invoice operations (multi-tenant)
  getInvoicesByOffice(officeId: string, limit?: number): Promise<InvoiceWithBuyer[]>;
  getInvoice(id: string, officeId: string): Promise<InvoiceWithBuyer | undefined>;
  getAllInvoices(limit?: number): Promise<(Invoice & { buyer?: Buyer; office?: Office })[]>;
  createInvoice(officeId: string, invoice: InsertInvoice): Promise<Invoice>;
  updateInvoice(id: string, officeId: string, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined>;
  deleteInvoice(id: string, officeId: string): Promise<boolean>;
  getInvoicesThisMonthByOffice(officeId: string): Promise<number>;

  // Invoice Items operations
  getInvoiceItems(invoiceId: string): Promise<InvoiceItem[]>;
  createInvoiceItem(item: InsertInvoiceItem): Promise<InvoiceItem>;
  updateInvoiceItem(id: string, item: Partial<InsertInvoiceItem>): Promise<InvoiceItem | undefined>;
  deleteInvoiceItem(id: string): Promise<boolean>;
  deleteInvoiceItems(invoiceId: string): Promise<void>;

  // Reports operations
  getReports(ownerId: string, ownerType: string): Promise<Report[]>;
  getAllReports(): Promise<Report[]>;
  createReport(report: InsertReport): Promise<Report>;
  deleteReport(id: string): Promise<boolean>;

  // Office Settings operations
  getOfficeSettings(officeId: string): Promise<OfficeSettings | undefined>;
  upsertOfficeSettings(officeId: string, settings: Partial<InsertOfficeSettings>): Promise<OfficeSettings>;

  // System Settings operations
  getSystemSettings(): Promise<SystemSettings | undefined>;
  updateSystemSettings(settings: Partial<InsertSystemSettings>): Promise<SystemSettings>;

  // Plan operations (Dynamic pricing)
  getPlans(): Promise<Plan[]>;
  getActivePlans(): Promise<Plan[]>;
  getPlan(id: string): Promise<Plan | undefined>;
  createPlan(plan: InsertPlan): Promise<Plan>;
  updatePlan(id: string, plan: Partial<InsertPlan>): Promise<Plan | undefined>;
  deletePlan(id: string): Promise<boolean>;
  seedPlans(): Promise<void>;

  // Subscription operations
  getSubscriptions(): Promise<Subscription[]>;
  getSubscription(id: string): Promise<Subscription | undefined>;
  getSubscriptionByOffice(officeId: string): Promise<Subscription | undefined>;
  createSubscription(subscription: InsertSubscription): Promise<Subscription>;
  updateSubscription(id: string, subscription: Partial<InsertSubscription>): Promise<Subscription | undefined>;
  cancelSubscription(id: string): Promise<Subscription | undefined>;
  blockSubscription(id: string, reason: string): Promise<Subscription | undefined>;
  unblockSubscription(id: string): Promise<Subscription | undefined>;
  getSubscriptionsDueSoon(days: number): Promise<Subscription[]>;
  getOverdueSubscriptions(days: number): Promise<Subscription[]>;

  // Subscription Invoice operations
  getSubscriptionInvoices(): Promise<SubscriptionInvoice[]>;
  getSubscriptionInvoicesBySubscription(subscriptionId: string): Promise<SubscriptionInvoice[]>;
  getSubscriptionInvoice(id: string): Promise<SubscriptionInvoice | undefined>;
  getAllSubscriptionInvoices(): Promise<SubscriptionInvoice[]>;
  createSubscriptionInvoice(invoice: InsertSubscriptionInvoice): Promise<SubscriptionInvoice>;
  updateSubscriptionInvoice(id: string, invoice: Partial<InsertSubscriptionInvoice>): Promise<SubscriptionInvoice | undefined>;
  markSubscriptionInvoicePaid(id: string, paymentMethod: string): Promise<SubscriptionInvoice | undefined>;
  getPendingSubscriptionInvoices(): Promise<SubscriptionInvoice[]>;
  getNextSubscriptionInvoiceNumber(): Promise<string>;

  // Dashboard stats
  getOfficeDashboardStats(officeId: string): Promise<DashboardStats>;
  getSuperAdminDashboardStats(): Promise<SuperAdminStats>;

  // Webhook logs operations
  getWebhookLogs(limit?: number): Promise<WebhookLog[]>;
  createWebhookLog(log: InsertWebhookLog): Promise<WebhookLog>;
  updateWebhookLog(id: string, updates: Partial<InsertWebhookLog>): Promise<WebhookLog | undefined>;

  // Client Users operations
  getClientUsers(officeId: string): Promise<ClientUser[]>;
  getClientUser(id: string): Promise<ClientUser | undefined>;
  getClientUserByEmail(email: string): Promise<ClientUser | undefined>;
  createClientUser(clientUser: InsertClientUser): Promise<ClientUser>;
  updateClientUser(id: string, clientUser: Partial<InsertClientUser>): Promise<ClientUser | undefined>;
  deleteClientUser(id: string): Promise<boolean>;
  updateClientUserLastLogin(id: string): Promise<void>;

  // Admin Invoices operations (Super Admin's personal invoices)
  getAdminInvoices(): Promise<AdminInvoice[]>;
  getAdminInvoice(id: string): Promise<AdminInvoice | undefined>;
  createAdminInvoice(invoice: InsertAdminInvoice): Promise<AdminInvoice>;
  updateAdminInvoice(id: string, invoice: Partial<InsertAdminInvoice>): Promise<AdminInvoice | undefined>;
  deleteAdminInvoice(id: string): Promise<boolean>;
  getNextAdminInvoiceNumber(): Promise<string>;
  getAdminInvoicesMonthlySales(): Promise<{ month: string; total: number }[]>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createLocalUser(userData: { email: string; password: string; firstName: string; lastName: string; phone?: string; role?: string }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        email: userData.email,
        password: userData.password,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phone: userData.phone,
        role: userData.role || "office",
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const updateSet: any = {
      firstName: userData.firstName,
      lastName: userData.lastName,
      profileImageUrl: userData.profileImageUrl,
      updatedAt: new Date(),
    };
    
    // Only update role if provided (from OIDC claims)
    if (userData.role) {
      updateSet.role = userData.role;
    }
    
    // First check if a user with this email already exists (e.g., from local auth)
    if (userData.email) {
      const existingByEmail = await this.getUserByEmail(userData.email);
      if (existingByEmail) {
        // User exists with this email, update instead of insert
        const [updated] = await db
          .update(users)
          .set(updateSet)
          .where(eq(users.email, userData.email))
          .returning();
        return updated;
      }
    }
    
    // No existing user with this email, proceed with normal upsert by ID
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: { ...updateSet, email: userData.email },
      })
      .returning();
    return user;
  }

  async updateUserRole(userId: string, role: string, officeId?: string): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ role, officeId, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  // Legacy Client operations (backward compatibility)
  async getClients(userId: string): Promise<Client[]> {
    return await db
      .select()
      .from(clients)
      .where(eq(clients.userId, userId))
      .orderBy(desc(clients.createdAt));
  }

  async getClient(id: string, userId: string): Promise<Client | undefined> {
    const [client] = await db
      .select()
      .from(clients)
      .where(and(eq(clients.id, id), eq(clients.userId, userId)));
    return client;
  }

  async createClient(userId: string, clientData: InsertClient): Promise<Client> {
    const [client] = await db
      .insert(clients)
      .values({ ...clientData, userId })
      .returning();
    return client;
  }

  async updateClient(
    id: string,
    userId: string,
    clientData: Partial<InsertClient>
  ): Promise<Client | undefined> {
    const [client] = await db
      .update(clients)
      .set({ ...clientData, updatedAt: new Date() })
      .where(and(eq(clients.id, id), eq(clients.userId, userId)))
      .returning();
    return client;
  }

  async deleteClient(id: string, userId: string): Promise<boolean> {
    const result = await db
      .delete(clients)
      .where(and(eq(clients.id, id), eq(clients.userId, userId)))
      .returning();
    return result.length > 0;
  }

  // Office operations
  async getOffices(): Promise<Office[]> {
    return await db.select().from(offices).orderBy(desc(offices.createdAt));
  }

  async getOffice(id: string): Promise<Office | undefined> {
    const [office] = await db.select().from(offices).where(eq(offices.id, id));
    return office;
  }

  async getOfficeByEmail(email: string): Promise<Office | undefined> {
    const [office] = await db.select().from(offices).where(eq(offices.email, email));
    return office;
  }

  async createOffice(officeData: InsertOffice): Promise<Office> {
    const [office] = await db.insert(offices).values(officeData).returning();
    
    // Create default settings for the office
    await db.insert(officeSettings).values({
      officeId: office.id,
      contactEmail: officeData.email,
    });
    
    return office;
  }

  async updateOffice(id: string, officeData: Partial<InsertOffice>): Promise<Office | undefined> {
    const [office] = await db
      .update(offices)
      .set({ ...officeData, updatedAt: new Date() })
      .where(eq(offices.id, id))
      .returning();
    return office;
  }

  async deleteOffice(id: string): Promise<boolean> {
    const result = await db.delete(offices).where(eq(offices.id, id)).returning();
    return result.length > 0;
  }

  async incrementOfficeInvoiceCount(officeId: string): Promise<void> {
    await db
      .update(offices)
      .set({
        invoicesUsedThisMonth: sql`${offices.invoicesUsedThisMonth} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(offices.id, officeId));
  }

  async decrementOfficeInvoiceCount(officeId: string): Promise<void> {
    await db
      .update(offices)
      .set({
        invoicesUsedThisMonth: sql`GREATEST(0, ${offices.invoicesUsedThisMonth} - 1)`,
        updatedAt: new Date(),
      })
      .where(eq(offices.id, officeId));
  }

  async resetOfficeMonthlyInvoiceCounts(): Promise<void> {
    await db
      .update(offices)
      .set({
        invoicesUsedThisMonth: 0,
        billingCycleStart: new Date(),
        updatedAt: new Date(),
      });
  }

  // Buyer operations
  async getAllBuyers(): Promise<Buyer[]> {
    return await db
      .select()
      .from(buyers)
      .orderBy(desc(buyers.createdAt));
  }

  async getBuyers(officeId: string): Promise<Buyer[]> {
    return await db
      .select()
      .from(buyers)
      .where(eq(buyers.officeId, officeId))
      .orderBy(desc(buyers.createdAt));
  }

  async getBuyer(id: string, officeId: string): Promise<Buyer | undefined> {
    const [buyer] = await db
      .select()
      .from(buyers)
      .where(and(eq(buyers.id, id), eq(buyers.officeId, officeId)));
    return buyer;
  }

  async createBuyer(officeId: string, buyerData: InsertBuyer): Promise<Buyer> {
    const [buyer] = await db
      .insert(buyers)
      .values({ ...buyerData, officeId })
      .returning();
    return buyer;
  }

  async updateBuyer(
    id: string,
    officeId: string,
    buyerData: Partial<InsertBuyer>
  ): Promise<Buyer | undefined> {
    const [buyer] = await db
      .update(buyers)
      .set({ ...buyerData, updatedAt: new Date() })
      .where(and(eq(buyers.id, id), eq(buyers.officeId, officeId)))
      .returning();
    return buyer;
  }

  async deleteBuyer(id: string, officeId: string): Promise<boolean> {
    const result = await db
      .delete(buyers)
      .where(and(eq(buyers.id, id), eq(buyers.officeId, officeId)))
      .returning();
    return result.length > 0;
  }

  // Invoice operations (multi-tenant)
  async getInvoicesByOffice(officeId: string, limit?: number): Promise<InvoiceWithBuyer[]> {
    const query = db
      .select({
        invoice: invoices,
        buyer: buyers,
      })
      .from(invoices)
      .leftJoin(buyers, eq(invoices.buyerId, buyers.id))
      .where(eq(invoices.officeId, officeId))
      .orderBy(desc(invoices.createdAt));

    const results = limit ? await query.limit(limit) : await query;

    return results.map((r) => ({
      ...r.invoice,
      buyer: r.buyer!,
    }));
  }

  async getInvoice(id: string, officeId: string): Promise<InvoiceWithBuyer | undefined> {
    const [result] = await db
      .select({
        invoice: invoices,
        buyer: buyers,
      })
      .from(invoices)
      .leftJoin(buyers, eq(invoices.buyerId, buyers.id))
      .where(and(eq(invoices.id, id), eq(invoices.officeId, officeId)));

    if (!result) return undefined;

    return {
      ...result.invoice,
      buyer: result.buyer!,
    };
  }

  async getAllInvoices(limit?: number): Promise<(Invoice & { buyer?: Buyer; office?: Office })[]> {
    const query = db
      .select({
        invoice: invoices,
        buyer: buyers,
        office: offices,
      })
      .from(invoices)
      .leftJoin(buyers, eq(invoices.buyerId, buyers.id))
      .leftJoin(offices, eq(invoices.officeId, offices.id))
      .orderBy(desc(invoices.createdAt));

    const results = limit ? await query.limit(limit) : await query;

    return results.map((r) => ({
      ...r.invoice,
      buyer: r.buyer ?? undefined,
      office: r.office ?? undefined,
    }));
  }

  async createInvoice(officeId: string, invoiceData: InsertInvoice): Promise<Invoice> {
    const [invoice] = await db
      .insert(invoices)
      .values({ ...invoiceData, officeId })
      .returning();
    return invoice;
  }

  async updateInvoice(
    id: string,
    officeId: string,
    invoiceData: Partial<InsertInvoice>
  ): Promise<Invoice | undefined> {
    const [invoice] = await db
      .update(invoices)
      .set({ ...invoiceData, updatedAt: new Date() })
      .where(and(eq(invoices.id, id), eq(invoices.officeId, officeId)))
      .returning();
    return invoice;
  }

  async deleteInvoice(id: string, officeId: string): Promise<boolean> {
    const result = await db
      .delete(invoices)
      .where(and(eq(invoices.id, id), eq(invoices.officeId, officeId)))
      .returning();
    return result.length > 0;
  }

  async getInvoicesThisMonthByOffice(officeId: string): Promise<number> {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(invoices)
      .where(
        and(
          eq(invoices.officeId, officeId),
          gte(invoices.createdAt, startOfMonth)
        )
      );

    return Number(result[0]?.count ?? 0);
  }

  // Invoice Items operations
  async getInvoiceItems(invoiceId: string): Promise<InvoiceItem[]> {
    return await db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, invoiceId));
  }

  async createInvoiceItem(itemData: InsertInvoiceItem): Promise<InvoiceItem> {
    const [item] = await db.insert(invoiceItems).values(itemData).returning();
    return item;
  }

  async updateInvoiceItem(id: string, itemData: Partial<InsertInvoiceItem>): Promise<InvoiceItem | undefined> {
    const [item] = await db
      .update(invoiceItems)
      .set(itemData)
      .where(eq(invoiceItems.id, id))
      .returning();
    return item;
  }

  async deleteInvoiceItem(id: string): Promise<boolean> {
    const result = await db.delete(invoiceItems).where(eq(invoiceItems.id, id)).returning();
    return result.length > 0;
  }

  async deleteInvoiceItems(invoiceId: string): Promise<void> {
    await db.delete(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
  }

  // Reports operations
  async getReports(ownerId: string, ownerType: string): Promise<Report[]> {
    return await db
      .select()
      .from(reports)
      .where(and(eq(reports.ownerId, ownerId), eq(reports.ownerType, ownerType)))
      .orderBy(desc(reports.createdAt));
  }

  async getAllReports(): Promise<Report[]> {
    return await db.select().from(reports).orderBy(desc(reports.createdAt));
  }

  async createReport(reportData: InsertReport): Promise<Report> {
    const [report] = await db.insert(reports).values(reportData).returning();
    return report;
  }

  async deleteReport(id: string): Promise<boolean> {
    const result = await db.delete(reports).where(eq(reports.id, id)).returning();
    return result.length > 0;
  }

  // Office Settings operations
  async getOfficeSettings(officeId: string): Promise<OfficeSettings | undefined> {
    const [settings] = await db
      .select()
      .from(officeSettings)
      .where(eq(officeSettings.officeId, officeId));
    return settings;
  }

  async upsertOfficeSettings(officeId: string, settingsData: Partial<InsertOfficeSettings>): Promise<OfficeSettings> {
    const existing = await this.getOfficeSettings(officeId);
    
    if (existing) {
      const [settings] = await db
        .update(officeSettings)
        .set({ ...settingsData, updatedAt: new Date() })
        .where(eq(officeSettings.officeId, officeId))
        .returning();
      return settings;
    } else {
      const [settings] = await db
        .insert(officeSettings)
        .values({ ...settingsData, officeId })
        .returning();
      return settings;
    }
  }

  // System Settings operations
  async getSystemSettings(): Promise<SystemSettings | undefined> {
    const [settings] = await db.select().from(systemSettings).where(eq(systemSettings.id, "global"));
    return settings;
  }

  async updateSystemSettings(settingsData: Partial<InsertSystemSettings>): Promise<SystemSettings> {
    const [settings] = await db
      .update(systemSettings)
      .set({ ...settingsData, updatedAt: new Date() })
      .where(eq(systemSettings.id, "global"))
      .returning();
    return settings;
  }

  // Plan operations
  async getPlans(): Promise<Plan[]> {
    return await db.select().from(plans);
  }

  async getPlan(id: string): Promise<Plan | undefined> {
    const [plan] = await db.select().from(plans).where(eq(plans.id, id));
    return plan;
  }

  async seedPlans(): Promise<void> {
    const existingPlans = await this.getPlans();
    if (existingPlans.length > 0) return;

    await db.insert(plans).values([
      {
        id: "starter",
        name: "Starter",
        description: "Perfect for small offices just getting started",
        monthlyLimit: 50,
        price: "29.00",
        features: [
          "Up to 50 invoices per month",
          "Unlimited buyers",
          "Basic dashboard",
          "Email support",
        ],
        isPopular: false,
      },
      {
        id: "professional",
        name: "Professional",
        description: "For growing offices that need more capacity",
        monthlyLimit: 200,
        price: "79.00",
        features: [
          "Up to 200 invoices per month",
          "Unlimited buyers",
          "Advanced analytics",
          "Priority support",
          "Custom invoice templates",
          "PDF export",
        ],
        isPopular: true,
      },
      {
        id: "enterprise",
        name: "Enterprise",
        description: "For established offices with high volume needs",
        monthlyLimit: -1,
        price: "149.00",
        features: [
          "Unlimited invoices",
          "Unlimited buyers",
          "Full analytics suite",
          "Dedicated support",
          "Custom integrations",
          "Team collaboration",
          "API access",
        ],
        isPopular: false,
      },
    ]);
  }

  // Extended Plan operations
  async getActivePlans(): Promise<Plan[]> {
    return await db.select().from(plans).where(eq(plans.isActive, true));
  }

  async createPlan(plan: InsertPlan): Promise<Plan> {
    const [newPlan] = await db.insert(plans).values(plan).returning();
    return newPlan;
  }

  async updatePlan(id: string, plan: Partial<InsertPlan>): Promise<Plan | undefined> {
    const [updated] = await db
      .update(plans)
      .set({ ...plan, updatedAt: new Date() })
      .where(eq(plans.id, id))
      .returning();
    return updated;
  }

  async deletePlan(id: string): Promise<boolean> {
    const result = await db.delete(plans).where(eq(plans.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Subscription operations
  async getSubscriptions(): Promise<Subscription[]> {
    return await db.select().from(subscriptions).orderBy(desc(subscriptions.createdAt));
  }

  async getSubscription(id: string): Promise<Subscription | undefined> {
    const [subscription] = await db.select().from(subscriptions).where(eq(subscriptions.id, id));
    return subscription;
  }

  async getSubscriptionByOffice(officeId: string): Promise<Subscription | undefined> {
    const [subscription] = await db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.officeId, officeId), ne(subscriptions.status, 'cancelled')));
    return subscription;
  }

  async createSubscription(subscription: InsertSubscription): Promise<Subscription> {
    const [newSubscription] = await db.insert(subscriptions).values(subscription).returning();
    return newSubscription;
  }

  async updateSubscription(id: string, subscription: Partial<InsertSubscription>): Promise<Subscription | undefined> {
    const [updated] = await db
      .update(subscriptions)
      .set({ ...subscription, updatedAt: new Date() })
      .where(eq(subscriptions.id, id))
      .returning();
    return updated;
  }

  async cancelSubscription(id: string): Promise<Subscription | undefined> {
    const [updated] = await db
      .update(subscriptions)
      .set({ 
        status: 'cancelled', 
        cancelledAt: new Date(),
        updatedAt: new Date() 
      })
      .where(eq(subscriptions.id, id))
      .returning();
    return updated;
  }

  async blockSubscription(id: string, reason: string): Promise<Subscription | undefined> {
    const [updated] = await db
      .update(subscriptions)
      .set({ 
        status: 'blocked', 
        blockedAt: new Date(),
        blockedReason: reason,
        updatedAt: new Date() 
      })
      .where(eq(subscriptions.id, id))
      .returning();
    return updated;
  }

  async unblockSubscription(id: string): Promise<Subscription | undefined> {
    const [updated] = await db
      .update(subscriptions)
      .set({ 
        status: 'active', 
        blockedAt: null,
        blockedReason: null,
        updatedAt: new Date() 
      })
      .where(eq(subscriptions.id, id))
      .returning();
    return updated;
  }

  async getSubscriptionsDueSoon(days: number): Promise<Subscription[]> {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);
    
    return await db
      .select()
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.status, 'active'),
          sql`${subscriptions.nextBillingDate} <= ${futureDate}`,
          sql`${subscriptions.nextBillingDate} >= NOW()`
        )
      );
  }

  async getOverdueSubscriptions(days: number): Promise<Subscription[]> {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - days);
    
    return await db
      .select()
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.status, 'active'),
          sql`${subscriptions.nextBillingDate} < NOW()`,
          sql`${subscriptions.nextBillingDate} >= ${pastDate}`
        )
      );
  }

  // Subscription Invoice operations
  async getSubscriptionInvoices(): Promise<SubscriptionInvoice[]> {
    return await db
      .select()
      .from(subscriptionInvoices)
      .orderBy(desc(subscriptionInvoices.createdAt));
  }

  async getSubscriptionInvoicesBySubscription(subscriptionId: string): Promise<SubscriptionInvoice[]> {
    return await db
      .select()
      .from(subscriptionInvoices)
      .where(eq(subscriptionInvoices.subscriptionId, subscriptionId))
      .orderBy(desc(subscriptionInvoices.createdAt));
  }

  async getSubscriptionInvoice(id: string): Promise<SubscriptionInvoice | undefined> {
    const [invoice] = await db.select().from(subscriptionInvoices).where(eq(subscriptionInvoices.id, id));
    return invoice;
  }

  async getAllSubscriptionInvoices(): Promise<SubscriptionInvoice[]> {
    return await db
      .select()
      .from(subscriptionInvoices)
      .orderBy(desc(subscriptionInvoices.createdAt));
  }

  async createSubscriptionInvoice(invoice: InsertSubscriptionInvoice): Promise<SubscriptionInvoice> {
    const [newInvoice] = await db.insert(subscriptionInvoices).values(invoice).returning();
    return newInvoice;
  }

  async updateSubscriptionInvoice(id: string, invoice: Partial<InsertSubscriptionInvoice>): Promise<SubscriptionInvoice | undefined> {
    const [updated] = await db
      .update(subscriptionInvoices)
      .set({ ...invoice, updatedAt: new Date() })
      .where(eq(subscriptionInvoices.id, id))
      .returning();
    return updated;
  }

  async markSubscriptionInvoicePaid(id: string, paymentMethod: string): Promise<SubscriptionInvoice | undefined> {
    const [updated] = await db
      .update(subscriptionInvoices)
      .set({ 
        status: 'paid', 
        paidAt: new Date(),
        paymentMethod,
        updatedAt: new Date() 
      })
      .where(eq(subscriptionInvoices.id, id))
      .returning();
    return updated;
  }

  async getPendingSubscriptionInvoices(): Promise<SubscriptionInvoice[]> {
    return await db
      .select()
      .from(subscriptionInvoices)
      .where(eq(subscriptionInvoices.status, 'pending'))
      .orderBy(subscriptionInvoices.dueDate);
  }

  async getNextSubscriptionInvoiceNumber(): Promise<string> {
    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(subscriptionInvoices);
    const count = Number(result?.count || 0) + 1;
    return `SUB-${String(count).padStart(6, '0')}`;
  }

  // Dashboard stats for Office
  async getOfficeDashboardStats(officeId: string): Promise<DashboardStats> {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    // Total buyers
    const buyersResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(buyers)
      .where(eq(buyers.officeId, officeId));

    // Total invoices
    const invoicesResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(invoices)
      .where(eq(invoices.officeId, officeId));

    // Total sold (all invoices)
    const soldResult = await db
      .select({ total: sql<string>`COALESCE(SUM(total), 0)` })
      .from(invoices)
      .where(eq(invoices.officeId, officeId));

    // Total received (paid invoices)
    const receivedResult = await db
      .select({ total: sql<string>`COALESCE(SUM(total), 0)` })
      .from(invoices)
      .where(and(eq(invoices.officeId, officeId), eq(invoices.status, "paid")));

    // Total to receive (open + pending)
    const toReceiveResult = await db
      .select({ total: sql<string>`COALESCE(SUM(total), 0)` })
      .from(invoices)
      .where(
        and(
          eq(invoices.officeId, officeId),
          or(eq(invoices.status, "open"), eq(invoices.status, "pending"))
        )
      );

    // Overdue amount
    const overdueResult = await db
      .select({ total: sql<string>`COALESCE(SUM(total), 0)` })
      .from(invoices)
      .where(and(eq(invoices.officeId, officeId), eq(invoices.status, "overdue")));

    const totalSold = parseFloat(soldResult[0]?.total || "0");
    const totalReceived = parseFloat(receivedResult[0]?.total || "0");
    const toReceive = parseFloat(toReceiveResult[0]?.total || "0");
    const overdueAmount = parseFloat(overdueResult[0]?.total || "0");
    
    const defaultPercentage = totalSold > 0 ? (overdueAmount / totalSold) * 100 : 0;

    const formatCurrency = (value: number) =>
      `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    return {
      totalBuyers: Number(buyersResult[0]?.count ?? 0),
      totalInvoices: Number(invoicesResult[0]?.count ?? 0),
      totalSold: formatCurrency(totalSold),
      totalReceived: formatCurrency(totalReceived),
      totalToReceive: formatCurrency(toReceive),
      overdueAmount: formatCurrency(overdueAmount),
      defaultPercentage: Math.round(defaultPercentage * 100) / 100,
    };
  }

  // Dashboard stats for Super Admin
  async getSuperAdminDashboardStats(): Promise<SuperAdminStats> {
    // Total and active offices
    const officesResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(offices);

    const activeOfficesResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(offices)
      .where(eq(offices.isActive, true));

    // Total buyers
    const buyersResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(buyers);

    // Total invoices
    const invoicesResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(invoices);

    // Total sold
    const soldResult = await db
      .select({ total: sql<string>`COALESCE(SUM(total), 0)` })
      .from(invoices);

    // Total received
    const receivedResult = await db
      .select({ total: sql<string>`COALESCE(SUM(total), 0)` })
      .from(invoices)
      .where(eq(invoices.status, "paid"));

    // Total to receive
    const toReceiveResult = await db
      .select({ total: sql<string>`COALESCE(SUM(total), 0)` })
      .from(invoices)
      .where(or(eq(invoices.status, "open"), eq(invoices.status, "pending")));

    // Overdue amount
    const overdueResult = await db
      .select({ total: sql<string>`COALESCE(SUM(total), 0)` })
      .from(invoices)
      .where(eq(invoices.status, "overdue"));

    const totalSold = parseFloat(soldResult[0]?.total || "0");
    const totalReceived = parseFloat(receivedResult[0]?.total || "0");
    const toReceive = parseFloat(toReceiveResult[0]?.total || "0");
    const overdueAmount = parseFloat(overdueResult[0]?.total || "0");
    
    const defaultPercentage = totalSold > 0 ? (overdueAmount / totalSold) * 100 : 0;

    const formatCurrency = (value: number) =>
      `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    return {
      totalOffices: Number(officesResult[0]?.count ?? 0),
      activeOffices: Number(activeOfficesResult[0]?.count ?? 0),
      totalBuyers: Number(buyersResult[0]?.count ?? 0),
      totalInvoices: Number(invoicesResult[0]?.count ?? 0),
      totalSold: formatCurrency(totalSold),
      totalReceived: formatCurrency(totalReceived),
      totalToReceive: formatCurrency(toReceive),
      overdueAmount: formatCurrency(overdueAmount),
      defaultPercentage: Math.round(defaultPercentage * 100) / 100,
    };
  }

  // Webhook logs operations
  async getWebhookLogs(limit: number = 100): Promise<WebhookLog[]> {
    return await db
      .select()
      .from(webhookLogs)
      .orderBy(desc(webhookLogs.createdAt))
      .limit(limit);
  }

  async createWebhookLog(logData: InsertWebhookLog): Promise<WebhookLog> {
    const [log] = await db.insert(webhookLogs).values(logData).returning();
    return log;
  }

  async updateWebhookLog(id: string, updates: Partial<InsertWebhookLog>): Promise<WebhookLog | undefined> {
    const [log] = await db
      .update(webhookLogs)
      .set(updates)
      .where(eq(webhookLogs.id, id))
      .returning();
    return log;
  }

  // Client Users operations
  async getClientUsers(officeId: string): Promise<ClientUser[]> {
    return await db
      .select()
      .from(clientUsers)
      .where(eq(clientUsers.officeId, officeId))
      .orderBy(desc(clientUsers.createdAt));
  }

  async getClientUser(id: string): Promise<ClientUser | undefined> {
    const [user] = await db
      .select()
      .from(clientUsers)
      .where(eq(clientUsers.id, id));
    return user;
  }

  async getClientUserByEmail(email: string): Promise<ClientUser | undefined> {
    const [user] = await db
      .select()
      .from(clientUsers)
      .where(eq(clientUsers.email, email));
    return user;
  }

  async createClientUser(clientUserData: InsertClientUser): Promise<ClientUser> {
    const [user] = await db
      .insert(clientUsers)
      .values(clientUserData)
      .returning();
    return user;
  }

  async updateClientUser(id: string, clientUserData: Partial<InsertClientUser>): Promise<ClientUser | undefined> {
    const [user] = await db
      .update(clientUsers)
      .set({ ...clientUserData, updatedAt: new Date() })
      .where(eq(clientUsers.id, id))
      .returning();
    return user;
  }

  async deleteClientUser(id: string): Promise<boolean> {
    const result = await db
      .delete(clientUsers)
      .where(eq(clientUsers.id, id))
      .returning();
    return result.length > 0;
  }

  async updateClientUserLastLogin(id: string): Promise<void> {
    await db
      .update(clientUsers)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(clientUsers.id, id));
  }

  // Admin Invoices operations
  async getAdminInvoices(): Promise<AdminInvoice[]> {
    return await db
      .select()
      .from(adminInvoices)
      .orderBy(desc(adminInvoices.createdAt));
  }

  async getAdminInvoice(id: string): Promise<AdminInvoice | undefined> {
    const [invoice] = await db
      .select()
      .from(adminInvoices)
      .where(eq(adminInvoices.id, id));
    return invoice;
  }

  async createAdminInvoice(invoiceData: InsertAdminInvoice): Promise<AdminInvoice> {
    const [invoice] = await db
      .insert(adminInvoices)
      .values(invoiceData)
      .returning();
    return invoice;
  }

  async updateAdminInvoice(id: string, invoiceData: Partial<InsertAdminInvoice>): Promise<AdminInvoice | undefined> {
    const [invoice] = await db
      .update(adminInvoices)
      .set({ ...invoiceData, updatedAt: new Date() })
      .where(eq(adminInvoices.id, id))
      .returning();
    return invoice;
  }

  async deleteAdminInvoice(id: string): Promise<boolean> {
    const result = await db
      .delete(adminInvoices)
      .where(eq(adminInvoices.id, id))
      .returning();
    return result.length > 0;
  }

  async getNextAdminInvoiceNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    
    const [lastInvoice] = await db
      .select()
      .from(adminInvoices)
      .orderBy(desc(adminInvoices.createdAt))
      .limit(1);

    let sequence = 1;
    if (lastInvoice && lastInvoice.invoiceNumber) {
      const parts = lastInvoice.invoiceNumber.split('-');
      if (parts.length === 3) {
        sequence = parseInt(parts[2], 10) + 1;
      }
    }

    return `ADM-${year}${month}-${String(sequence).padStart(4, '0')}`;
  }

  async getAdminInvoicesMonthlySales(): Promise<{ month: string; total: number }[]> {
    const result = await db.execute(sql`
      SELECT 
        TO_CHAR(created_at, 'YYYY-MM') as month,
        COALESCE(SUM(total::numeric), 0) as total
      FROM admin_invoices
      WHERE created_at >= NOW() - INTERVAL '12 months'
      GROUP BY TO_CHAR(created_at, 'YYYY-MM')
      ORDER BY month ASC
    `);
    
    return (result.rows || []).map((row: any) => ({
      month: row.month,
      total: parseFloat(row.total) || 0,
    }));
  }
}

export const storage = new DatabaseStorage();
