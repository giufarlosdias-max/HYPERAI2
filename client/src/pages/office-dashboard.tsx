import { useQuery } from "@tanstack/react-query";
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
  Users,
  FileText,
  TrendingUp,
  AlertTriangle,
  Plus,
  ArrowRight,
  DollarSign,
  Building2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { format, subMonths, startOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { DashboardStats, InvoiceWithBuyer, Buyer, Plan } from "@shared/schema";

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
  icon: typeof Users;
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

const statusLabels: Record<string, string> = {
  paid: "Pago",
  pending: "Pendente",
  overdue: "Atrasado",
  open: "Aberto",
  sent: "Enviado",
};

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "secondary" | "destructive"> = {
    paid: "default",
    pending: "secondary",
    overdue: "destructive",
    open: "secondary",
  };

  return (
    <Badge variant={variants[status] || "secondary"}>
      {statusLabels[status] || status}
    </Badge>
  );
}

function MonthlySalesChart({ invoices }: { invoices?: InvoiceWithBuyer[] }) {
  const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  
  const chartData = Array.from({ length: 6 }, (_, i) => {
    const monthStart = startOfMonth(subMonths(new Date(), 5 - i));
    const monthLabel = monthNames[monthStart.getMonth()];
    
    const monthInvoices = invoices?.filter((inv) => {
      if (!inv.issueDate) return false;
      const invoiceDate = new Date(inv.issueDate);
      return (
        invoiceDate.getMonth() === monthStart.getMonth() &&
        invoiceDate.getFullYear() === monthStart.getFullYear()
      );
    }) || [];
    
    const sales = monthInvoices.reduce((sum, inv) => {
      return sum + parseFloat(inv.total || "0");
    }, 0);
    
    const paid = monthInvoices
      .filter((inv) => inv.status === "paid")
      .reduce((sum, inv) => sum + parseFloat(inv.total || "0"), 0);
    
    return {
      month: monthLabel,
      sales: sales,
      paid: paid,
    };
  });

  return (
    <Card data-testid="card-monthly-sales-chart">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Vendas Mensais (Últimos 6 Meses)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[250px]" data-testid="chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 12 }}
                className="text-muted-foreground"
              />
              <YAxis
                tick={{ fontSize: 12 }}
                className="text-muted-foreground"
                tickFormatter={(value) => `R$${value.toLocaleString()}`}
              />
              <Tooltip
                formatter={(value: number) => [`R$${value.toLocaleString()}`, '']}
                labelStyle={{ color: 'hsl(var(--foreground))' }}
                contentStyle={{
                  backgroundColor: 'hsl(var(--background))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '6px',
                }}
              />
              <Bar
                dataKey="sales"
                name="Total Vendido"
                fill="hsl(var(--chart-1))"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="paid"
                name="Pago"
                fill="hsl(var(--chart-2))"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex items-center justify-center gap-6 mt-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded bg-[hsl(var(--chart-1))]" />
            <span className="text-muted-foreground">Total Vendido</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded bg-[hsl(var(--chart-2))]" />
            <span className="text-muted-foreground">Pago</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function OfficeDashboard() {
  const { user, office } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/office-stats"],
  });

  const { data: allInvoices } = useQuery<InvoiceWithBuyer[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: recentInvoices, isLoading: invoicesLoading } = useQuery<InvoiceWithBuyer[]>({
    queryKey: ["/api/invoices", { limit: 5 }],
  });

  const { data: recentBuyers, isLoading: buyersLoading } = useQuery<Buyer[]>({
    queryKey: ["/api/buyers"],
  });

  const { data: plans } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const currentPlan = plans?.find((p) => p.id === office?.planId);
  const usedInvoices = office?.invoicesUsedThisMonth ?? 0;
  const limitInvoices = office?.monthlyInvoiceLimit ?? currentPlan?.monthlyLimit ?? 50;
  const isNearLimit = limitInvoices !== -1 && usedInvoices >= limitInvoices * 0.8;

  const displayedBuyers = recentBuyers?.slice(0, 5) || [];
  const displayedInvoices = (recentInvoices || []).slice(0, 5);

  return (
    <div className="p-6 space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-semibold" data-testid="text-dashboard-title">
              Painel
            </h1>
            {office && (
              <Badge variant="outline">
                <Building2 className="h-3 w-3 mr-1" />
                {office.name}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            Bem-vindo de volta{user?.firstName ? `, ${user.firstName}` : ""}!
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/buyers">
            <Button variant="outline" data-testid="button-add-buyer">
              <Plus className="h-4 w-4 mr-2" />
              Adicionar Cliente
            </Button>
          </Link>
          <Link href="/invoices">
            <Button data-testid="button-create-invoice">
              <Plus className="h-4 w-4 mr-2" />
              Criar Fatura
            </Button>
          </Link>
        </div>
      </div>

      {isNearLimit && (
        <Card className="border-chart-4 bg-chart-4/5">
          <CardContent className="p-4 flex items-center gap-4">
            <AlertTriangle className="h-5 w-5 text-chart-4 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">
                Você está se aproximando do limite mensal de faturas
              </p>
              <p className="text-sm text-muted-foreground">
                {usedInvoices} de {limitInvoices} faturas usadas este mês.
                Contate seu administrador para fazer upgrade do plano.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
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
          subtitle={
            limitInvoices !== -1
              ? `${usedInvoices} de ${limitInvoices} este mês`
              : "Ilimitado"
          }
          icon={FileText}
          trend={isNearLimit ? "warning" : undefined}
          isLoading={statsLoading}
          testId="card-metric-invoices"
        />
        <MetricCard
          title="Total Vendido"
          value={stats?.totalSold?.replace("$", "R$") ?? "R$0,00"}
          icon={DollarSign}
          trend="up"
          isLoading={statsLoading}
          testId="card-metric-sold"
        />
        <MetricCard
          title="Total Recebido"
          value={stats?.totalReceived?.replace("$", "R$") ?? "R$0,00"}
          subtitle={`A receber: ${stats?.totalToReceive?.replace("$", "R$") ?? "R$0,00"}`}
          icon={TrendingUp}
          isLoading={statsLoading}
          testId="card-metric-received"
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
          title="Plano Atual"
          value={currentPlan?.name ?? "Inicial"}
          subtitle={`R$${currentPlan?.price ?? "97,00"}/mês`}
          icon={FileText}
          isLoading={statsLoading}
          testId="card-metric-plan"
        />
      </div>

      <MonthlySalesChart invoices={allInvoices} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
            <CardTitle className="text-lg font-medium">Faturas Recentes</CardTitle>
            <Link href="/invoices">
              <Button variant="ghost" size="sm" data-testid="link-view-all-invoices">
                Ver Todas
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {invoicesLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !displayedInvoices.length ? (
              <div className="text-center py-8">
                <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Nenhuma fatura ainda</p>
                <Link href="/invoices">
                  <Button variant="outline" size="sm" className="mt-3" data-testid="button-create-first-invoice">
                    Criar sua primeira fatura
                  </Button>
                </Link>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Fatura
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Cliente
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">
                      Valor
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Status
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedInvoices.map((invoice) => (
                    <TableRow
                      key={invoice.id}
                      className="hover-elevate"
                      data-testid={`row-invoice-${invoice.id}`}
                    >
                      <TableCell className="font-mono text-sm">
                        {invoice.invoiceNumber}
                      </TableCell>
                      <TableCell className="text-sm">
                        {invoice.buyer?.name ?? "Desconhecido"}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        R${parseFloat(invoice.total || "0").toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                        })}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={invoice.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
            <CardTitle className="text-lg font-medium">Clientes Recentes</CardTitle>
            <Link href="/buyers">
              <Button variant="ghost" size="sm" data-testid="link-view-all-buyers">
                Ver Todos
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {buyersLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !displayedBuyers.length ? (
              <div className="text-center py-8">
                <Users className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Nenhum cliente ainda</p>
                <Link href="/buyers">
                  <Button variant="outline" size="sm" className="mt-3" data-testid="button-add-first-buyer">
                    Adicionar seu primeiro cliente
                  </Button>
                </Link>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Nome
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Empresa
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Adicionado
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedBuyers.map((buyer) => (
                    <TableRow
                      key={buyer.id}
                      className="hover-elevate"
                      data-testid={`row-buyer-${buyer.id}`}
                    >
                      <TableCell className="font-medium text-sm">
                        {buyer.name}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {buyer.company || "-"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {buyer.createdAt
                          ? format(new Date(buyer.createdAt), "dd MMM", { locale: ptBR })
                          : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
