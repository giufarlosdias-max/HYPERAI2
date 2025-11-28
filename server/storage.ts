import {
  users,
  clients,
  invoices,
  plans,
  type User,
  type UpsertUser,
  type Client,
  type InsertClient,
  type Invoice,
  type InsertInvoice,
  type Plan,
  type InvoiceWithClient,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, gte } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUserPlan(userId: string, planId: string): Promise<User | undefined>;
  incrementUserInvoiceCount(userId: string): Promise<void>;
  decrementUserInvoiceCount(userId: string): Promise<void>;
  resetMonthlyInvoiceCounts(): Promise<void>;

  // Client operations
  getClients(userId: string): Promise<Client[]>;
  getClient(id: string, userId: string): Promise<Client | undefined>;
  createClient(userId: string, client: InsertClient): Promise<Client>;
  updateClient(id: string, userId: string, client: Partial<InsertClient>): Promise<Client | undefined>;
  deleteClient(id: string, userId: string): Promise<boolean>;

  // Invoice operations
  getInvoices(userId: string, limit?: number): Promise<InvoiceWithClient[]>;
  getInvoice(id: string, userId: string): Promise<InvoiceWithClient | undefined>;
  createInvoice(userId: string, invoice: InsertInvoice): Promise<Invoice>;
  updateInvoice(id: string, userId: string, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined>;
  deleteInvoice(id: string, userId: string): Promise<boolean>;
  getInvoicesThisMonth(userId: string): Promise<number>;

  // Plan operations
  getPlans(): Promise<Plan[]>;
  getPlan(id: string): Promise<Plan | undefined>;
  seedPlans(): Promise<void>;

  // Dashboard stats
  getDashboardStats(userId: string): Promise<{
    totalClients: number;
    invoicesThisMonth: number;
    totalRevenue: string;
    pendingAmount: string;
  }>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUserPlan(userId: string, planId: string): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ planId, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async incrementUserInvoiceCount(userId: string): Promise<void> {
    await db
      .update(users)
      .set({
        invoicesUsedThisMonth: sql`${users.invoicesUsedThisMonth} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  }

  async decrementUserInvoiceCount(userId: string): Promise<void> {
    await db
      .update(users)
      .set({
        invoicesUsedThisMonth: sql`GREATEST(0, ${users.invoicesUsedThisMonth} - 1)`,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  }

  async resetMonthlyInvoiceCounts(): Promise<void> {
    await db
      .update(users)
      .set({
        invoicesUsedThisMonth: 0,
        billingCycleStart: new Date(),
        updatedAt: new Date(),
      });
  }

  // Client operations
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

  // Invoice operations
  async getInvoices(userId: string, limit?: number): Promise<InvoiceWithClient[]> {
    const query = db
      .select({
        invoice: invoices,
        client: clients,
      })
      .from(invoices)
      .leftJoin(clients, eq(invoices.clientId, clients.id))
      .where(eq(invoices.userId, userId))
      .orderBy(desc(invoices.createdAt));

    const results = limit ? await query.limit(limit) : await query;

    return results.map((r) => ({
      ...r.invoice,
      client: r.client!,
    }));
  }

  async getInvoice(id: string, userId: string): Promise<InvoiceWithClient | undefined> {
    const [result] = await db
      .select({
        invoice: invoices,
        client: clients,
      })
      .from(invoices)
      .leftJoin(clients, eq(invoices.clientId, clients.id))
      .where(and(eq(invoices.id, id), eq(invoices.userId, userId)));

    if (!result) return undefined;

    return {
      ...result.invoice,
      client: result.client!,
    };
  }

  async createInvoice(userId: string, invoiceData: InsertInvoice): Promise<Invoice> {
    const [invoice] = await db
      .insert(invoices)
      .values({ ...invoiceData, userId })
      .returning();
    return invoice;
  }

  async updateInvoice(
    id: string,
    userId: string,
    invoiceData: Partial<InsertInvoice>
  ): Promise<Invoice | undefined> {
    const [invoice] = await db
      .update(invoices)
      .set({ ...invoiceData, updatedAt: new Date() })
      .where(and(eq(invoices.id, id), eq(invoices.userId, userId)))
      .returning();
    return invoice;
  }

  async deleteInvoice(id: string, userId: string): Promise<boolean> {
    const result = await db
      .delete(invoices)
      .where(and(eq(invoices.id, id), eq(invoices.userId, userId)))
      .returning();
    return result.length > 0;
  }

  async getInvoicesThisMonth(userId: string): Promise<number> {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(invoices)
      .where(
        and(
          eq(invoices.userId, userId),
          gte(invoices.createdAt, startOfMonth)
        )
      );

    return Number(result[0]?.count ?? 0);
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
        description: "Perfect for individual accountants just getting started",
        monthlyLimit: 50,
        price: "19.00",
        features: [
          "Up to 50 invoices per month",
          "Unlimited clients",
          "Basic dashboard",
          "Email support",
        ],
        isPopular: false,
      },
      {
        id: "professional",
        name: "Professional",
        description: "For growing practices that need more capacity",
        monthlyLimit: 200,
        price: "49.00",
        features: [
          "Up to 200 invoices per month",
          "Unlimited clients",
          "Advanced analytics",
          "Priority support",
          "Custom invoice templates",
        ],
        isPopular: true,
      },
      {
        id: "enterprise",
        name: "Enterprise",
        description: "For established firms with high volume needs",
        monthlyLimit: -1,
        price: "99.00",
        features: [
          "Unlimited invoices",
          "Unlimited clients",
          "Full analytics suite",
          "Dedicated support",
          "Custom integrations",
          "Team collaboration",
        ],
        isPopular: false,
      },
    ]);
  }

  // Dashboard stats
  async getDashboardStats(userId: string): Promise<{
    totalClients: number;
    invoicesThisMonth: number;
    totalRevenue: string;
    pendingAmount: string;
  }> {
    // Total clients
    const clientsResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(clients)
      .where(eq(clients.userId, userId));

    // Invoices this month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const invoicesResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(invoices)
      .where(
        and(
          eq(invoices.userId, userId),
          gte(invoices.createdAt, startOfMonth)
        )
      );

    // Total revenue (paid invoices)
    const revenueResult = await db
      .select({ total: sql<string>`COALESCE(SUM(amount), 0)` })
      .from(invoices)
      .where(and(eq(invoices.userId, userId), eq(invoices.status, "paid")));

    // Pending amount
    const pendingResult = await db
      .select({ total: sql<string>`COALESCE(SUM(amount), 0)` })
      .from(invoices)
      .where(and(eq(invoices.userId, userId), eq(invoices.status, "pending")));

    const totalRevenue = parseFloat(revenueResult[0]?.total || "0");
    const pendingAmount = parseFloat(pendingResult[0]?.total || "0");

    return {
      totalClients: Number(clientsResult[0]?.count ?? 0),
      invoicesThisMonth: Number(invoicesResult[0]?.count ?? 0),
      totalRevenue: `$${totalRevenue.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      pendingAmount: `$${pendingAmount.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
    };
  }
}

export const storage = new DatabaseStorage();
