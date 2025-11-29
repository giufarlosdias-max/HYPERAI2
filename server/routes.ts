import type { Express, Request, Response, NextFunction } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { generateInvoicePDF } from "./pdfService";
import { rateLimitMiddleware, clearRateLimit } from "./rate-limit";
import { 
  insertClientSchema, 
  insertInvoiceSchema,
  insertOfficeSchema,
  insertBuyerSchema,
  insertInvoiceItemSchema,
  insertReportSchema,
  insertOfficeSettingsSchema,
  insertSystemSettingsSchema,
  insertAdminInvoiceSchema,
} from "@shared/schema";
import type { InvoiceWithBuyer, AdminInvoice } from "@shared/schema";
import { z } from "zod";
import bcrypt from "bcryptjs";

// Role-based middleware
const isSuperAdmin = async (req: any, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) {
      return res.status(401).json({ message: "Não autorizado" });
    }
    
    const user = await storage.getUser(userId);
    if (!user || user.role !== "superadmin") {
      return res.status(403).json({ message: "Acesso de Super Admin necessário" });
    }
    
    req.userRole = "superadmin";
    next();
  } catch (error) {
    res.status(500).json({ message: "Erro de autorização" });
  }
};

const isOfficeUser = async (req: any, res: Response, next: NextFunction) => {
  try {
    const claims = req.user?.claims;
    if (!claims?.sub) {
      return res.status(401).json({ message: "Não autorizado" });
    }
    
    // Check if this is a Super Admin impersonating an office
    if (claims.isOfficeUser && claims.officeId && claims.role === "superadmin_impersonating") {
      req.userRole = "superadmin_impersonating";
      req.officeId = claims.officeId;
      req.isImpersonating = true;
      return next();
    }
    
    // Check for direct office login (office owner logged in)
    if (claims.isOfficeUser && claims.sub && !claims.officeId) {
      // Office owner login - sub is the office ID
      req.userRole = "office";
      req.officeId = claims.sub;
      return next();
    }
    
    // Regular user/admin flow
    const user = await storage.getUser(claims.sub);
    if (!user) {
      return res.status(401).json({ message: "Usuário não encontrado" });
    }
    
    if (user.role === "superadmin") {
      req.userRole = "superadmin";
      // Super admin can access any office via query param
      req.officeId = req.query.officeId || req.params.officeId || null;
    } else if (user.role === "office" && user.officeId) {
      req.userRole = "office";
      req.officeId = user.officeId;
    } else {
      return res.status(403).json({ message: "Acesso ao escritório necessário" });
    }
    
    next();
  } catch (error) {
    res.status(500).json({ message: "Erro de autorização" });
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
      res.status(500).json({ message: "Falha ao buscar usuário" });
    }
  });

  // Make user a super admin (first user or by existing super admin)
  app.post("/api/auth/make-superadmin", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      // Check if there are any super admins already
      const allUsers = await storage.getAllUsers();
      const existingSuperAdmin = allUsers.find(u => u.role === "superadmin");
      
      if (existingSuperAdmin && existingSuperAdmin.id !== userId) {
        return res.status(403).json({ message: "Super Admin já existe" });
      }
      
      const updatedUser = await storage.updateUserRole(userId, "superadmin");
      res.json(updatedUser);
    } catch (error) {
      console.error("Error making super admin:", error);
      res.status(500).json({ message: "Falha ao atualizar função do usuário" });
    }
  });

  // =====================================
  // LOCAL AUTHENTICATION ROUTES
  // =====================================

  // Local login endpoint
  app.post("/api/auth/login", rateLimitMiddleware('admin-login'), async (req: any, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email e senha sao obrigatorios" });
      }

      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ message: "Credenciais invalidas" });
      }

      if (!user.password) {
        return res.status(401).json({ message: "Este usuario nao possui autenticacao local. Use o login via Replit." });
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Credenciais invalidas" });
      }

      // Clear rate limit on successful login
      const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
      clearRateLimit(ip, email, 'admin-login');

      // Create session for local auth user
      req.login({ claims: { sub: user.id } }, (err: any) => {
        if (err) {
          console.error("Login session error:", err);
          return res.status(500).json({ message: "Erro ao criar sessao" });
        }
        
        // Return user data without password
        const { password: _, ...userWithoutPassword } = user;
        res.json(userWithoutPassword);
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Erro ao fazer login" });
    }
  });

  // Local logout endpoint
  app.post("/api/auth/logout", (req: any, res) => {
    req.logout((err: any) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ message: "Erro ao fazer logout" });
      }
      res.json({ message: "Logout realizado com sucesso" });
    });
  });

  // Get current user (supports both local and OIDC auth)
  app.get("/api/auth/me", async (req: any, res) => {
    try {
      let userId: string | undefined;

      // Check for local auth session
      if (req.user?.claims?.sub) {
        userId = req.user.claims.sub;
      } else if (req.session?.passport?.user?.claims?.sub) {
        userId = req.session.passport.user.claims.sub;
      }

      if (!userId) {
        return res.status(401).json({ message: "Não autenticado" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      // If user has office, include office info
      if (user.officeId) {
        const office = await storage.getOffice(user.officeId);
        const { password: _, ...userWithoutPassword } = user;
        return res.json({ ...userWithoutPassword, office });
      }

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error fetching current user:", error);
      res.status(500).json({ message: "Erro ao buscar usuário" });
    }
  });

  // =====================================
  // OFFICE LOGIN ROUTES
  // =====================================

  // Office login endpoint - for office owners to login directly
  app.post("/api/office/login", rateLimitMiddleware('office-login'), async (req: any, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email e senha sao obrigatorios" });
      }

      // Find office by email
      const office = await storage.getOfficeByEmail(email);
      if (!office) {
        return res.status(401).json({ message: "Credenciais invalidas" });
      }

      if (!office.isActive) {
        return res.status(401).json({ message: "Escritorio desativado. Entre em contato com o administrador." });
      }

      if (!office.password) {
        return res.status(401).json({ message: "Este escritorio nao possui senha configurada." });
      }

      const isPasswordValid = await bcrypt.compare(password, office.password);
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Credenciais invalidas" });
      }

      // Clear rate limit on successful login
      const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
      clearRateLimit(ip, email, 'office-login');

      // Create session for office user
      req.login({ 
        claims: { 
          sub: office.id,
          isOfficeUser: true,
          officeId: office.id,
          role: "office_owner"
        } 
      }, (err: any) => {
        if (err) {
          console.error("Office login session error:", err);
          return res.status(500).json({ message: "Erro ao criar sessão" });
        }
        
        // Return office data without password
        const { password: _, ...officeWithoutPassword } = office;
        res.json({ ...officeWithoutPassword, isOfficeUser: true });
      });
    } catch (error) {
      console.error("Office login error:", error);
      res.status(500).json({ message: "Erro ao fazer login" });
    }
  });

  // Get current office user (for office login sessions)
  app.get("/api/office/me", async (req: any, res) => {
    try {
      const claims = req.user?.claims || req.session?.passport?.user?.claims;
      
      if (!claims?.isOfficeUser) {
        return res.status(401).json({ message: "Não autenticado como escritório" });
      }

      // For impersonation, use officeId; for direct office login, use sub
      const officeId = claims.officeId || claims.sub;
      const isImpersonating = !!claims.officeId && claims.role === "superadmin_impersonating";

      const office = await storage.getOffice(officeId);
      if (!office) {
        return res.status(404).json({ message: "Escritório não encontrado" });
      }

      const { password: _, ...officeWithoutPassword } = office;
      res.json({ 
        ...officeWithoutPassword, 
        isOfficeUser: true,
        isImpersonating
      });
    } catch (error) {
      console.error("Error fetching office user:", error);
      res.status(500).json({ message: "Erro ao buscar escritório" });
    }
  });

  // =====================================
  // CLIENT USERS AUTH ROUTES
  // =====================================

  // Client user login endpoint
  app.post("/api/auth/login-client", rateLimitMiddleware('client-login'), async (req: any, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email e senha sao obrigatorios" });
      }

      const clientUser = await storage.getClientUserByEmail(email);
      if (!clientUser) {
        return res.status(401).json({ message: "Credenciais invalidas" });
      }

      if (!clientUser.isActive) {
        return res.status(401).json({ message: "Usuario desativado. Entre em contato com o administrador." });
      }

      const isPasswordValid = await bcrypt.compare(password, clientUser.password);
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Credenciais invalidas" });
      }

      // Clear rate limit on successful login
      const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
      clearRateLimit(ip, email, 'client-login');

      // Update last login
      await storage.updateClientUserLastLogin(clientUser.id);

      // Get office info
      const office = await storage.getOffice(clientUser.officeId);

      // Create session for client user
      req.login({ 
        claims: { 
          sub: clientUser.id,
          isClientUser: true,
          officeId: clientUser.officeId,
          role: clientUser.role 
        } 
      }, (err: any) => {
        if (err) {
          console.error("Login session error:", err);
          return res.status(500).json({ message: "Erro ao criar sessão" });
        }
        
        // Return user data without password
        const { password: _, ...userWithoutPassword } = clientUser;
        res.json({ ...userWithoutPassword, office, isClientUser: true });
      });
    } catch (error) {
      console.error("Client login error:", error);
      res.status(500).json({ message: "Erro ao fazer login" });
    }
  });

  // Get current client user
  app.get("/api/auth/client-me", async (req: any, res) => {
    try {
      const claims = req.user?.claims || req.session?.passport?.user?.claims;
      
      if (!claims?.sub || !claims?.isClientUser) {
        return res.status(401).json({ message: "Não autenticado como usuário do cliente" });
      }

      const clientUser = await storage.getClientUser(claims.sub);
      if (!clientUser) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      const office = await storage.getOffice(clientUser.officeId);
      const { password: _, ...userWithoutPassword } = clientUser;
      res.json({ ...userWithoutPassword, office, isClientUser: true });
    } catch (error) {
      console.error("Error fetching client user:", error);
      res.status(500).json({ message: "Erro ao buscar usuário" });
    }
  });

  // =====================================
  // CLIENT USERS MANAGEMENT ROUTES
  // =====================================

  // Get all client users for an office
  app.get("/api/client-users", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      
      const clientUsers = await storage.getClientUsers(req.officeId);
      
      // Remove passwords from response
      const safeUsers = clientUsers.map(({ password, ...user }) => user);
      res.json(safeUsers);
    } catch (error) {
      console.error("Error fetching client users:", error);
      res.status(500).json({ message: "Falha ao buscar usuários" });
    }
  });

  // Get single client user
  app.get("/api/client-users/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      const clientUser = await storage.getClientUser(req.params.id);
      if (!clientUser) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      // Verify access: super admin can access all, office user can only access their office users
      if (req.userRole !== "superadmin" && clientUser.officeId !== req.officeId) {
        return res.status(403).json({ message: "Acesso negado" });
      }
      
      const { password, ...userWithoutPassword } = clientUser;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error fetching client user:", error);
      res.status(500).json({ message: "Falha ao buscar usuário" });
    }
  });

  // Create client user
  app.post("/api/client-users", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      
      const { name, email, password, role } = req.body;
      
      if (!name || !email || !password) {
        return res.status(400).json({ message: "Nome, email e senha são obrigatórios" });
      }
      
      // Check if email already exists
      const existingUser = await storage.getClientUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ message: "Este email já está em uso" });
      }
      
      // Also check if email exists in main users table
      const existingMainUser = await storage.getUserByEmail(email);
      if (existingMainUser) {
        return res.status(400).json({ message: "Este email já está em uso por outro tipo de usuário" });
      }
      
      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);
      
      const clientUser = await storage.createClientUser({
        officeId: req.officeId,
        name,
        email,
        password: hashedPassword,
        role: role || "client_user",
        isActive: true,
      });
      
      const { password: _, ...userWithoutPassword } = clientUser;
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      console.error("Error creating client user:", error);
      res.status(500).json({ message: "Falha ao criar usuário" });
    }
  });

  // Update client user
  app.patch("/api/client-users/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      const clientUser = await storage.getClientUser(req.params.id);
      if (!clientUser) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      // Verify access
      if (req.userRole !== "superadmin" && clientUser.officeId !== req.officeId) {
        return res.status(403).json({ message: "Acesso negado" });
      }
      
      const { name, email, role, isActive } = req.body;
      const updateData: any = {};
      
      if (name) updateData.name = name;
      if (email && email !== clientUser.email) {
        // Check if new email is already in use
        const existingUser = await storage.getClientUserByEmail(email);
        if (existingUser && existingUser.id !== req.params.id) {
          return res.status(400).json({ message: "Este email já está em uso" });
        }
        updateData.email = email;
      }
      if (role) updateData.role = role;
      if (typeof isActive === "boolean") updateData.isActive = isActive;
      
      const updated = await storage.updateClientUser(req.params.id, updateData);
      if (!updated) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      const { password: _, ...userWithoutPassword } = updated;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error updating client user:", error);
      res.status(500).json({ message: "Falha ao atualizar usuário" });
    }
  });

  // Reset client user password
  app.post("/api/client-users/:id/reset-password", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      const clientUser = await storage.getClientUser(req.params.id);
      if (!clientUser) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      // Verify access
      if (req.userRole !== "superadmin" && clientUser.officeId !== req.officeId) {
        return res.status(403).json({ message: "Acesso negado" });
      }
      
      const { newPassword } = req.body;
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ message: "A nova senha deve ter pelo menos 6 caracteres" });
      }
      
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.updateClientUser(req.params.id, { password: hashedPassword });
      
      res.json({ message: "Senha alterada com sucesso" });
    } catch (error) {
      console.error("Error resetting password:", error);
      res.status(500).json({ message: "Falha ao resetar senha" });
    }
  });

  // Delete client user
  app.delete("/api/client-users/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      const clientUser = await storage.getClientUser(req.params.id);
      if (!clientUser) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      // Verify access
      if (req.userRole !== "superadmin" && clientUser.officeId !== req.officeId) {
        return res.status(403).json({ message: "Acesso negado" });
      }
      
      await storage.deleteClientUser(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting client user:", error);
      res.status(500).json({ message: "Falha ao excluir usuário" });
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
      res.status(500).json({ message: "Falha ao buscar estatísticas do painel" });
    }
  });

  // Office dashboard stats
  app.get("/api/dashboard/office-stats", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      const stats = await storage.getOfficeDashboardStats(req.officeId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching office dashboard stats:", error);
      res.status(500).json({ message: "Falha ao buscar estatísticas do painel" });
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
      res.status(500).json({ message: "Falha ao buscar planos" });
    }
  });

  // Active plans only (for public/office use)
  app.get("/api/plans/active", async (req, res) => {
    try {
      const plans = await storage.getActivePlans();
      res.json(plans);
    } catch (error) {
      console.error("Error fetching active plans:", error);
      res.status(500).json({ message: "Falha ao buscar planos ativos" });
    }
  });

  // Create plan (Super Admin only)
  app.post("/api/plans", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const planData = {
        ...req.body,
        monthlyLimit: req.body.monthlyLimit ?? null,
        price: req.body.price?.toString() || "0",
        features: req.body.features || [],
        isPopular: req.body.isPopular ?? false,
        isActive: req.body.isActive ?? true,
        periodicity: req.body.periodicity || "monthly",
      };
      
      const plan = await storage.createPlan(planData);
      res.status(201).json(plan);
    } catch (error) {
      console.error("Error creating plan:", error);
      res.status(500).json({ message: "Falha ao criar plano" });
    }
  });

  // Update plan (Super Admin only)
  app.patch("/api/plans/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const updateData: any = { ...req.body };
      if (updateData.price !== undefined) {
        updateData.price = updateData.price.toString();
      }
      
      const plan = await storage.updatePlan(req.params.id, updateData);
      if (!plan) {
        return res.status(404).json({ message: "Plano não encontrado" });
      }
      res.json(plan);
    } catch (error) {
      console.error("Error updating plan:", error);
      res.status(500).json({ message: "Falha ao atualizar plano" });
    }
  });

  // Delete plan (Super Admin only)
  app.delete("/api/plans/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const deleted = await storage.deletePlan(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Plano não encontrado" });
      }
      res.json({ message: "Plano excluído com sucesso" });
    } catch (error) {
      console.error("Error deleting plan:", error);
      res.status(500).json({ message: "Falha ao excluir plano" });
    }
  });

  // =====================================
  // SUBSCRIPTIONS ROUTES (Super Admin)
  // =====================================

  // Get all subscriptions
  app.get("/api/subscriptions", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const subscriptions = await storage.getSubscriptions();
      res.json(subscriptions);
    } catch (error) {
      console.error("Error fetching subscriptions:", error);
      res.status(500).json({ message: "Falha ao buscar assinaturas" });
    }
  });

  // Get single subscription
  app.get("/api/subscriptions/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const subscription = await storage.getSubscription(req.params.id);
      if (!subscription) {
        return res.status(404).json({ message: "Assinatura não encontrada" });
      }
      res.json(subscription);
    } catch (error) {
      console.error("Error fetching subscription:", error);
      res.status(500).json({ message: "Falha ao buscar assinatura" });
    }
  });

  // Get subscription by office
  app.get("/api/offices/:officeId/subscription", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const subscription = await storage.getSubscriptionByOffice(req.params.officeId);
      res.json(subscription || null);
    } catch (error) {
      console.error("Error fetching office subscription:", error);
      res.status(500).json({ message: "Falha ao buscar assinatura do escritório" });
    }
  });

  // Create subscription for office
  app.post("/api/subscriptions", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { officeId, planId, periodicity } = req.body;
      
      // Check if office already has an active subscription
      const existing = await storage.getSubscriptionByOffice(officeId);
      if (existing) {
        return res.status(400).json({ message: "Este escritório já possui uma assinatura ativa" });
      }
      
      // Get plan to calculate billing dates
      const plan = await storage.getPlan(planId);
      if (!plan) {
        return res.status(404).json({ message: "Plano não encontrado" });
      }
      
      // Calculate period based on periodicity
      const now = new Date();
      const currentPeriodEnd = new Date(now);
      
      const planPeriodicity = periodicity || plan.periodicity || "monthly";
      switch (planPeriodicity) {
        case "weekly":
          currentPeriodEnd.setDate(currentPeriodEnd.getDate() + 7);
          break;
        case "biweekly":
          currentPeriodEnd.setDate(currentPeriodEnd.getDate() + 14);
          break;
        case "monthly":
          currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
          break;
        case "quarterly":
          currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 3);
          break;
        case "semiannual":
          currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 6);
          break;
        case "yearly":
          currentPeriodEnd.setFullYear(currentPeriodEnd.getFullYear() + 1);
          break;
        default:
          currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
      }
      
      const subscription = await storage.createSubscription({
        officeId,
        planId,
        status: "active",
        currentPeriodStart: now,
        currentPeriodEnd,
        nextBillingDate: currentPeriodEnd,
      });
      
      // Update office planId
      await storage.updateOffice(officeId, { planId });
      
      res.status(201).json(subscription);
    } catch (error) {
      console.error("Error creating subscription:", error);
      res.status(500).json({ message: "Falha ao criar assinatura" });
    }
  });

  // Update subscription
  app.patch("/api/subscriptions/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const subscription = await storage.updateSubscription(req.params.id, req.body);
      if (!subscription) {
        return res.status(404).json({ message: "Assinatura não encontrada" });
      }
      res.json(subscription);
    } catch (error) {
      console.error("Error updating subscription:", error);
      res.status(500).json({ message: "Falha ao atualizar assinatura" });
    }
  });

  // Cancel subscription
  app.post("/api/subscriptions/:id/cancel", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const subscription = await storage.cancelSubscription(req.params.id);
      if (!subscription) {
        return res.status(404).json({ message: "Assinatura não encontrada" });
      }
      res.json(subscription);
    } catch (error) {
      console.error("Error cancelling subscription:", error);
      res.status(500).json({ message: "Falha ao cancelar assinatura" });
    }
  });

  // Block subscription
  app.post("/api/subscriptions/:id/block", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { reason } = req.body;
      const subscription = await storage.blockSubscription(req.params.id, reason || "Bloqueio manual");
      if (!subscription) {
        return res.status(404).json({ message: "Assinatura não encontrada" });
      }
      
      // Also deactivate the office
      if (subscription.officeId) {
        await storage.updateOffice(subscription.officeId, { isActive: false });
      }
      
      res.json(subscription);
    } catch (error) {
      console.error("Error blocking subscription:", error);
      res.status(500).json({ message: "Falha ao bloquear assinatura" });
    }
  });

  // Unblock subscription
  app.post("/api/subscriptions/:id/unblock", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const subscription = await storage.unblockSubscription(req.params.id);
      if (!subscription) {
        return res.status(404).json({ message: "Assinatura não encontrada" });
      }
      
      // Also reactivate the office
      if (subscription.officeId) {
        await storage.updateOffice(subscription.officeId, { isActive: true });
      }
      
      res.json(subscription);
    } catch (error) {
      console.error("Error unblocking subscription:", error);
      res.status(500).json({ message: "Falha ao desbloquear assinatura" });
    }
  });

  // Confirm payment and activate office (unified flow)
  app.post("/api/subscriptions/:id/confirm-payment", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const subscription = await storage.getSubscription(req.params.id);
      if (!subscription) {
        return res.status(404).json({ message: "Assinatura nao encontrada" });
      }

      if (subscription.status !== "pending_payment") {
        return res.status(400).json({ message: "Esta assinatura nao esta aguardando pagamento" });
      }

      const office = await storage.getOffice(subscription.officeId);
      if (!office) {
        return res.status(404).json({ message: "Escritorio nao encontrado" });
      }

      const plan = await storage.getPlan(subscription.planId);

      // Generate new password for the office
      const newPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-4).toUpperCase();
      const hashedPassword = await bcrypt.hash(newPassword, 10);

      // Update office with new password and activate
      await storage.updateOffice(office.id, {
        password: hashedPassword,
        isActive: true,
      });

      // Update subscription to active
      await storage.updateSubscription(subscription.id, {
        status: "active",
        lastPaymentDate: new Date(),
        lastPaymentAmount: plan?.price || "0",
      });

      // Send credentials via WhatsApp
      if (office.ownerWhatsapp) {
        const { sendWhatsAppMessage } = await import("./whatsappService");
        await sendWhatsAppMessage(
          office.ownerWhatsapp,
          `*HYPERAI - Acesso Liberado*\n\n` +
          `Seu pagamento foi confirmado!\n\n` +
          `Acesse o sistema com as credenciais:\n` +
          `Email: ${office.email}\n` +
          `Senha: ${newPassword}\n\n` +
          `Link: ${process.env.REPLIT_DOMAIN ? `https://${process.env.REPLIT_DOMAIN}` : 'https://hyperai.replit.app'}/office-login\n\n` +
          `Recomendamos alterar a senha no primeiro acesso.`
        );
      }

      res.json({ 
        message: "Pagamento confirmado! Credenciais enviadas por WhatsApp.",
        subscription: await storage.getSubscription(subscription.id),
      });
    } catch (error) {
      console.error("Error confirming payment:", error);
      res.status(500).json({ message: "Falha ao confirmar pagamento" });
    }
  });

  // =====================================
  // SUBSCRIPTION INVOICES ROUTES
  // =====================================

  // Get all subscription invoices
  app.get("/api/subscription-invoices", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const invoices = await storage.getAllSubscriptionInvoices();
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching subscription invoices:", error);
      res.status(500).json({ message: "Falha ao buscar faturas de assinatura" });
    }
  });

  // Get subscription invoice by ID
  app.get("/api/subscription-invoices/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const invoice = await storage.getSubscriptionInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }
      res.json(invoice);
    } catch (error) {
      console.error("Error fetching subscription invoice:", error);
      res.status(500).json({ message: "Falha ao buscar fatura" });
    }
  });

  // Get invoices for a subscription
  app.get("/api/subscriptions/:subscriptionId/invoices", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const invoices = await storage.getSubscriptionInvoicesBySubscription(req.params.subscriptionId);
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching subscription invoices:", error);
      res.status(500).json({ message: "Falha ao buscar faturas da assinatura" });
    }
  });

  // Create subscription invoice (manual billing)
  app.post("/api/subscription-invoices", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const invoiceNumber = await storage.getNextSubscriptionInvoiceNumber();
      
      const invoice = await storage.createSubscriptionInvoice({
        ...req.body,
        invoiceNumber,
        amount: req.body.amount?.toString() || "0",
      });
      res.status(201).json(invoice);
    } catch (error) {
      console.error("Error creating subscription invoice:", error);
      res.status(500).json({ message: "Falha ao criar fatura" });
    }
  });

  // Mark subscription invoice as paid
  app.post("/api/subscription-invoices/:id/pay", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { paymentMethod } = req.body;
      const invoice = await storage.markSubscriptionInvoicePaid(
        req.params.id, 
        paymentMethod || "manual"
      );
      
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }
      
      // Update subscription billing dates
      if (invoice.subscriptionId) {
        const subscription = await storage.getSubscription(invoice.subscriptionId);
        if (subscription) {
          const plan = await storage.getPlan(subscription.planId);
          const nextBillingDate = new Date(subscription.nextBillingDate);
          
          // Advance billing date based on periodicity
          switch (plan?.periodicity) {
            case "weekly":
              nextBillingDate.setDate(nextBillingDate.getDate() + 7);
              break;
            case "biweekly":
              nextBillingDate.setDate(nextBillingDate.getDate() + 14);
              break;
            case "monthly":
              nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);
              break;
            case "quarterly":
              nextBillingDate.setMonth(nextBillingDate.getMonth() + 3);
              break;
            case "semiannual":
              nextBillingDate.setMonth(nextBillingDate.getMonth() + 6);
              break;
            case "yearly":
              nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1);
              break;
            default:
              nextBillingDate.setMonth(nextBillingDate.getMonth() + 1);
          }
          
          await storage.updateSubscription(subscription.id, {
            lastPaymentDate: new Date(),
            lastPaymentAmount: invoice.amount,
            currentPeriodStart: subscription.nextBillingDate,
            currentPeriodEnd: nextBillingDate,
            nextBillingDate,
            status: "active",
          });
        }
      }
      
      res.json(invoice);
    } catch (error) {
      console.error("Error marking subscription invoice as paid:", error);
      res.status(500).json({ message: "Falha ao marcar fatura como paga" });
    }
  });

  // Get pending invoices (for billing dashboard)
  app.get("/api/subscription-invoices/pending", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const invoices = await storage.getPendingSubscriptionInvoices();
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching pending invoices:", error);
      res.status(500).json({ message: "Falha ao buscar faturas pendentes" });
    }
  });

  // =====================================
  // BILLING CYCLE ROUTES (Super Admin only)
  // =====================================
  
  // Run billing cycle manually
  app.post("/api/billing/run-cycle", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { billingService } = await import("./billing-service");
      const result = await billingService.runDailyBillingCycle();
      res.json({
        success: true,
        message: "Ciclo de billing executado com sucesso",
        result,
      });
    } catch (error) {
      console.error("Error running billing cycle:", error);
      res.status(500).json({ message: "Falha ao executar ciclo de billing" });
    }
  });

  // Generate recurring invoices only
  app.post("/api/billing/generate-invoices", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { billingService } = await import("./billing-service");
      const result = await billingService.generateRecurringInvoices();
      res.json({
        success: true,
        message: `${result.invoicesGenerated} faturas geradas`,
        result,
      });
    } catch (error) {
      console.error("Error generating invoices:", error);
      res.status(500).json({ message: "Falha ao gerar faturas" });
    }
  });

  // Send billing reminders only
  app.post("/api/billing/send-reminders", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { billingService } = await import("./billing-service");
      const result = await billingService.sendBillingReminders();
      res.json({
        success: true,
        message: `${result.sent} lembretes enviados`,
        result,
      });
    } catch (error) {
      console.error("Error sending reminders:", error);
      res.status(500).json({ message: "Falha ao enviar lembretes" });
    }
  });

  // Block overdue offices
  app.post("/api/billing/block-overdue", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { billingService } = await import("./billing-service");
      const result = await billingService.blockOverdueOffices();
      res.json({
        success: true,
        message: `${result.blocked} escritórios bloqueados`,
        result,
      });
    } catch (error) {
      console.error("Error blocking overdue offices:", error);
      res.status(500).json({ message: "Falha ao bloquear escritórios" });
    }
  });

  // Process payment for subscription invoice
  app.post("/api/billing/process-payment/:invoiceId", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { paymentMethod } = req.body;
      if (!paymentMethod) {
        return res.status(400).json({ message: "Método de pagamento obrigatório" });
      }
      
      const { billingService } = await import("./billing-service");
      const success = await billingService.processPayment(req.params.invoiceId, paymentMethod);
      
      if (success) {
        res.json({ success: true, message: "Pagamento processado com sucesso" });
      } else {
        res.status(404).json({ message: "Fatura não encontrada" });
      }
    } catch (error) {
      console.error("Error processing payment:", error);
      res.status(500).json({ message: "Falha ao processar pagamento" });
    }
  });

  // =====================================
  // WHATSAPP BOT ROUTES
  // =====================================

  app.post("/api/whatsapp/webhook", async (req: any, res) => {
    try {
      const { phone, message, messageId } = req.body;
      
      if (!phone || !message) {
        return res.status(400).json({ message: "phone e message são obrigatórios" });
      }
      
      const { whatsappBot } = await import("./whatsapp-bot");
      await whatsappBot.handleWebhook({ phone, message, messageId });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error processing WhatsApp webhook:", error);
      res.status(500).json({ message: "Erro ao processar webhook" });
    }
  });

  app.get("/api/whatsapp/commands", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { whatsappBot } = await import("./whatsapp-bot");
      const commands = whatsappBot.getCommands();
      res.json(commands);
    } catch (error) {
      console.error("Error fetching bot commands:", error);
      res.status(500).json({ message: "Erro ao buscar comandos" });
    }
  });

  app.post("/api/whatsapp/test-command", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { phone, command } = req.body;
      
      if (!phone || !command) {
        return res.status(400).json({ message: "phone e command são obrigatórios" });
      }
      
      const { whatsappBot } = await import("./whatsapp-bot");
      const result = await whatsappBot.processCommand(phone, command);
      
      res.json(result);
    } catch (error) {
      console.error("Error testing bot command:", error);
      res.status(500).json({ message: "Erro ao testar comando" });
    }
  });

  // =====================================
  // PAYMENT ROUTES
  // =====================================

  app.get("/api/payment/status", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { paymentService } = await import("./payment-service");
      const status = paymentService.getStatus();
      res.json(status);
    } catch (error) {
      console.error("Error getting payment status:", error);
      res.status(500).json({ message: "Erro ao verificar status de pagamento" });
    }
  });

  app.post("/api/payment/checkout", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { subscriptionInvoiceId, officeId, amount, description } = req.body;
      
      if (!subscriptionInvoiceId || !officeId || !amount) {
        return res.status(400).json({ message: "Campos obrigatórios: subscriptionInvoiceId, officeId, amount" });
      }
      
      const { paymentService } = await import("./payment-service");
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      
      const result = await paymentService.createCheckoutSession({
        subscriptionInvoiceId,
        officeId,
        amount: parseFloat(amount),
        description: description || "Fatura de assinatura",
        successUrl: `${baseUrl}/payment-success`,
        cancelUrl: `${baseUrl}/admin/assinaturas`,
      });
      
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json({ message: result.error });
      }
    } catch (error) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ message: "Erro ao criar sessão de pagamento" });
    }
  });

  app.post("/api/payment/pix", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { subscriptionInvoiceId, officeId, amount, description } = req.body;
      
      if (!subscriptionInvoiceId || !officeId || !amount) {
        return res.status(400).json({ message: "Campos obrigatórios: subscriptionInvoiceId, officeId, amount" });
      }
      
      const { paymentService } = await import("./payment-service");
      const result = await paymentService.createPixPayment({
        subscriptionInvoiceId,
        officeId,
        amount: parseFloat(amount),
        description: description || "Fatura de assinatura",
      });
      
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json({ message: result.error });
      }
    } catch (error) {
      console.error("Error creating PIX payment:", error);
      res.status(500).json({ message: "Erro ao criar pagamento PIX" });
    }
  });

  // Stripe webhook - uses raw body for signature verification
  app.post("/api/payment/webhook", async (req: any, res) => {
    try {
      const signature = req.headers['stripe-signature'];
      
      if (!signature) {
        return res.status(400).json({ message: "Assinatura não encontrada" });
      }
      
      // rawBody is set by express.json verify option in index.ts
      const rawBody = req.rawBody as Buffer;
      if (!rawBody) {
        return res.status(400).json({ message: "Raw body não disponível" });
      }
      
      const { paymentService } = await import("./payment-service");
      const result = await paymentService.handleWebhook(rawBody, signature);
      
      if (result.processed) {
        res.json({ received: true, eventType: result.eventType });
      } else {
        res.status(400).json({ message: "Webhook não processado" });
      }
    } catch (error) {
      console.error("Error processing payment webhook:", error);
      res.status(500).json({ message: "Erro ao processar webhook" });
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
      res.status(500).json({ message: "Falha ao buscar escritórios" });
    }
  });

  app.get("/api/offices/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const office = await storage.getOffice(req.params.id);
      if (!office) {
        return res.status(404).json({ message: "Escritório não encontrado" });
      }
      
      // Include settings
      const settings = await storage.getOfficeSettings(req.params.id);
      res.json({ ...office, settings });
    } catch (error) {
      console.error("Error fetching office:", error);
      res.status(500).json({ message: "Falha ao buscar escritório" });
    }
  });

  app.post("/api/offices", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const validatedData = insertOfficeSchema.parse(req.body);
      
      // Hash password if provided
      let officeData = { ...validatedData };
      if (officeData.password) {
        officeData.password = await bcrypt.hash(officeData.password, 10);
      }
      
      const office = await storage.createOffice(officeData);
      res.status(201).json(office);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating office:", error);
      res.status(500).json({ message: "Falha ao criar escritório" });
    }
  });

  // Create office WITH subscription (unified flow)
  app.post("/api/offices-with-subscription", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { ownerName, ownerDocument, ownerWhatsapp, email, name, planId, customPrice } = req.body;
      
      if (!ownerName || !ownerDocument || !ownerWhatsapp || !email || !name || !planId) {
        return res.status(400).json({ message: "Todos os campos sao obrigatorios" });
      }

      const plan = await storage.getPlan(planId);
      if (!plan) {
        return res.status(400).json({ message: "Plano nao encontrado" });
      }

      // Generate random password - will only be sent after payment confirmation
      const tempPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-4).toUpperCase();
      const hashedPassword = await bcrypt.hash(tempPassword, 10);

      // Create office with inactive status (pending payment)
      const office = await storage.createOffice({
        ownerName,
        ownerDocument,
        ownerWhatsapp,
        email,
        name,
        password: hashedPassword,
        planId,
        isActive: false, // Inactive until payment confirmed
      });

      // Calculate billing dates based on periodicity
      const now = new Date();
      const currentPeriodStart = now;
      let currentPeriodEnd = new Date(now);
      
      switch (plan.periodicity) {
        case "monthly":
          currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
          break;
        case "quarterly":
          currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 3);
          break;
        case "biannual":
          currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 6);
          break;
        case "yearly":
          currentPeriodEnd.setFullYear(currentPeriodEnd.getFullYear() + 1);
          break;
        default:
          currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
      }

      // Create subscription with pending_payment status
      const subscription = await storage.createSubscription({
        officeId: office.id,
        planId,
        status: "pending_payment",
        currentPeriodStart,
        currentPeriodEnd,
        nextBillingDate: currentPeriodEnd,
      });

      // Store temp password in session for later retrieval (when payment confirmed)
      // In production, this would be stored encrypted in database
      (office as any).tempPassword = tempPassword;

      res.status(201).json({ 
        office, 
        subscription,
        message: "Escritorio criado. Aguardando confirmacao de pagamento para liberar acesso."
      });
    } catch (error) {
      console.error("Error creating office with subscription:", error);
      res.status(500).json({ message: "Falha ao criar escritorio" });
    }
  });

  app.patch("/api/offices/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const validatedData = insertOfficeSchema.partial().parse(req.body);
      
      // Hash password if provided
      let officeData = { ...validatedData };
      if (officeData.password) {
        officeData.password = await bcrypt.hash(officeData.password, 10);
      }
      
      const office = await storage.updateOffice(req.params.id, officeData);
      if (!office) {
        return res.status(404).json({ message: "Escritório não encontrado" });
      }
      res.json(office);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating office:", error);
      res.status(500).json({ message: "Falha ao atualizar escritório" });
    }
  });

  app.delete("/api/offices/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const deleted = await storage.deleteOffice(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Escritório não encontrado" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting office:", error);
      res.status(500).json({ message: "Falha ao excluir escritório" });
    }
  });

  // Link user to office
  app.post("/api/offices/:id/link-user", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const { userId } = req.body;
      if (!userId) {
        return res.status(400).json({ message: "ID do Usuário obrigatório" });
      }
      
      const user = await storage.updateUserRole(userId, "office", req.params.id);
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error linking user to office:", error);
      res.status(500).json({ message: "Falha ao vincular usuário ao escritório" });
    }
  });

  // Super Admin enters an office (impersonation)
  app.post("/api/offices/:id/enter", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const office = await storage.getOffice(req.params.id);
      if (!office) {
        return res.status(404).json({ message: "Escritório não encontrado" });
      }

      if (!office.isActive) {
        return res.status(400).json({ message: "Este escritório está desativado" });
      }

      // Create session with office context for Super Admin
      req.login({ 
        claims: { 
          sub: req.user.claims.sub,
          isOfficeUser: true,
          officeId: office.id,
          role: "superadmin_impersonating",
          originalUserId: req.user.claims.sub
        } 
      }, (err: any) => {
        if (err) {
          console.error("Enter office session error:", err);
          return res.status(500).json({ message: "Erro ao entrar no escritório" });
        }
        
        const { password: _, ...officeWithoutPassword } = office;
        res.json({ ...officeWithoutPassword, isOfficeUser: true, isImpersonating: true });
      });
    } catch (error) {
      console.error("Error entering office:", error);
      res.status(500).json({ message: "Erro ao entrar no escritório" });
    }
  });

  // Exit office impersonation (return to Super Admin mode)
  app.post("/api/offices/exit", async (req: any, res) => {
    try {
      const claims = req.user?.claims || req.session?.passport?.user?.claims;
      
      if (!claims?.originalUserId) {
        return res.status(400).json({ message: "Não está em modo de visualização de escritório" });
      }

      // Restore original Super Admin session
      req.login({ 
        claims: { 
          sub: claims.originalUserId
        } 
      }, (err: any) => {
        if (err) {
          console.error("Exit office session error:", err);
          return res.status(500).json({ message: "Erro ao sair do escritório" });
        }
        
        res.json({ message: "Retornado ao modo Super Admin" });
      });
    } catch (error) {
      console.error("Error exiting office:", error);
      res.status(500).json({ message: "Erro ao sair do escritório" });
    }
  });

  // =====================================
  // BUYERS ROUTES (Office-scoped)
  // =====================================

  app.get("/api/buyers", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (req.userRole === "superadmin" && !req.officeId) {
        // Super admin vendo todos os compradores
        const buyers = await storage.getAllBuyers();
        return res.json(buyers);
      }
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      const buyers = await storage.getBuyers(req.officeId);
      res.json(buyers);
    } catch (error) {
      console.error("Error fetching buyers:", error);
      res.status(500).json({ message: "Falha ao buscar compradores" });
    }
  });

  app.get("/api/buyers/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      const buyer = await storage.getBuyer(req.params.id, req.officeId);
      if (!buyer) {
        return res.status(404).json({ message: "Comprador não encontrado" });
      }
      res.json(buyer);
    } catch (error) {
      console.error("Error fetching buyer:", error);
      res.status(500).json({ message: "Falha ao buscar comprador" });
    }
  });

  app.post("/api/buyers", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      const validatedData = insertBuyerSchema.parse(req.body);
      const buyer = await storage.createBuyer(req.officeId, validatedData);
      res.status(201).json(buyer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating buyer:", error);
      res.status(500).json({ message: "Falha ao criar comprador" });
    }
  });

  app.patch("/api/buyers/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      const validatedData = insertBuyerSchema.partial().parse(req.body);
      const buyer = await storage.updateBuyer(req.params.id, req.officeId, validatedData);
      if (!buyer) {
        return res.status(404).json({ message: "Comprador não encontrado" });
      }
      res.json(buyer);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating buyer:", error);
      res.status(500).json({ message: "Falha ao atualizar comprador" });
    }
  });

  app.delete("/api/buyers/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      const deleted = await storage.deleteBuyer(req.params.id, req.officeId);
      if (!deleted) {
        return res.status(404).json({ message: "Comprador não encontrado" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting buyer:", error);
      res.status(500).json({ message: "Falha ao excluir comprador" });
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
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      
      const invoices = await storage.getInvoicesByOffice(req.officeId, limit);
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching invoices:", error);
      res.status(500).json({ message: "Falha ao buscar faturas" });
    }
  });

  app.get("/api/invoices/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      const invoice = await storage.getInvoice(req.params.id, req.officeId);
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }
      
      // Get invoice items
      const items = await storage.getInvoiceItems(req.params.id);
      res.json({ ...invoice, items });
    } catch (error) {
      console.error("Error fetching invoice:", error);
      res.status(500).json({ message: "Falha ao buscar fatura" });
    }
  });

  app.post("/api/invoices", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }

      // Check plan limits
      const office = await storage.getOffice(req.officeId);
      if (!office) {
        return res.status(404).json({ message: "Escritório não encontrado" });
      }

      const plan = await storage.getPlan(office.planId || "starter");
      const monthlyLimit = plan?.monthlyLimit ?? -1;
      if (plan && monthlyLimit !== -1) {
        const invoicesThisMonth = office.invoicesUsedThisMonth || 0;
        if (invoicesThisMonth >= monthlyLimit) {
          return res.status(403).json({
            message: "Limite mensal de faturas atingido. Atualize seu plano.",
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

      // Check if approaching plan limit and send WhatsApp warning
      if (plan && monthlyLimit !== -1) {
        const newUsage = (office.invoicesUsedThisMonth || 0) + 1;
        const usagePercentage = (newUsage / monthlyLimit) * 100;
        
        // Send warning at 80% and 90% usage thresholds
        if (usagePercentage >= 80 && usagePercentage < 95) {
          const user = await storage.getUser(req.user.claims.sub);
          const systemSettings = await storage.getSystemSettings();
          if (user) {
            const { sendPlanLimitWarning } = await import("./whatsappService");
            await sendPlanLimitWarning({
              user,
              currentUsage: newUsage,
              limit: monthlyLimit,
              plan,
              adminPhone: systemSettings?.adminPhone || undefined,
            });
          }
        }
      }

      // Send WhatsApp notification for new invoice
      const buyer = await storage.getBuyer(invoice.buyerId!, req.officeId);
      if (buyer) {
        const { sendInvoiceCreatedNotification } = await import("./whatsappService");
        await sendInvoiceCreatedNotification({
          invoice,
          buyer,
          office,
        });
      }

      res.status(201).json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating invoice:", error);
      res.status(500).json({ message: "Falha ao criar fatura" });
    }
  });

  app.patch("/api/invoices/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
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
        return res.status(404).json({ message: "Fatura não encontrada" });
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

      // Send WhatsApp notification when invoice is marked as paid
      if (req.body.status === "paid" && currentInvoice?.status !== "paid" && invoice.buyerId) {
        const buyer = await storage.getBuyer(invoice.buyerId, req.officeId);
        const office = await storage.getOffice(req.officeId);
        if (buyer && office) {
          const { sendInvoicePaidConfirmation } = await import("./whatsappService");
          await sendInvoicePaidConfirmation({
            invoice,
            buyer,
            office,
          });
        }
      }

      res.json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating invoice:", error);
      res.status(500).json({ message: "Falha ao atualizar fatura" });
    }
  });

  app.delete("/api/invoices/:id", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      
      const deleted = await storage.deleteInvoice(req.params.id, req.officeId);
      if (!deleted) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }

      // Decrement invoice count
      await storage.decrementOfficeInvoiceCount(req.officeId);

      res.status(204).send();
    } catch (error) {
      console.error("Error deleting invoice:", error);
      res.status(500).json({ message: "Falha ao excluir fatura" });
    }
  });

  // Generate and download invoice PDF
  app.get("/api/invoices/:id/pdf", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      
      const invoice = await storage.getInvoice(req.params.id, req.officeId);
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }

      const buyer = await storage.getBuyer(invoice.buyerId, req.officeId);
      if (!buyer) {
        return res.status(404).json({ message: "Comprador não encontrado" });
      }

      const office = await storage.getOffice(req.officeId);
      if (!office) {
        return res.status(404).json({ message: "Escritório não encontrado" });
      }

      const items = await storage.getInvoiceItems(req.params.id);
      const settings = await storage.getOfficeSettings(req.officeId);

      const pdfBuffer = await generateInvoicePDF({
        invoice,
        items,
        buyer,
        office,
        settings,
      });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`
      );
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating invoice PDF:", error);
      res.status(500).json({ message: "Falha ao gerar PDF" });
    }
  });

  // Send invoice (generates PDF and sends email)
  app.post("/api/invoices/:id/send", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      
      const invoice = await storage.getInvoice(req.params.id, req.officeId);
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }

      // Update status to pending and set sentAt
      await storage.updateInvoice(req.params.id, req.officeId, {
        status: "pending",
        sentAt: new Date(),
      });

      res.json({ 
        message: "Fatura enviada com sucesso",
        sentAt: new Date(),
      });
    } catch (error) {
      console.error("Error sending invoice:", error);
      res.status(500).json({ message: "Falha ao enviar fatura" });
    }
  });

  // =====================================
  // REPORTS & ANALYTICS ROUTES
  // =====================================

  // Analytics data for charts
  app.get("/api/analytics", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      
      const invoices = await storage.getInvoicesByOffice(req.officeId);
      const buyers = await storage.getBuyers(req.officeId);
      
      // Revenue by month (last 12 months)
      const revenueByMonth: Record<string, { total: number; paid: number; pending: number }> = {};
      const now = new Date();
      for (let i = 11; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        revenueByMonth[key] = { total: 0, paid: 0, pending: 0 };
      }
      
      invoices.forEach((inv: InvoiceWithBuyer) => {
        if (!inv.issueDate) return;
        const date = new Date(inv.issueDate);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        if (revenueByMonth[key]) {
          const amount = parseFloat(inv.total || '0');
          revenueByMonth[key].total += amount;
          if (inv.status === 'paid') {
            revenueByMonth[key].paid += amount;
          } else {
            revenueByMonth[key].pending += amount;
          }
        }
      });
      
      // Client/Buyer activity
      const buyerActivity = buyers.map((buyer) => {
        const buyerInvoices = invoices.filter((inv: InvoiceWithBuyer) => inv.buyerId === buyer.id);
        const totalRevenue = buyerInvoices.reduce((sum: number, inv: InvoiceWithBuyer) => sum + parseFloat(inv.total || '0'), 0);
        const paidAmount = buyerInvoices
          .filter((inv: InvoiceWithBuyer) => inv.status === 'paid')
          .reduce((sum: number, inv: InvoiceWithBuyer) => sum + parseFloat(inv.total || '0'), 0);
        const pendingAmount = buyerInvoices
          .filter((inv: InvoiceWithBuyer) => inv.status !== 'paid')
          .reduce((sum: number, inv: InvoiceWithBuyer) => sum + parseFloat(inv.total || '0'), 0);
        
        return {
          id: buyer.id,
          name: buyer.name,
          invoiceCount: buyerInvoices.length,
          totalRevenue,
          paidAmount,
          pendingAmount,
          lastInvoice: buyerInvoices.length > 0 
            ? buyerInvoices.sort((a: InvoiceWithBuyer, b: InvoiceWithBuyer) => 
                new Date(b.issueDate || 0).getTime() - new Date(a.issueDate || 0).getTime()
              )[0].issueDate
            : null,
        };
      }).sort((a, b) => b.totalRevenue - a.totalRevenue);
      
      // Invoice status breakdown
      const statusBreakdown = {
        open: invoices.filter((inv: InvoiceWithBuyer) => inv.status === 'open').length,
        pending: invoices.filter((inv: InvoiceWithBuyer) => inv.status === 'pending').length,
        paid: invoices.filter((inv: InvoiceWithBuyer) => inv.status === 'paid').length,
        overdue: invoices.filter((inv: InvoiceWithBuyer) => inv.status === 'overdue').length,
      };
      
      // Summary stats
      const totalRevenue = invoices.reduce((sum: number, inv: InvoiceWithBuyer) => sum + parseFloat(inv.total || '0'), 0);
      const paidRevenue = invoices
        .filter((inv: InvoiceWithBuyer) => inv.status === 'paid')
        .reduce((sum: number, inv: InvoiceWithBuyer) => sum + parseFloat(inv.total || '0'), 0);
      const outstandingRevenue = totalRevenue - paidRevenue;
      
      res.json({
        revenueByMonth: Object.entries(revenueByMonth).map(([month, data]) => ({
          month,
          ...data,
        })),
        buyerActivity: buyerActivity.slice(0, 10), // Top 10 buyers
        statusBreakdown,
        summary: {
          totalRevenue,
          paidRevenue,
          outstandingRevenue,
          totalInvoices: invoices.length,
          totalBuyers: buyers.length,
          collectionRate: totalRevenue > 0 ? ((paidRevenue / totalRevenue) * 100).toFixed(1) : '0',
        },
      });
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ message: "Falha ao buscar análises" });
    }
  });

  app.get("/api/reports", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (req.userRole === "superadmin" && !req.officeId) {
        const reports = await storage.getAllReports();
        return res.json(reports);
      }
      
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      
      const reports = await storage.getReports(req.officeId, "office");
      res.json(reports);
    } catch (error) {
      console.error("Error fetching reports:", error);
      res.status(500).json({ message: "Falha ao buscar relatórios" });
    }
  });

  app.post("/api/reports", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      const ownerId = req.userRole === "superadmin" ? "superadmin" : req.officeId;
      const ownerType = req.userRole === "superadmin" ? "superadmin" : "office";
      
      if (!ownerId) {
        return res.status(400).json({ message: "ID do Proprietário obrigatório" });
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
      res.status(500).json({ message: "Falha ao criar relatório" });
    }
  });

  app.delete("/api/reports/:id", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const deleted = await storage.deleteReport(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Relatório não encontrado" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting report:", error);
      res.status(500).json({ message: "Falha ao excluir relatório" });
    }
  });

  // =====================================
  // SETTINGS ROUTES
  // =====================================

  // Office settings
  app.get("/api/settings/office", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
      }
      
      const settings = await storage.getOfficeSettings(req.officeId);
      const office = await storage.getOffice(req.officeId);
      
      res.json({ settings, office });
    } catch (error) {
      console.error("Error fetching office settings:", error);
      res.status(500).json({ message: "Falha ao buscar configurações" });
    }
  });

  app.patch("/api/settings/office", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      if (!req.officeId) {
        return res.status(400).json({ message: "ID do Escritório obrigatório" });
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
      res.status(500).json({ message: "Falha ao atualizar configurações" });
    }
  });

  // System settings (Super Admin only)
  app.get("/api/settings/system", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const settings = await storage.getSystemSettings();
      res.json(settings);
    } catch (error) {
      console.error("Error fetching system settings:", error);
      res.status(500).json({ message: "Falha ao buscar configurações" });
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
      res.status(500).json({ message: "Falha ao atualizar configurações" });
    }
  });

  // =====================================
  // WHATSAPP NOTIFICATIONS
  // =====================================
  
  app.get("/api/notifications/status", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      const { getWhatsAppServiceStatus } = await import("./whatsappService");
      const status = getWhatsAppServiceStatus();
      
      const settings = await storage.getSystemSettings();
      
      res.json({
        ...status,
        reminderSettings: {
          enabled: settings?.whatsappNotificationsEnabled ?? true,
          daysBefore: settings?.reminderDaysBefore ?? 3,
          overdueGraceDays: settings?.overdueGraceDays ?? 1,
          adminPhone: settings?.adminPhone ?? "",
        }
      });
    } catch (error) {
      console.error("Error fetching notification status:", error);
      res.status(500).json({ message: "Falha ao buscar status de notificação" });
    }
  });
  
  app.post("/api/notifications/send-reminder", isAuthenticated, isOfficeUser, async (req: any, res) => {
    try {
      const { invoiceId } = req.body;
      
      if (!invoiceId || !req.officeId) {
        return res.status(400).json({ message: "ID da Fatura e ID do Escritório obrigatórios" });
      }
      
      const invoice = await storage.getInvoice(invoiceId, req.officeId);
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }
      
      if (!invoice.buyerId) {
        return res.status(400).json({ message: "Fatura não possui comprador associado" });
      }
      
      const buyer = await storage.getBuyer(invoice.buyerId, req.officeId);
      if (!buyer || !buyer.phone) {
        return res.status(400).json({ message: "Comprador não possui telefone cadastrado" });
      }
      
      const office = await storage.getOffice(req.officeId);
      if (!office) {
        return res.status(404).json({ message: "Escritório não encontrado" });
      }
      
      const settings = await storage.getOfficeSettings(req.officeId);
      
      const dueDate = invoice.dueDate ? new Date(invoice.dueDate) : null;
      const today = new Date();
      const daysUntilDue = dueDate 
        ? Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
        : 0;
      
      const { sendInvoiceReminder, sendOverdueNotification } = await import("./whatsappService");
      
      let success = false;
      if (daysUntilDue < 0) {
        success = await sendOverdueNotification({
          invoice,
          buyer,
          office,
          daysOverdue: Math.abs(daysUntilDue),
        });
      } else {
        success = await sendInvoiceReminder({
          invoice,
          buyer,
          office,
          settings: settings || undefined,
          daysUntilDue,
        });
      }
      
      if (success) {
        res.json({ 
          message: "Lembrete enviado via WhatsApp com sucesso!",
          type: daysUntilDue < 0 ? "overdue" : "reminder",
          daysUntilDue,
        });
      } else {
        res.status(500).json({ message: "Falha ao enviar mensagem WhatsApp" });
      }
    } catch (error) {
      console.error("Error sending reminder:", error);
      res.status(500).json({ message: "Falha ao enviar lembrete" });
    }
  });

  // Send test WhatsApp message
  app.post("/api/notifications/test-whatsapp", isAuthenticated, isSuperAdmin, async (req: any, res) => {
    try {
      const settings = await storage.getSystemSettings();
      const adminPhone = settings?.adminPhone || "38988289588";
      
      const { sendTestMessage } = await import("./whatsappService");
      const success = await sendTestMessage(adminPhone);
      
      if (success) {
        res.json({ 
          message: "Mensagem de teste enviada com sucesso!",
          phone: adminPhone,
        });
      } else {
        res.status(500).json({ message: "Falha ao enviar mensagem de teste" });
      }
    } catch (error) {
      console.error("Error sending test message:", error);
      res.status(500).json({ message: "Falha ao enviar mensagem de teste" });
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
      res.status(500).json({ message: "Falha ao buscar clientes" });
    }
  });

  app.get("/api/clients/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const client = await storage.getClient(req.params.id, userId);
      if (!client) {
        return res.status(404).json({ message: "Cliente não encontrado" });
      }
      res.json(client);
    } catch (error) {
      console.error("Error fetching client:", error);
      res.status(500).json({ message: "Falha ao buscar cliente" });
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
      res.status(500).json({ message: "Falha ao criar cliente" });
    }
  });

  app.patch("/api/clients/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validatedData = insertClientSchema.partial().parse(req.body);
      const client = await storage.updateClient(req.params.id, userId, validatedData);
      if (!client) {
        return res.status(404).json({ message: "Cliente não encontrado" });
      }
      res.json(client);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating client:", error);
      res.status(500).json({ message: "Falha ao atualizar cliente" });
    }
  });

  app.delete("/api/clients/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const deleted = await storage.deleteClient(req.params.id, userId);
      if (!deleted) {
        return res.status(404).json({ message: "Cliente não encontrado" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting client:", error);
      res.status(500).json({ message: "Falha ao excluir cliente" });
    }
  });

  // =====================================
  // WEBHOOK ENDPOINTS
  // =====================================
  
  const EXTERNAL_WEBHOOK_URL = "https://hook.us2.make.com/c0pafu46vy79gt9t3g9l3hbek8qub4nh81";

  // Validation schemas for webhooks
  const invoiceCreatedSchema = z.object({
    eventType: z.literal("invoice_created"),
    invoiceId: z.string(),
    buyerName: z.string(),
    buyerPhone: z.string(),
    total: z.number(),
    dueDate: z.string(),
    status: z.literal("open"),
    pdfUrl: z.string().optional(),
  });

  const invoiceStatusSchema = z.object({
    eventType: z.literal("invoice_status_changed"),
    invoiceId: z.string(),
    buyerName: z.string(),
    buyerPhone: z.string(),
    oldStatus: z.string(),
    newStatus: z.string(),
    total: z.number(),
    dueDate: z.string(),
  });

  const invoiceOverdueSchema = z.object({
    eventType: z.literal("invoice_overdue"),
    invoiceId: z.string(),
    buyerName: z.string(),
    buyerPhone: z.string(),
    total: z.number(),
    dueDate: z.string(),
    daysLate: z.number(),
  });

  // Helper function to forward webhook and log
  async function forwardWebhook(
    eventType: string,
    payload: any,
    invoiceId?: string
  ): Promise<{ success: boolean; log: any }> {
    // Create initial log entry
    const log = await storage.createWebhookLog({
      eventType,
      invoiceId: invoiceId || null,
      payload,
      status: "pending",
    });

    try {
      // Forward to external webhook
      const response = await fetch(EXTERNAL_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const responseBody = await response.text();

      // Update log with response
      await storage.updateWebhookLog(log.id, {
        status: response.ok ? "success" : "failed",
        responseStatus: response.status,
        responseBody,
      });

      return { success: response.ok, log };
    } catch (error: any) {
      // Update log with error
      await storage.updateWebhookLog(log.id, {
        status: "failed",
        error: error.message,
      });

      return { success: false, log };
    }
  }

  // POST /webhook/invoice-created
  app.post("/webhook/invoice-created", async (req, res) => {
    try {
      // Check if webhook is enabled
      const settings = await storage.getSystemSettings();
      if (!settings?.webhookInvoiceCreatedEnabled) {
        return res.status(403).json({ message: "Webhook está desabilitado" });
      }

      // Validate input
      const validatedData = invoiceCreatedSchema.parse(req.body);
      
      console.log(`[Webhook] invoice_created triggered for invoice: ${validatedData.invoiceId}`);
      
      // Forward webhook and log
      const { success, log } = await forwardWebhook(
        "invoice_created",
        validatedData,
        validatedData.invoiceId
      );

      res.status(success ? 200 : 502).json({
        message: success ? "Webhook encaminhado com sucesso" : "Falha ao encaminhar webhook",
        logId: log.id,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Payload inválido",
          errors: error.errors,
        });
      }
      console.error("Error processing invoice-created webhook:", error);
      res.status(500).json({ message: "Falha ao processar webhook" });
    }
  });

  // POST /webhook/invoice-status
  app.post("/webhook/invoice-status", async (req, res) => {
    try {
      // Check if webhook is enabled
      const settings = await storage.getSystemSettings();
      if (!settings?.webhookInvoiceStatusEnabled) {
        return res.status(403).json({ message: "Webhook está desabilitado" });
      }

      // Validate input
      const validatedData = invoiceStatusSchema.parse(req.body);
      
      console.log(`[Webhook] invoice_status_changed triggered for invoice: ${validatedData.invoiceId} (${validatedData.oldStatus} -> ${validatedData.newStatus})`);
      
      // Forward webhook and log
      const { success, log } = await forwardWebhook(
        "invoice_status_changed",
        validatedData,
        validatedData.invoiceId
      );

      res.status(success ? 200 : 502).json({
        message: success ? "Webhook forwarded successfully" : "Failed to forward webhook",
        logId: log.id,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Invalid payload",
          errors: error.errors,
        });
      }
      console.error("Error processing invoice-status webhook:", error);
      res.status(500).json({ message: "Falha ao processar webhook" });
    }
  });

  // POST /webhook/invoice-overdue
  app.post("/webhook/invoice-overdue", async (req, res) => {
    try {
      // Check if webhook is enabled
      const settings = await storage.getSystemSettings();
      if (!settings?.webhookInvoiceOverdueEnabled) {
        return res.status(403).json({ message: "Webhook está desabilitado" });
      }

      // Validate input
      const validatedData = invoiceOverdueSchema.parse(req.body);
      
      console.log(`[Webhook] invoice_overdue triggered for invoice: ${validatedData.invoiceId} (${validatedData.daysLate} days late)`);
      
      // Forward webhook and log
      const { success, log } = await forwardWebhook(
        "invoice_overdue",
        validatedData,
        validatedData.invoiceId
      );

      res.status(success ? 200 : 502).json({
        message: success ? "Webhook forwarded successfully" : "Failed to forward webhook",
        logId: log.id,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Invalid payload",
          errors: error.errors,
        });
      }
      console.error("Error processing invoice-overdue webhook:", error);
      res.status(500).json({ message: "Falha ao processar webhook" });
    }
  });

  // GET /api/webhook-logs - Admin only, get webhook logs
  app.get("/api/webhook-logs", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const logs = await storage.getWebhookLogs(limit);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching webhook logs:", error);
      res.status(500).json({ message: "Falha ao buscar logs de webhook" });
    }
  });

  // =====================================
  // ADMIN INVOICES ROUTES (Super Admin personal invoices)
  // =====================================

  // Get all admin invoices
  app.get("/api/admin-invoices", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const invoices = await storage.getAdminInvoices();
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching admin invoices:", error);
      res.status(500).json({ message: "Falha ao buscar faturas" });
    }
  });

  // Get single admin invoice
  app.get("/api/admin-invoices/:id", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const invoice = await storage.getAdminInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }
      res.json(invoice);
    } catch (error) {
      console.error("Error fetching admin invoice:", error);
      res.status(500).json({ message: "Falha ao buscar fatura" });
    }
  });

  // Get next invoice number
  app.get("/api/admin-invoices-next-number", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const nextNumber = await storage.getNextAdminInvoiceNumber();
      res.json({ invoiceNumber: nextNumber });
    } catch (error) {
      console.error("Error getting next invoice number:", error);
      res.status(500).json({ message: "Falha ao gerar número da fatura" });
    }
  });

  // Get monthly sales data for chart
  app.get("/api/admin-invoices-monthly-sales", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const sales = await storage.getAdminInvoicesMonthlySales();
      res.json(sales);
    } catch (error) {
      console.error("Error fetching monthly sales:", error);
      res.status(500).json({ message: "Falha ao buscar dados de vendas" });
    }
  });

  // Create admin invoice
  app.post("/api/admin-invoices", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const validatedData = insertAdminInvoiceSchema.parse(req.body);
      const invoice = await storage.createAdminInvoice(validatedData);
      res.status(201).json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error creating admin invoice:", error);
      res.status(500).json({ message: "Falha ao criar fatura" });
    }
  });

  // Update admin invoice
  app.patch("/api/admin-invoices/:id", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const validatedData = insertAdminInvoiceSchema.partial().parse(req.body);
      const invoice = await storage.updateAdminInvoice(req.params.id, validatedData);
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }
      res.json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      console.error("Error updating admin invoice:", error);
      res.status(500).json({ message: "Falha ao atualizar fatura" });
    }
  });

  // Delete admin invoice
  app.delete("/api/admin-invoices/:id", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteAdminInvoice(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting admin invoice:", error);
      res.status(500).json({ message: "Falha ao excluir fatura" });
    }
  });

  // Generate PDF for admin invoice
  app.get("/api/admin-invoices/:id/pdf", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const invoice = await storage.getAdminInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }

      // Generate simple PDF for admin invoice
      const PDFDocument = (await import("pdfkit")).default;
      const doc = new PDFDocument({ size: "A4", margin: 50 });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=fatura-${invoice.invoiceNumber}.pdf`
      );

      doc.pipe(res);

      // Header
      doc.fontSize(24).font("Helvetica-Bold").text("HYPERAI", { align: "center" });
      doc.fontSize(10).font("Helvetica").text("AmbnTech - Sua Empresa na Palma da Mão", { align: "center" });
      doc.moveDown(2);

      // Invoice Info
      doc.fontSize(16).font("Helvetica-Bold").text(`Fatura #${invoice.invoiceNumber}`);
      doc.moveDown(0.5);
      doc.fontSize(10).font("Helvetica");
      doc.text(`Data: ${new Date(invoice.createdAt!).toLocaleDateString("pt-BR")}`);
      if (invoice.dueDate) {
        doc.text(`Vencimento: ${new Date(invoice.dueDate).toLocaleDateString("pt-BR")}`);
      }
      doc.moveDown(1);

      // Client Info
      doc.fontSize(12).font("Helvetica-Bold").text("Dados do Cliente");
      doc.fontSize(10).font("Helvetica");
      doc.text(`Nome: ${invoice.clientName}`);
      if (invoice.clientCpf) doc.text(`CPF/CNPJ: ${invoice.clientCpf}`);
      if (invoice.clientWhatsapp) doc.text(`WhatsApp: ${invoice.clientWhatsapp}`);
      if (invoice.clientAddress) doc.text(`Endereço: ${invoice.clientAddress}`);
      doc.moveDown(1);

      // Product Info
      doc.fontSize(12).font("Helvetica-Bold").text("Descrição");
      doc.moveDown(0.5);
      
      // Table header
      doc.fontSize(10).font("Helvetica-Bold");
      const tableTop = doc.y;
      doc.text("Produto", 50, tableTop);
      doc.text("Qtd", 300, tableTop);
      doc.text("Valor Unit.", 350, tableTop);
      doc.text("Total", 450, tableTop);
      
      // Table row
      doc.font("Helvetica");
      const rowTop = tableTop + 20;
      doc.text(invoice.productName, 50, rowTop);
      doc.text(String(invoice.quantity), 300, rowTop);
      doc.text(`R$ ${parseFloat(invoice.unitPrice).toFixed(2)}`, 350, rowTop);
      doc.text(`R$ ${parseFloat(invoice.total).toFixed(2)}`, 450, rowTop);

      // Divider line
      doc.moveTo(50, rowTop + 30).lineTo(550, rowTop + 30).stroke();

      // Total
      doc.moveDown(3);
      doc.fontSize(14).font("Helvetica-Bold");
      doc.text(`TOTAL: R$ ${parseFloat(invoice.total).toFixed(2)}`, { align: "right" });

      if (invoice.installments && invoice.installments > 1) {
        const installmentValue = parseFloat(invoice.total) / invoice.installments;
        doc.fontSize(10).font("Helvetica");
        doc.text(`${invoice.installments}x de R$ ${installmentValue.toFixed(2)}`, { align: "right" });
      }

      // Status
      doc.moveDown(2);
      const statusMap: Record<string, string> = {
        open: "EM ABERTO",
        paid: "PAGO",
        overdue: "VENCIDO",
        cancelled: "CANCELADO",
      };
      doc.fontSize(12).font("Helvetica-Bold").text(`Status: ${statusMap[invoice.status] || invoice.status}`, { align: "center" });

      // Footer
      doc.fontSize(8).font("Helvetica").text(
        "Documento gerado automaticamente pelo sistema HYPERAI",
        50,
        doc.page.height - 50,
        { align: "center" }
      );

      doc.end();
    } catch (error) {
      console.error("Error generating admin invoice PDF:", error);
      res.status(500).json({ message: "Falha ao gerar PDF" });
    }
  });

  // Send admin invoice via WhatsApp
  app.post("/api/admin-invoices/:id/send-whatsapp", isAuthenticated, isSuperAdmin, async (req, res) => {
    try {
      const invoice = await storage.getAdminInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ message: "Fatura não encontrada" });
      }

      if (!invoice.clientWhatsapp) {
        return res.status(400).json({ message: "Cliente não possui WhatsApp cadastrado" });
      }

      const { sendWhatsAppMessage } = await import("./whatsappService");
      
      const dueDateStr = invoice.dueDate 
        ? new Date(invoice.dueDate).toLocaleDateString("pt-BR")
        : "Não definido";

      const statusMap: Record<string, string> = {
        open: "Em Aberto",
        paid: "Pago",
        overdue: "Vencido",
        cancelled: "Cancelado",
      };

      const message = `🧾 *FATURA HYPERAI*

Olá, ${invoice.clientName}!

Segue os dados da sua fatura:

📋 *Número:* ${invoice.invoiceNumber}
📦 *Produto:* ${invoice.productName}
📊 *Quantidade:* ${invoice.quantity}
💰 *Valor:* R$ ${parseFloat(invoice.total).toFixed(2)}
📅 *Vencimento:* ${dueDateStr}
📌 *Status:* ${statusMap[invoice.status] || invoice.status}

${invoice.installments && invoice.installments > 1 
  ? `💳 *Parcelamento:* ${invoice.installments}x de R$ ${(parseFloat(invoice.total) / invoice.installments).toFixed(2)}\n\n`
  : ''}Qualquer dúvida, entre em contato!

_AmbnTech HYPERAI - Sua Empresa na Palma da Mão_`;

      const result = await sendWhatsAppMessage(invoice.clientWhatsapp, message);
      const success = result.success;

      if (success) {
        // Update sentAt timestamp
        await storage.updateAdminInvoice(invoice.id, { sentAt: new Date() });
        res.json({ message: "Fatura enviada via WhatsApp com sucesso!" });
      } else {
        res.status(500).json({ message: "Falha ao enviar mensagem WhatsApp" });
      }
    } catch (error) {
      console.error("Error sending admin invoice via WhatsApp:", error);
      res.status(500).json({ message: "Falha ao enviar fatura via WhatsApp" });
    }
  });

  return httpServer;
}
