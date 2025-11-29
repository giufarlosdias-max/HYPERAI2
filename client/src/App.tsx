import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { RoleGuard } from "@/components/role-guard";
import { useAuth } from "@/hooks/useAuth";
import Landing from "@/pages/landing";
import LoginPage from "@/pages/login";
import AdminDashboard from "@/pages/admin-dashboard";
import OfficeDashboard from "@/pages/office-dashboard";
import Dashboard from "@/pages/dashboard";
import Offices from "@/pages/offices";
import Buyers from "@/pages/buyers";
import Clients from "@/pages/clients";
import ClientUsers from "@/pages/client-users";
import Invoices from "@/pages/invoices";
import Reports from "@/pages/reports";
import SettingsPage from "@/pages/settings";
import Plans from "@/pages/plans";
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

function DashboardRouter() {
  const { isSuperAdmin, isOfficeUser } = useAuth();
  
  if (isSuperAdmin) return <AdminDashboard />;
  if (isOfficeUser) return <OfficeDashboard />;
  return <Dashboard />;
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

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

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/login" component={LoginPage} />
        <Route component={Landing} />
      </Switch>
    );
  }

  return (
    <AuthenticatedLayout>
      <Switch>
        <Route path="/" component={DashboardRouter} />
        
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
        <Route path="/offices/:officeId/users">
          <RoleGuard requireSuperAdmin>
            <ClientUsers />
          </RoleGuard>
        </Route>
        
        <Route path="/buyers">
          <RoleGuard requireOfficeUser>
            <Buyers />
          </RoleGuard>
        </Route>
        
        <Route path="/clients">
          <RoleGuard requireLegacyUser>
            <Clients />
          </RoleGuard>
        </Route>
        
        <Route path="/invoices">
          <Invoices />
        </Route>
        
        <Route path="/reports">
          <RoleGuard allowAny={["super_admin", "office_user"]}>
            <Reports />
          </RoleGuard>
        </Route>
        
        <Route path="/settings">
          <RoleGuard allowAny={["super_admin", "office_user"]}>
            <SettingsPage />
          </RoleGuard>
        </Route>
        
        <Route path="/plans">
          <RoleGuard requireLegacyUser>
            <Plans />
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
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
