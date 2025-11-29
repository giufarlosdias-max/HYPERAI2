import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import {
  Building2,
  FileText,
  TrendingUp,
  DollarSign,
  Plus,
  BarChart3,
  Shield,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { SuperAdminStats } from "@shared/schema";

interface MonthlySales {
  month: string;
  total: number;
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  isLoading,
  testId,
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon: typeof Building2;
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
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
          <div className="h-10 w-10 rounded-md flex items-center justify-center bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery<SuperAdminStats>({
    queryKey: ["/api/dashboard/admin-stats"],
  });

  const { data: salesData, isLoading: salesLoading } = useQuery<MonthlySales[]>({
    queryKey: ["/api/admin-invoices-monthly-sales"],
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const formatMonth = (month: string) => {
    const [year, monthNum] = month.split("-");
    const monthNames = [
      "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
      "Jul", "Ago", "Set", "Out", "Nov", "Dez"
    ];
    return `${monthNames[parseInt(monthNum) - 1]}/${year.slice(2)}`;
  };

  const totalSales = salesData?.reduce((sum, item) => sum + item.total, 0) || 0;
  const currentMonth = salesData?.[salesData.length - 1]?.total || 0;
  const previousMonth = salesData?.[salesData.length - 2]?.total || 0;
  const growthPercent = previousMonth > 0 
    ? ((currentMonth - previousMonth) / previousMonth) * 100 
    : 0;

  const chartData = salesData?.map((item) => ({
    ...item,
    monthLabel: formatMonth(item.month),
  })) || [];

  return (
    <div className="p-6 space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-semibold" data-testid="text-dashboard-title">
              Painel Principal
            </h1>
            <Badge variant="secondary">
              <Shield className="h-3 w-3 mr-1" />
              Super Admin
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">
            Bem-vindo{user?.firstName ? `, ${user.firstName}` : ""}! Gerencie seus escritórios e faturas.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/minhas-faturas">
            <Button variant="outline" data-testid="button-new-invoice">
              <Plus className="h-4 w-4 mr-2" />
              Nova Fatura
            </Button>
          </Link>
          <Link href="/offices">
            <Button data-testid="button-add-office">
              <Plus className="h-4 w-4 mr-2" />
              Novo Escritório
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
          title="Minhas Faturas"
          value={stats?.totalInvoices?.toString() ?? "0"}
          icon={FileText}
          isLoading={statsLoading}
          testId="card-metric-invoices"
        />
        <MetricCard
          title="Vendas do Mês"
          value={formatCurrency(currentMonth)}
          subtitle={`${growthPercent >= 0 ? '+' : ''}${growthPercent.toFixed(1)}% vs mês anterior`}
          icon={TrendingUp}
          isLoading={salesLoading}
          testId="card-metric-current"
        />
        <MetricCard
          title="Total Período"
          value={formatCurrency(totalSales)}
          subtitle="Últimos 12 meses"
          icon={DollarSign}
          isLoading={salesLoading}
          testId="card-metric-total"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Gráfico de Desenvolvimento
          </CardTitle>
          <CardDescription>
            Evolução das vendas nos últimos 12 meses
          </CardDescription>
        </CardHeader>
        <CardContent>
          {salesLoading ? (
            <div className="flex items-center justify-center h-80">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : chartData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-80 text-muted-foreground">
              <BarChart3 className="h-12 w-12 mb-4 opacity-50" />
              <p className="font-medium">Nenhum dado de vendas disponível</p>
              <p className="text-sm">Crie faturas para ver o gráfico</p>
              <Link href="/minhas-faturas">
                <Button variant="outline" className="mt-4" data-testid="button-create-first-invoice">
                  <Plus className="h-4 w-4 mr-2" />
                  Criar Primeira Fatura
                </Button>
              </Link>
            </div>
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey="monthLabel" 
                    className="text-xs"
                    tick={{ fill: 'hsl(var(--muted-foreground))' }}
                  />
                  <YAxis 
                    className="text-xs"
                    tick={{ fill: 'hsl(var(--muted-foreground))' }}
                    tickFormatter={(value) => `R$ ${(value / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number) => [formatCurrency(value), 'Vendas']}
                    labelFormatter={(label) => `Mês: ${label}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorTotal)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
