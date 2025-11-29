import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  FileText,
  LogOut,
  Zap,
  Building2,
  BarChart3,
  Shield,
  Package,
  CreditCard,
  Download,
  Smartphone,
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
import { useAuth } from "@/hooks/useAuth";

const menuItems = [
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
    title: "Minhas Faturas",
    url: "/minhas-faturas",
    icon: FileText,
  },
  {
    title: "Gráfico",
    url: "/grafico",
    icon: BarChart3,
  },
];

const adminItems = [
  {
    title: "Planos",
    url: "/admin/planos",
    icon: Package,
  },
  {
    title: "Assinaturas",
    url: "/admin/assinaturas",
    icon: CreditCard,
  },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user, isSuperAdmin } = useAuth();

  const getInitials = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user?.email) {
      return user.email[0].toUpperCase();
    }
    return "U";
  };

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
        
        {isSuperAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Administração
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminItems.map((item) => {
                  const isActive = location === item.url;
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        className={isActive ? "bg-sidebar-accent" : ""}
                      >
                        <Link href={item.url} data-testid={`link-admin-${item.title.toLowerCase()}`}>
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
        )}
        
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Aplicativo
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <div className="px-2">
              <Button
                variant="outline"
                className="w-full justify-start gap-2"
                onClick={() => {
                  if ('BeforeInstallPromptEvent' in window || /iPad|iPhone|iPod/.test(navigator.userAgent)) {
                    const event = new CustomEvent('show-pwa-install');
                    window.dispatchEvent(event);
                  }
                }}
                data-testid="button-download-app-sidebar"
              >
                <Download className="h-4 w-4" />
                <span>Baixar APP</span>
                <Smartphone className="h-3 w-3 ml-auto text-muted-foreground" />
              </Button>
            </div>
          </SidebarGroupContent>
        </SidebarGroup>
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
