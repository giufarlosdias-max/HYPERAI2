import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link } from "wouter";
import {
  Building2,
  Users,
  FileText,
  TrendingUp,
  DollarSign,
  AlertTriangle,
  Plus,
  ArrowRight,
  Shield,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Office, SuperAdminStats } from "@shared/schema";

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  isLoading,
  testId,
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon: typeof Building2;
  trend?: "up" | "down" | "warning";
  isLoading?: boolean;
  testId: string;
}) {
  return (
    <Card data-testid={testId}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{title}</p>
            {isLoading ? (
              <Skeleton className="h-9 w-24" />
            ) : (
              <p className="text-3xl font-bold font-mono">{value}</p>
            )}
            {subtitle && (
              <p
                className={`text-sm ${
                  trend === "warning"
                    ? "text-chart-4"
                    : trend === "up"
                    ? "text-chart-2"
                    : "text-muted-foreground"
                }`}
              >
                {subtitle}
              </p>
            )}
          </div>
          <div
            className={`h-10 w-10 rounded-md flex items-center justify-center ${
              trend === "warning"
                ? "bg-chart-4/10 text-chart-4"
                : "bg-primary/10 text-primary"
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge variant={isActive ? "default" : "secondary"}>
      {isActive ? "Ativo" : "Inativo"}
    </Badge>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: stats, isLoading: statsLoading } = useQuery<SuperAdminStats>({
    queryKey: ["/api/dashboard/admin-stats"],
  });

  const { data: offices, isLoading: officesLoading } = useQuery<Office[]>({
    queryKey: ["/api/offices"],
  });

  const recentOffices = offices?.slice(0, 5) || [];

  return (
    <div className="p-6 space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-semibold" data-testid="text-dashboard-title">
              Painel do Super Admin
            </h1>
            <Badge variant="secondary">
              <Shield className="h-3 w-3 mr-1" />
              Admin
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">
            Bem-vindo de volta{user?.firstName ? `, ${user.firstName}` : ""}! Gerencie todos os escritórios e veja métricas do sistema.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/offices">
            <Button data-testid="button-add-office">
              <Plus className="h-4 w-4 mr-2" />
              Adicionar Escritório
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total de Escritórios"
          value={stats?.totalOffices?.toString() ?? "0"}
          subtitle={`${stats?.activeOffices ?? 0} ativos`}
          icon={Building2}
          isLoading={statsLoading}
          testId="card-metric-offices"
        />
        <MetricCard
          title="Total de Clientes"
          value={stats?.totalBuyers?.toString() ?? "0"}
          icon={Users}
          isLoading={statsLoading}
          testId="card-metric-buyers"
        />
        <MetricCard
          title="Total de Faturas"
          value={stats?.totalInvoices?.toString() ?? "0"}
          icon={FileText}
          isLoading={statsLoading}
          testId="card-metric-invoices"
        />
        <MetricCard
          title="Total Vendido"
          value={stats?.totalSold?.replace("$", "R$") ?? "R$0,00"}
          subtitle={`Recebido: ${stats?.totalReceived?.replace("$", "R$") ?? "R$0,00"}`}
          icon={DollarSign}
          trend="up"
          isLoading={statsLoading}
          testId="card-metric-sold"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          title="A Receber"
          value={stats?.totalToReceive?.replace("$", "R$") ?? "R$0,00"}
          subtitle="Pagamentos pendentes"
          icon={TrendingUp}
          isLoading={statsLoading}
          testId="card-metric-to-receive"
        />
        <MetricCard
          title="Valor em Atraso"
          value={stats?.overdueAmount?.replace("$", "R$") ?? "R$0,00"}
          subtitle={`${stats?.defaultPercentage ?? 0}% taxa de inadimplência`}
          icon={AlertTriangle}
          trend="warning"
          isLoading={statsLoading}
          testId="card-metric-overdue"
        />
        <MetricCard
          title="Escritórios Ativos"
          value={stats?.activeOffices?.toString() ?? "0"}
          subtitle={`de ${stats?.totalOffices ?? 0} total`}
          icon={Building2}
          isLoading={statsLoading}
          testId="card-metric-active-offices"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
          <CardTitle className="text-lg font-medium">Escritórios Recentes</CardTitle>
          <Link href="/offices">
            <Button variant="ghost" size="sm" data-testid="link-view-all-offices">
              Ver Todos
              <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {officesLoading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !recentOffices.length ? (
            <div className="text-center py-8">
              <Building2 className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Nenhum escritório ainda</p>
              <Link href="/offices">
                <Button variant="outline" size="sm" className="mt-3" data-testid="button-add-first-office">
                  Adicionar seu primeiro escritório
                </Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Escritório
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Email
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Plano
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">
                    Faturas Usadas
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentOffices.map((office) => (
                  <TableRow
                    key={office.id}
                    className="hover-elevate cursor-pointer"
                    data-testid={`row-office-${office.id}`}
                  >
                    <TableCell className="font-medium">
                      <Link href={`/offices/${office.id}`}>
                        {office.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {office.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {office.planId}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {office.invoicesUsedThisMonth}/{office.monthlyInvoiceLimit === -1 ? "Ilimitado" : office.monthlyInvoiceLimit}
                    </TableCell>
                    <TableCell>
                      <StatusBadge isActive={office.isActive ?? true} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
