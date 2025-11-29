import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { RoleGuard } from "@/components/role-guard";
import { PWAInstallPrompt } from "@/components/pwa-install";
import { useAuth } from "@/hooks/useAuth";
import Landing from "@/pages/landing";
import LoginPage from "@/pages/login";
import AdminDashboard from "@/pages/admin-dashboard";
import Offices from "@/pages/offices";
import AdminInvoices from "@/pages/admin-invoices";
import SalesChart from "@/pages/sales-chart";
import AdminPlans from "@/pages/admin-plans";
import AdminSubscriptions from "@/pages/admin-subscriptions";
import OfficeLogin from "@/pages/office-login";
import OfficePanel from "@/pages/office-panel";
import NotFound from "@/pages/not-found";

function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center justify-between gap-2 p-2 border-b h-14 shrink-0">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <ThemeToggle />
          </header>
          <main className="flex-1 overflow-auto">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function Router() {
  const { isAuthenticated, isLoading, isSuperAdmin } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
           <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  // Office panel route - works for both authenticated (impersonation) and unauthenticated (direct login) users
  if (location === "/office-panel") {
    return <OfficePanel />;
  }

  // Office login route - always accessible
  if (location === "/office-login") {
    return <OfficeLogin />;
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/login" component={LoginPage} />
        <Route path="/office-login" component={OfficeLogin} />
        <Route path="/office-panel" component={OfficePanel} />
        <Route component={Landing} />
      </Switch>
    );
  }

  // Only Super Admin can access the simplified system
  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center p-8">
          <h1 className="text-2xl font-bold mb-4">Acesso Restrito</h1>
          <p className="text-muted-foreground">
            Este sistema é exclusivo para Super Administradores.
          </p>
        </div>
      </div>
    );
  }

  return (
    <AuthenticatedLayout>
      <Switch>
        {/* Dashboard / Home */}
        <Route path="/" component={AdminDashboard} />
        
        {/* Escritórios */}
        <Route path="/offices">
          <RoleGuard requireSuperAdmin>
            <Offices />
          </RoleGuard>
        </Route>
        <Route path="/offices/:id">
          <RoleGuard requireSuperAdmin>
            <Offices />
          </RoleGuard>
        </Route>
        
        {/* Minhas Faturas */}
        <Route path="/minhas-faturas">
          <RoleGuard requireSuperAdmin>
            <AdminInvoices />
          </RoleGuard>
        </Route>
        
        {/* Gráfico de Desenvolvimento */}
        <Route path="/grafico">
          <RoleGuard requireSuperAdmin>
            <SalesChart />
          </RoleGuard>
        </Route>
        
        {/* Gerenciar Planos */}
        <Route path="/admin/planos">
          <RoleGuard requireSuperAdmin>
            <AdminPlans />
          </RoleGuard>
        </Route>
        
        {/* Gerenciar Assinaturas */}
        <Route path="/admin/assinaturas">
          <RoleGuard requireSuperAdmin>
            <AdminSubscriptions />
          </RoleGuard>
        </Route>
        
        <Route component={NotFound} />
      </Switch>
    </AuthenticatedLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <PWAInstallPrompt />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
