import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Users,
  FileText,
  CreditCard,
  LogOut,
  Zap,
  Building2,
  Settings,
  BarChart3,
  Shield,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import type { Plan } from "@shared/schema";

const superAdminMenuItems = [
  {
    title: "Painel",
    url: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Escritórios",
    url: "/offices",
    icon: Building2,
  },
  {
    title: "Compradores",
    url: "/buyers",
    icon: Users,
  },
  {
    title: "Clientes",
    url: "/clients",
    icon: Users,
  },
  {
    title: "Todas as Faturas",
    url: "/invoices",
    icon: FileText,
  },
  {
    title: "Relatórios",
    url: "/reports",
    icon: BarChart3,
  },
  {
    title: "Configurações",
    url: "/settings",
    icon: Settings,
  },
];

const officeMenuItems = [
  {
    title: "Painel",
    url: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Clientes",
    url: "/buyers",
    icon: Users,
  },
  {
    title: "Faturas",
    url: "/invoices",
    icon: FileText,
  },
  {
    title: "Relatórios",
    url: "/reports",
    icon: BarChart3,
  },
  {
    title: "Configurações",
    url: "/settings",
    icon: Settings,
  },
];

const defaultMenuItems = [
  {
    title: "Painel",
    url: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Clientes",
    url: "/clients",
    icon: Users,
  },
  {
    title: "Faturas",
    url: "/invoices",
    icon: FileText,
  },
  {
    title: "Planos",
    url: "/plans",
    icon: CreditCard,
  },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user, isSuperAdmin, isOfficeUser, office } = useAuth();

  const { data: plans } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const currentPlan = plans?.find((p) => p.id === (office?.planId || user?.planId));
  const usedInvoices = office?.invoicesUsedThisMonth ?? user?.invoicesUsedThisMonth ?? 0;
  const limitInvoices = office?.monthlyInvoiceLimit ?? currentPlan?.monthlyLimit ?? 50;
  const usagePercent =
    limitInvoices === -1 ? 0 : Math.min((usedInvoices / limitInvoices) * 100, 100);
  const isNearLimit = usagePercent >= 80;
  const isAtLimit = usagePercent >= 100;

  const getInitials = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user?.email) {
      return user.email[0].toUpperCase();
    }
    return "U";
  };

  const menuItems = isSuperAdmin
    ? superAdminMenuItems
    : isOfficeUser
    ? officeMenuItems
    : defaultMenuItems;

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary">
            <Zap className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold leading-tight" data-testid="text-app-name">
              HYPERAI
            </span>
            <span className="text-[10px] text-muted-foreground leading-tight">
              AmbnTech
            </span>
          </div>
        </Link>
        {isSuperAdmin && (
          <Badge variant="secondary" className="ml-2 mt-2" data-testid="badge-role">
            <Shield className="h-3 w-3 mr-1" />
            Super Admin
          </Badge>
        )}
        {isOfficeUser && office && (
          <div className="mt-2">
            <Badge variant="outline" className="text-xs" data-testid="badge-office">
              <Building2 className="h-3 w-3 mr-1" />
              {office.name}
            </Badge>
          </div>
        )}
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Menu
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => {
                const isActive = location === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      className={isActive ? "bg-sidebar-accent" : ""}
                    >
                      <Link href={item.url} data-testid={`link-${item.title.toLowerCase().replace(/\s+/g, "-")}`}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {!isSuperAdmin && currentPlan && (
          <SidebarGroup className="mt-auto">
            <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Uso do Plano
            </SidebarGroupLabel>
            <SidebarGroupContent className="px-2">
              <div className="rounded-md border p-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{currentPlan.name}</span>
                  <Badge variant="secondary" className="text-xs" data-testid="badge-plan">
                    Atual
                  </Badge>
                </div>
                {limitInvoices !== -1 ? (
                  <>
                    <Progress
                      value={usagePercent}
                      className={`h-2 ${isAtLimit ? "[&>div]:bg-destructive" : isNearLimit ? "[&>div]:bg-chart-4" : ""}`}
                      data-testid="progress-usage"
                    />
                    <p
                      className={`text-xs ${isAtLimit ? "text-destructive" : isNearLimit ? "text-chart-4" : "text-muted-foreground"}`}
                      data-testid="text-usage"
                    >
                      {usedInvoices} de {limitInvoices} faturas este mês
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground" data-testid="text-usage">
                    Faturas ilimitadas
                  </p>
                )}
              </div>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter className="p-4 border-t">
        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            {user?.profileImageUrl && (
              <AvatarImage
                src={user.profileImageUrl}
                alt="Perfil"
                className="object-cover"
              />
            )}
            <AvatarFallback className="text-sm font-medium">
              {getInitials()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" data-testid="text-username">
              {user?.firstName && user?.lastName
                ? `${user.firstName} ${user.lastName}`
                : user?.email || "Usuário"}
            </p>
            <p className="text-xs text-muted-foreground truncate" data-testid="text-user-email">
              {user?.email || ""}
            </p>
          </div>
          <a href="/api/logout" data-testid="link-logout">
            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Sair">
              <LogOut className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
