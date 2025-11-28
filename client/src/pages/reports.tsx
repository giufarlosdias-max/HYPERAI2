import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { BarChart3, Plus, FileText, Download, Trash2, Calendar, TrendingUp, DollarSign, Users, PieChart } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import type { Report } from "@shared/schema";

interface Analytics {
  revenueByMonth: Array<{ month: string; total: number; paid: number; pending: number }>;
  buyerActivity: Array<{
    id: string;
    name: string;
    invoiceCount: number;
    totalRevenue: number;
    paidAmount: number;
    pendingAmount: number;
    lastInvoice: string | null;
  }>;
  statusBreakdown: { open: number; pending: number; paid: number; overdue: number };
  summary: {
    totalRevenue: number;
    paidRevenue: number;
    outstandingRevenue: number;
    totalInvoices: number;
    totalBuyers: number;
    collectionRate: string;
  };
}

const reportFormSchema = z.object({
  type: z.string().min(1, "Tipo de relatório é obrigatório"),
  period: z.string().min(1, "Período é obrigatório"),
  title: z.string().min(1, "Título é obrigatório"),
});

type ReportFormValues = z.infer<typeof reportFormSchema>;

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "secondary" | "destructive"> = {
    generated: "default",
    generating: "secondary",
    failed: "destructive",
  };
  const labels: Record<string, string> = {
    generated: "Gerado",
    generating: "Gerando",
    failed: "Falhou",
  };
  return (
    <Badge variant={variants[status] || "secondary"} className="capitalize">
      {labels[status] || status}
    </Badge>
  );
}

function ReportTypeBadge({ type }: { type: string }) {
  const labels: Record<string, string> = {
    sales: "Relatório de Vendas",
    receivables: "Contas a Receber",
    overdue: "Vencidos",
    monthly: "Resumo Mensal",
  };
  return (
    <Badge variant="outline" className="capitalize">
      {labels[type] || type}
    </Badge>
  );
}

