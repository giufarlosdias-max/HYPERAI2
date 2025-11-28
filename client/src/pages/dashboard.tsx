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
import { Users, FileText, TrendingUp, AlertTriangle, Plus, ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Client, InvoiceWithClient, Plan } from "@shared/schema";

interface DashboardStats {
  totalClients: number;
  invoicesThisMonth: number;
  totalRevenue: string;
  pendingAmount: string;
}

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
  };

  return (
    <Badge variant={variants[status] || "secondary"}>
      {statusLabels[status] || status}
    </Badge>
  );
}

export default function Dashboard() {
  const { user } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: recentInvoices, isLoading: invoicesLoading } = useQuery<
    InvoiceWithClient[]
  >({
    queryKey: ["/api/invoices?limit=5"],
  });

  const { data: recentClients, isLoading: clientsLoading } = useQuery<Client[]>({
    queryKey: ["/api/clients?limit=5"],
  });

  const { data: plans } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const currentPlan = plans?.find((p) => p.id === user?.planId);
  const usedInvoices = user?.invoicesUsedThisMonth ?? 0;
  const limitInvoices = currentPlan?.monthlyLimit ?? 50;
  const isNearLimit = limitInvoices !== -1 && usedInvoices >= limitInvoices * 0.8;

  return (
    <div className="p-6 space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-dashboard-title">
            Painel
          </h1>
          <p className="text-muted-foreground mt-1">
            Bem-vindo de volta{user?.firstName ? `, ${user.firstName}` : ""}!
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/clients">
            <Button variant="outline" data-testid="button-add-client">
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
                Considere fazer upgrade do seu plano para mais capacidade.
              </p>
            </div>
            <Link href="/plans">
              <Button variant="outline" size="sm" data-testid="button-upgrade-plan">
                Fazer Upgrade
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total de Clientes"
          value={stats?.totalClients?.toString() ?? "0"}
          icon={Users}
          isLoading={statsLoading}
          testId="card-metric-clients"
        />
        <MetricCard
          title="Faturas Este Mês"
          value={stats?.invoicesThisMonth?.toString() ?? "0"}
          subtitle={
            limitInvoices !== -1
              ? `de ${limitInvoices} limite`
              : "Ilimitado"
          }
          icon={FileText}
          trend={isNearLimit ? "warning" : undefined}
          isLoading={statsLoading}
          testId="card-metric-invoices"
        />
        <MetricCard
          title="Receita Total"
          value={stats?.totalRevenue?.replace("$", "R$") ?? "R$0"}
          icon={TrendingUp}
          trend="up"
          isLoading={statsLoading}
          testId="card-metric-revenue"
        />
        <MetricCard
          title="Valor Pendente"
          value={stats?.pendingAmount?.replace("$", "R$") ?? "R$0"}
          subtitle="Aguardando pagamento"
          icon={TrendingUp}
          isLoading={statsLoading}
          testId="card-metric-pending"
        />
      </div>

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
            ) : !recentInvoices?.length ? (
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
                  {recentInvoices.map((invoice) => (
                    <TableRow
                      key={invoice.id}
                      className="hover-elevate"
                      data-testid={`row-invoice-${invoice.id}`}
                    >
                      <TableCell className="font-mono text-sm">
                        {invoice.invoiceNumber}
                      </TableCell>
                      <TableCell className="text-sm">
                        {invoice.client?.name ?? "Desconhecido"}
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
            <Link href="/clients">
              <Button variant="ghost" size="sm" data-testid="link-view-all-clients">
                Ver Todos
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {clientsLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !recentClients?.length ? (
              <div className="text-center py-8">
                <Users className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Nenhum cliente ainda</p>
                <Link href="/clients">
                  <Button variant="outline" size="sm" className="mt-3" data-testid="button-add-first-client">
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
                  {recentClients.map((client) => (
                    <TableRow
                      key={client.id}
                      className="hover-elevate"
                      data-testid={`row-client-${client.id}`}
                    >
                      <TableCell className="font-medium text-sm">
                        {client.name}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {client.company || "-"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {client.createdAt
                          ? format(new Date(client.createdAt), "dd MMM", { locale: ptBR })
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
