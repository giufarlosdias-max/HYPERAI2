import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { 
  insertClientSchema, 
  insertInvoiceSchema,
  insertOfficeSchema,
  insertBuyerSchema,
  insertInvoiceItemSchema,
  insertReportSchema,
  insertOfficeSettingsSchema,
  insertSystemSettingsSchema,
} from "@shared/schema";
import { z } from "zod";

// Role-based middleware
const isSuperAdmin = async (req: any, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    
    const user = await storage.getUser(userId);
    if (!user || user.role !== "superadmin") {
      return res.status(403).json({ message: "Super Admin access required" });
    }
    
    req.userRole = "superadmin";
    next();
  } catch (error) {
    res.status(500).json({ message: "Authorization error" });
  }
};

const isOfficeUser = async (req: any, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    
    if (user.role === "superadmin") {
      req.userRole = "superadmin";
      // Super admin can access any office via query param
      req.officeId = req.query.officeId || req.params.officeId || null;
    } else if (user.role === "office" && user.officeId) {
      req.userRole = "office";
      req.officeId = user.officeId;
    } else {
      return res.status(403).json({ message: "Office access required" });
    }
    
    next();
  } catch (error) {
    res.status(500).json({ message: "Authorization error" });
  }
};

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Seed plans on startup
  await storage.seedPlans();

  // =====================================
  // AUTH ROUTES
  // =====================================
  
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      // If user has office, include office info
      if (user?.officeId) {
        const office = await storage.getOffice(user.officeId);
        return res.json({ ...user, office });
      }
      
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Make user a super admin (first user or by existing super admin)
  app.post("/api/auth/make-superadmin", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Check if there are any super admins already
      const allUsers = await storage.getAllUsers();
      const existingSuperAdmin = allUsers.find(u => u.role === "superadmin");
      
      if (existingSuperAdmin && existingSuperAdmin.id !== userId) {
        return res.status(403).json({ message: "Super Admin already exists" });
      }
      
      const updatedUser = await storage.updateUserRole(userId, "superadmin");
      res.json(updatedUser);
    } catch (error) {
      console.error("Error making super admin:", error);
      res.status(500).json({ message: "Failed to update user role" });
    }
  });

  // =====================================
  // DASHBOARD ROUTES
  // =====================================

  // Super Admin dashboard stats
  app.get("/api/dashboard/admin-stats", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const stats = await storage.getSuperAdminDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching admin dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // Office dashboard stats
  app.get("/api/dashboard/office-stats", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      const stats = await storage.getOfficeDashboardStats(req.officeId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching office dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // =====================================
  // PLANS ROUTES
  // =====================================

  app.get("/api/plans", async (req, res) => {
    try {
      const plans = await storage.getPlans();
      res.json(plans);
    } catch (error) {
      console.error("Error fetching plans:", error);
      res.status(500).json({ message: "Failed to fetch plans" });
    }
  });

  // =====================================
  // OFFICES ROUTES (Super Admin only)
  // =====================================

  app.get("/api/offices", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const offices = await storage.getOffices();
      res.json(offices);
    } catch (error) {
      console.error("Error fetching offices:", error);
      res.status(500).json({ message: "Failed to fetch offices" });
    }
  });

  app.get("/api/offices/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const office = await storage.getOffice(req.params.id);
      if (!office) {
        return res.status(404).json({ message: "Office not found" });
      }
      
      // Include settings
      const settings = await storage.getOfficeSettings(req.params.id);
      res.json({ ...office, settings });
    } catch (error) {
      console.error("Error fetching office:", error);
      res.status(500).json({ message: "Failed to fetch office" });
    }
  });

  app.post("/api/offices", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const validatedData = insertOfficeSchema.parse(req.body);
      const office = await storage.createOffice(validatedData);
      res.status(201).json(office);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating office:", error);
      res.status(500).json({ message: "Failed to create office" });
    }
  });

  app.patch("/api/offices/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const validatedData = insertOfficeSchema.partial().parse(req.body);
      const office = await storage.updateOffice(req.params.id, validatedData);
      if (!office) {
        return res.status(404).json({ message: "Office not found" });
      }
      res.json(office);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating office:", error);
      res.status(500).json({ message: "Failed to update office" });
    }
  });

  app.delete("/api/offices/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const deleted = await storage.deleteOffice(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Office not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting office:", error);
      res.status(500).json({ message: "Failed to delete office" });
    }
  });

  // Link user to office
  app.post("/api/offices/:id/link-user", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { userId } = req.body;
      if (!userId) {
        return res.status(400).json({ message: "User ID required" });
      }
      
      const user = await storage.updateUserRole(userId, "office", req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error linking user to office:", error);
      res.status(500).json({ message: "Failed to link user to office" });
    }
  });

  // =====================================
  // BUYERS ROUTES (Office-scoped)
  // =====================================

  app.get("/api/buyers", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      const buyers = await storage.getBuyers(req.officeId);
      res.json(buyers);
    } catch (error) {
      console.error("Error fetching buyers:", error);
      res.status(500).json({ message: "Failed to fetch buyers" });
    }
  });

  app.get("/api/buyers/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      const buyer = await storage.getBuyer(req.params.id, req.officeId);
      if (!buyer) {
        return res.status(404).json({ message: "Buyer not found" });
      }
      res.json(buyer);
    } catch (error) {
      console.error("Error fetching buyer:", error);
      res.status(500).json({ message: "Failed to fetch buyer" });
    }
  });

  app.post("/api/buyers", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      const validatedData = insertBuyerSchema.parse(req.body);
      const buyer = await storage.createBuyer(req.officeId, validatedData);
      res.status(201).json(buyer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating buyer:", error);
      res.status(500).json({ message: "Failed to create buyer" });
    }
  });

  app.patch("/api/buyers/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      const validatedData = insertBuyerSchema.partial().parse(req.body);
      const buyer = await storage.updateBuyer(req.params.id, req.officeId, validatedData);
      if (!buyer) {
        return res.status(404).json({ message: "Buyer not found" });
      }
      res.json(buyer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating buyer:", error);
      res.status(500).json({ message: "Failed to update buyer" });
    }
  });

  app.delete("/api/buyers/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      const deleted = await storage.deleteBuyer(req.params.id, req.officeId);
      if (!deleted) {
        return res.status(404).json({ message: "Buyer not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting buyer:", error);
      res.status(500).json({ message: "Failed to delete buyer" });
    }
  });

  // =====================================
  // INVOICES ROUTES (Office-scoped or All for Super Admin)
  // =====================================

  // Get all invoices (Super Admin) or office invoices
  app.get("/api/invoices", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      
      if (req.userRole === "superadmin" && !req.officeId) {
        // Super admin viewing all invoices
        const invoices = await storage.getAllInvoices(limit);
        return res.json(invoices);
      }
      
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      
      const invoices = await storage.getInvoicesByOffice(req.officeId, limit);
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching invoices:", error);
      res.status(500).json({ message: "Failed to fetch invoices" });
    }
  });

  app.get("/api/invoices/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      const invoice = await storage.getInvoice(req.params.id, req.officeId);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }
      
      // Get invoice items
      const items = await storage.getInvoiceItems(req.params.id);
      res.json({ ...invoice, items });
    } catch (error) {
      console.error("Error fetching invoice:", error);
      res.status(500).json({ message: "Failed to fetch invoice" });
    }
  });

  app.post("/api/invoices", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }

      // Check plan limits
      const office = await storage.getOffice(req.officeId);
      if (!office) {
        return res.status(404).json({ message: "Office not found" });
      }

      const plan = await storage.getPlan(office.planId || "starter");
      if (plan && plan.monthlyLimit !== -1) {
        const invoicesThisMonth = office.invoicesUsedThisMonth || 0;
        if (invoicesThisMonth >= plan.monthlyLimit) {
          return res.status(403).json({
            message: "Monthly invoice limit reached. Please upgrade your plan.",
          });
        }
      }

      // Transform date strings to Date objects
      const { items, ...invoiceData } = req.body;
      const requestData = {
        ...invoiceData,
        buyerId: req.body.buyerId,
        issueDate: req.body.issueDate ? new Date(req.body.issueDate) : new Date(),
        dueDate: req.body.dueDate ? new Date(req.body.dueDate) : undefined,
      };

      const validatedData = insertInvoiceSchema.parse(requestData);
      const invoice = await storage.createInvoice(req.officeId, validatedData);

      // Create invoice items if provided
      if (items && Array.isArray(items)) {
        for (const item of items) {
          const itemData = {
            invoiceId: invoice.id,
            description: item.description,
            quantity: item.quantity.toString(),
            unitPrice: item.unitPrice.toString(),
            total: (parseFloat(item.quantity) * parseFloat(item.unitPrice)).toString(),
          };
          await storage.createInvoiceItem(itemData);
        }
      }

      // Increment invoice count
      await storage.incrementOfficeInvoiceCount(req.officeId);

      res.status(201).json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating invoice:", error);
      res.status(500).json({ message: "Failed to create invoice" });
    }
  });

  app.patch("/api/invoices/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }

      // Get current invoice to check status change
      const currentInvoice = await storage.getInvoice(req.params.id, req.officeId);
      
      // Transform date strings to Date objects
      const { items, ...invoiceData } = req.body;
      const requestData: any = { ...invoiceData };
      
      if (req.body.issueDate) {
        requestData.issueDate = new Date(req.body.issueDate);
      }
      if (req.body.dueDate) {
        requestData.dueDate = new Date(req.body.dueDate);
      }
      if (req.body.status === "paid" && currentInvoice?.status !== "paid") {
        requestData.paidAt = new Date();
      }

      const validatedData = insertInvoiceSchema.partial().parse(requestData);
      const invoice = await storage.updateInvoice(req.params.id, req.officeId, validatedData);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      // Update invoice items if provided
      if (items && Array.isArray(items)) {
        // Delete existing items
        await storage.deleteInvoiceItems(req.params.id);
        
        // Create new items
        for (const item of items) {
          const itemData = {
            invoiceId: invoice.id,
            description: item.description,
            quantity: item.quantity.toString(),
            unitPrice: item.unitPrice.toString(),
            total: (parseFloat(item.quantity) * parseFloat(item.unitPrice)).toString(),
          };
          await storage.createInvoiceItem(itemData);
        }
      }

      res.json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating invoice:", error);
      res.status(500).json({ message: "Failed to update invoice" });
    }
  });

  app.delete("/api/invoices/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      
      const deleted = await storage.deleteInvoice(req.params.id, req.officeId);
      if (!deleted) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      // Decrement invoice count
      await storage.decrementOfficeInvoiceCount(req.officeId);

      res.status(204).send();
    } catch (error) {
      console.error("Error deleting invoice:", error);
      res.status(500).json({ message: "Failed to delete invoice" });
    }
  });

  // Send invoice (stub for email/PDF)
  app.post("/api/invoices/:id/send", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      
      const invoice = await storage.getInvoice(req.params.id, req.officeId);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }

      // Update status to pending and set sentAt
      await storage.updateInvoice(req.params.id, req.officeId, {
        status: "pending",
        sentAt: new Date(),
      });

      // TODO: Generate PDF and send email
      // For now, just return success
      res.json({ 
        message: "Invoice sent successfully",
        sentAt: new Date(),
      });
    } catch (error) {
      console.error("Error sending invoice:", error);
      res.status(500).json({ message: "Failed to send invoice" });
    }
  });

  // =====================================
  // REPORTS ROUTES
  // =====================================

  app.get("/api/reports", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (req.userRole === "superadmin" && !req.officeId) {
        const reports = await storage.getAllReports();
        return res.json(reports);
      }
      
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      
      const reports = await storage.getReports(req.officeId, "office");
      res.json(reports);
    } catch (error) {
      console.error("Error fetching reports:", error);
      res.status(500).json({ message: "Failed to fetch reports" });
    }
  });

  app.post("/api/reports", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      const ownerId = req.userRole === "superadmin" ? "superadmin" : req.officeId;
      const ownerType = req.userRole === "superadmin" ? "superadmin" : "office";
      
      if (!ownerId) {
        return res.status(400).json({ message: "Owner ID required" });
      }
      
      const reportData = {
        ...req.body,
        ownerId,
        ownerType,
      };
      
      const validatedData = insertReportSchema.parse(reportData);
      const report = await storage.createReport(validatedData);
      res.status(201).json(report);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating report:", error);
      res.status(500).json({ message: "Failed to create report" });
    }
  });

  app.delete("/api/reports/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const deleted = await storage.deleteReport(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Report not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting report:", error);
      res.status(500).json({ message: "Failed to delete report" });
    }
  });

  // =====================================
  // SETTINGS ROUTES
  // =====================================

  // Office settings
  app.get("/api/settings/office", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      
      const settings = await storage.getOfficeSettings(req.officeId);
      const office = await storage.getOffice(req.officeId);
      
      res.json({ settings, office });
    } catch (error) {
      console.error("Error fetching office settings:", error);
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.patch("/api/settings/office", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "Office ID required" });
      }
      
      const { officeData, settingsData } = req.body;
      
      // Update office info
      if (officeData) {
        const validatedOffice = insertOfficeSchema.partial().parse(officeData);
        await storage.updateOffice(req.officeId, validatedOffice);
      }
      
      // Update settings
      if (settingsData) {
        await storage.upsertOfficeSettings(req.officeId, settingsData);
      }
      
      const settings = await storage.getOfficeSettings(req.officeId);
      const office = await storage.getOffice(req.officeId);
      
      res.json({ settings, office });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating office settings:", error);
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  // System settings (Super Admin only)
  app.get("/api/settings/system", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const settings = await storage.getSystemSettings();
      res.json(settings);
    } catch (error) {
      console.error("Error fetching system settings:", error);
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.patch("/api/settings/system", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const validatedData = insertSystemSettingsSchema.partial().parse(req.body);
      const settings = await storage.updateSystemSettings(validatedData);
      res.json(settings);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating system settings:", error);
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  // =====================================
  // LEGACY ROUTES (Backward Compatibility)
  // =====================================

  // Legacy clients routes (for existing users without office)
  app.get("/api/clients", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const clients = await storage.getClients(userId);
      res.json(limit ? clients.slice(0, limit) : clients);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ message: "Failed to fetch clients" });
    }
  });

  app.get("/api/clients/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const client = await storage.getClient(req.params.id, userId);
      if (!client) {
        return res.status(404).json({ message: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      console.error("Error fetching client:", error);
      res.status(500).json({ message: "Failed to fetch client" });
    }
  });

  app.post("/api/clients", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertClientSchema.parse(req.body);
      const client = await storage.createClient(userId, validatedData);
      res.status(201).json(client);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating client:", error);
      res.status(500).json({ message: "Failed to create client" });
    }
  });

  app.patch("/api/clients/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertClientSchema.partial().parse(req.body);
      const client = await storage.updateClient(req.params.id, userId, validatedData);
      if (!client) {
        return res.status(404).json({ message: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating client:", error);
      res.status(500).json({ message: "Failed to update client" });
    }
  });

  app.delete("/api/clients/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const deleted = await storage.deleteClient(req.params.id, userId);
      if (!deleted) {
        return res.status(404).json({ message: "Client not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting client:", error);
      res.status(500).json({ message: "Failed to delete client" });
    }
  });

  return httpServer;
}