function SummaryCard({ title, value, subtitle, icon: Icon }: { 
  title: string; 
  value: string; 
  subtitle?: string;
  icon: typeof DollarSign;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold font-mono">{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="h-10 w-10 rounded-md bg-primary/10 text-primary flex items-center justify-center">
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function RevenueTrendChart({ data }: { data: Analytics['revenueByMonth'] }) {
  const chartData = data.map(item => ({
    ...item,
    monthLabel: format(new Date(item.month + '-01'), 'MMM'),
  }));

  return (
    <Card data-testid="card-revenue-trend">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-medium flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Tendência de Receita (12 Meses)
        </CardTitle>
        <CardDescription>Receita total e tendências de cobrança ao longo do tempo</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]" data-testid="chart-revenue-trend">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="monthLabel" tick={{ fontSize: 12 }} className="text-muted-foreground" />
              <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(value: number) => [`R$${value.toLocaleString('pt-BR')}`, '']}
                labelFormatter={(label) => `Mês: ${label}`}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Line type="monotone" dataKey="total" stroke="hsl(var(--chart-1))" strokeWidth={2} name="Total" />
              <Line type="monotone" dataKey="paid" stroke="hsl(var(--chart-2))" strokeWidth={2} name="Pago" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function InvoiceStatusChart({ data }: { data: Analytics['statusBreakdown'] }) {
  const chartData = [
    { name: 'Aberto', value: data.open, color: 'hsl(var(--chart-3))' },
    { name: 'Pendente', value: data.pending, color: 'hsl(var(--chart-4))' },
    { name: 'Pago', value: data.paid, color: 'hsl(var(--chart-2))' },
    { name: 'Atrasado', value: data.overdue, color: 'hsl(var(--chart-5))' },
  ].filter(item => item.value > 0);

  return (
    <Card data-testid="card-status-breakdown">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-medium flex items-center gap-2">
          <PieChart className="h-5 w-5" />
          Status das Faturas
        </CardTitle>
        <CardDescription>Distribuição por status de fatura</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[250px]" data-testid="chart-status-breakdown">
          <ResponsiveContainer width="100%" height="100%">
            <RechartsPieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                labelLine={false}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Legend />
            </RechartsPieChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function TopBuyersTable({ data }: { data: Analytics['buyerActivity'] }) {
  return (
    <Card data-testid="card-top-buyers">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-medium flex items-center gap-2">
          <Users className="h-5 w-5" />
          Principais Clientes por Receita
        </CardTitle>
        <CardDescription>Seus clientes de maior valor</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">Cliente</TableHead>
              <TableHead className="text-xs text-right">Faturas</TableHead>
              <TableHead className="text-xs text-right">Total</TableHead>
              <TableHead className="text-xs text-right">Pago</TableHead>
              <TableHead className="text-xs text-right">Pendente</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  Nenhuma atividade de cliente ainda
                </TableCell>
              </TableRow>
            ) : (
              data.slice(0, 5).map((buyer) => (
                <TableRow key={buyer.id}>
                  <TableCell className="font-medium">{buyer.name}</TableCell>
                  <TableCell className="text-right font-mono">{buyer.invoiceCount}</TableCell>
                  <TableCell className="text-right font-mono">
                    R${buyer.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-right font-mono text-chart-2">
                    R${buyer.paidAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-right font-mono text-chart-4">
                    R${buyer.pendingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function MonthlyRevenueChart({ data }: { data: Analytics['revenueByMonth'] }) {
  const chartData = data.slice(-6).map(item => ({
    ...item,
    monthLabel: format(new Date(item.month + '-01'), 'MMM'),
  }));

  return (
    <Card data-testid="card-monthly-revenue">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-medium flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          Receita Mensal Detalhada
        </CardTitle>
        <CardDescription>Receita paga vs pendente por mês</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[250px]" data-testid="chart-monthly-revenue">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="monthLabel" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(value: number) => [`R$${value.toLocaleString('pt-BR')}`, '']}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="paid" stackId="a" fill="hsl(var(--chart-2))" name="Pago" radius={[0, 0, 0, 0]} />
              <Bar dataKey="pending" stackId="a" fill="hsl(var(--chart-4))" name="Pendente" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Reports() {
  const { toast } = useToast();
  const { isSuperAdmin } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("analytics");

  const { data: reports, isLoading: reportsLoading } = useQuery<Report[]>({
    queryKey: ["/api/reports"],
  });

  const { data: analytics, isLoading: analyticsLoading } = useQuery<Analytics>({
    queryKey: ["/api/analytics"],
  });

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: {
      type: "",
      period: format(new Date(), "yyyy-MM"),
      title: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: ReportFormValues) => {
      return apiRequest("/api/reports", "POST", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      toast({ title: "Relatório gerado com sucesso" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Falha ao gerar relatório", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/reports/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      toast({ title: "Relatório excluído com sucesso" });
    },
    onError: () => {
      toast({ title: "Falha ao excluir relatório", variant: "destructive" });
    },
  });

  const onSubmit = (data: ReportFormValues) => {
    createMutation.mutate(data);
  };

  const handleTypeChange = (type: string) => {
    const typeLabels: Record<string, string> = {
      sales: "Relatório de Vendas",
      receivables: "Relatório de Contas a Receber",
      overdue: "Relatório de Vencidos",
      monthly: "Resumo Mensal",
    };
    form.setValue("type", type);
    form.setValue("title", `${typeLabels[type] || type} - ${format(new Date(), "MMMM yyyy")}`);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-reports-title">
            Relatórios e Análises
          </h1>
          <p className="text-muted-foreground mt-1">
            Visualize análises e gere relatórios empresariais
          </p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} data-testid="button-generate-report">
          <Plus className="h-4 w-4 mr-2" />
          Gerar Relatório
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="analytics" data-testid="tab-analytics">Análises</TabsTrigger>
          <TabsTrigger value="reports" data-testid="tab-reports">Histórico de Relatórios</TabsTrigger>
        </TabsList>

        <TabsContent value="analytics" className="space-y-6">
          {analyticsLoading ? (
            <div className="grid gap-4 md:grid-cols-4">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : analytics ? (
            <>
              <div className="grid gap-4 md:grid-cols-4">
                <SummaryCard
                  title="Receita Total"
                  value={`R$${analytics.summary.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                  subtitle={`${analytics.summary.totalInvoices} faturas`}
                  icon={DollarSign}
                />
                <SummaryCard
                  title="Recebido"
                  value={`R$${analytics.summary.paidRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                  subtitle={`${analytics.summary.collectionRate}% taxa de recebimento`}
                  icon={TrendingUp}
                />
                <SummaryCard
                  title="Em Aberto"
                  value={`R$${analytics.summary.outstandingRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                  subtitle="Pendente de cobrança"
                  icon={BarChart3}
                />
                <SummaryCard
                  title="Clientes Ativos"
                  value={analytics.summary.totalBuyers.toString()}
                  subtitle="Com faturas"
                  icon={Users}
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <RevenueTrendChart data={analytics.revenueByMonth} />
                <InvoiceStatusChart data={analytics.statusBreakdown} />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <MonthlyRevenueChart data={analytics.revenueByMonth} />
                <TopBuyersTable data={analytics.buyerActivity} />
              </div>
            </>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">Nenhum dado de análise ainda</h3>
                <p className="text-sm text-muted-foreground">
                  Crie algumas faturas para ver suas análises
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardContent className="p-0">
              {reportsLoading ? (
                <div className="p-6 space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : !reports?.length ? (
                <div className="text-center py-12">
                  <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">Nenhum relatório gerado</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Gere seu primeiro relatório para acompanhar suas métricas de negócio
                  </p>
                  <Button onClick={() => setIsDialogOpen(true)} data-testid="button-generate-first-report">
                    <Plus className="h-4 w-4 mr-2" />
                    Gerar Relatório
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Título
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Tipo
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Período
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Status
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Gerado em
                      </TableHead>
                      <TableHead className="w-20"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reports.map((report) => (
                      <TableRow key={report.id} data-testid={`row-report-${report.id}`}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{report.title}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <ReportTypeBadge type={report.type} />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            {report.period}
                          </div>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={report.status || "generated"} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {report.createdAt ? format(new Date(report.createdAt), "MMM d, yyyy") : "-"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {report.fileUrl && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => window.open(report.fileUrl || "", "_blank")}
                                data-testid={`button-download-report-${report.id}`}
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                            )}
                            {isSuperAdmin && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteMutation.mutate(report.id)}
                                className="text-destructive"
                                data-testid={`button-delete-report-${report.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gerar Relatório</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo de Relatório</FormLabel>
                    <Select onValueChange={handleTypeChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-report-type">
                          <SelectValue placeholder="Selecione o tipo de relatório" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="sales">Relatório de Vendas</SelectItem>
                        <SelectItem value="receivables">Relatório de Contas a Receber</SelectItem>
                        <SelectItem value="overdue">Relatório de Vencidos</SelectItem>
                        <SelectItem value="monthly">Resumo Mensal</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="period"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Período</FormLabel>
                    <FormControl>
                      <Input type="month" {...field} data-testid="input-report-period" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Título</FormLabel>
                    <FormControl>
                      <Input placeholder="Título do relatório" {...field} data-testid="input-report-title" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  data-testid="button-submit-report"
                >
                  {createMutation.isPending ? "Gerando..." : "Gerar"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
