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
  type: z.string().min(1, "Report type is required"),
  period: z.string().min(1, "Period is required"),
  title: z.string().min(1, "Title is required"),
});

type ReportFormValues = z.infer<typeof reportFormSchema>;

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "secondary" | "destructive"> = {
    generated: "default",
    generating: "secondary",
    failed: "destructive",
  };
  return (
    <Badge variant={variants[status] || "secondary"} className="capitalize">
      {status}
    </Badge>
  );
}

function ReportTypeBadge({ type }: { type: string }) {
  const labels: Record<string, string> = {
    sales: "Sales Report",
    receivables: "Receivables",
    overdue: "Overdue",
    monthly: "Monthly Summary",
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
          Revenue Trend (12 Months)
        </CardTitle>
        <CardDescription>Total revenue and collection trends over time</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]" data-testid="chart-revenue-trend">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="monthLabel" tick={{ fontSize: 12 }} className="text-muted-foreground" />
              <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(value: number) => [`$${value.toLocaleString()}`, '']}
                labelFormatter={(label) => `Month: ${label}`}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Line type="monotone" dataKey="total" stroke="hsl(var(--chart-1))" strokeWidth={2} name="Total" />
              <Line type="monotone" dataKey="paid" stroke="hsl(var(--chart-2))" strokeWidth={2} name="Paid" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function InvoiceStatusChart({ data }: { data: Analytics['statusBreakdown'] }) {
  const chartData = [
    { name: 'Open', value: data.open, color: 'hsl(var(--chart-3))' },
    { name: 'Pending', value: data.pending, color: 'hsl(var(--chart-4))' },
    { name: 'Paid', value: data.paid, color: 'hsl(var(--chart-2))' },
    { name: 'Overdue', value: data.overdue, color: 'hsl(var(--chart-5))' },
  ].filter(item => item.value > 0);

  return (
    <Card data-testid="card-status-breakdown">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-medium flex items-center gap-2">
          <PieChart className="h-5 w-5" />
          Invoice Status
        </CardTitle>
        <CardDescription>Distribution by invoice status</CardDescription>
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
          Top Clients by Revenue
        </CardTitle>
        <CardDescription>Your highest-value clients</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">Client</TableHead>
              <TableHead className="text-xs text-right">Invoices</TableHead>
              <TableHead className="text-xs text-right">Total</TableHead>
              <TableHead className="text-xs text-right">Paid</TableHead>
              <TableHead className="text-xs text-right">Pending</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                  No client activity yet
                </TableCell>
              </TableRow>
            ) : (
              data.slice(0, 5).map((buyer) => (
                <TableRow key={buyer.id}>
                  <TableCell className="font-medium">{buyer.name}</TableCell>
                  <TableCell className="text-right font-mono">{buyer.invoiceCount}</TableCell>
                  <TableCell className="text-right font-mono">
                    ${buyer.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-right font-mono text-chart-2">
                    ${buyer.paidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-right font-mono text-chart-4">
                    ${buyer.pendingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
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
          Monthly Revenue Breakdown
        </CardTitle>
        <CardDescription>Paid vs pending revenue by month</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[250px]" data-testid="chart-monthly-revenue">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="monthLabel" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(value: number) => [`$${value.toLocaleString()}`, '']}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Bar dataKey="paid" stackId="a" fill="hsl(var(--chart-2))" name="Paid" radius={[0, 0, 0, 0]} />
              <Bar dataKey="pending" stackId="a" fill="hsl(var(--chart-4))" name="Pending" radius={[4, 4, 0, 0]} />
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
      toast({ title: "Report generated successfully" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Failed to generate report", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/reports/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      toast({ title: "Report deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete report", variant: "destructive" });
    },
  });

  const onSubmit = (data: ReportFormValues) => {
    createMutation.mutate(data);
  };

  const handleTypeChange = (type: string) => {
    const typeLabels: Record<string, string> = {
      sales: "Sales Report",
      receivables: "Receivables Report",
      overdue: "Overdue Report",
      monthly: "Monthly Summary",
    };
    form.setValue("type", type);
    form.setValue("title", `${typeLabels[type] || type} - ${format(new Date(), "MMMM yyyy")}`);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-reports-title">
            Reports & Analytics
          </h1>
          <p className="text-muted-foreground mt-1">
            View analytics and generate business reports
          </p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} data-testid="button-generate-report">
          <Plus className="h-4 w-4 mr-2" />
          Generate Report
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="analytics" data-testid="tab-analytics">Analytics</TabsTrigger>
          <TabsTrigger value="reports" data-testid="tab-reports">Reports History</TabsTrigger>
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
                  title="Total Revenue"
                  value={`$${analytics.summary.totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
                  subtitle={`${analytics.summary.totalInvoices} invoices`}
                  icon={DollarSign}
                />
                <SummaryCard
                  title="Collected"
                  value={`$${analytics.summary.paidRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
                  subtitle={`${analytics.summary.collectionRate}% collection rate`}
                  icon={TrendingUp}
                />
                <SummaryCard
                  title="Outstanding"
                  value={`$${analytics.summary.outstandingRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
                  subtitle="Pending collection"
                  icon={BarChart3}
                />
                <SummaryCard
                  title="Active Clients"
                  value={analytics.summary.totalBuyers.toString()}
                  subtitle="With invoices"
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
                <h3 className="text-lg font-medium mb-2">No analytics data yet</h3>
                <p className="text-sm text-muted-foreground">
                  Create some invoices to see your analytics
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
                  <h3 className="text-lg font-medium mb-2">No reports generated</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Generate your first report to track your business metrics
                  </p>
                  <Button onClick={() => setIsDialogOpen(true)} data-testid="button-generate-first-report">
                    <Plus className="h-4 w-4 mr-2" />
                    Generate Report
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Title
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Type
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Period
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Status
                      </TableHead>
                      <TableHead className="text-xs font-semibold uppercase tracking-wide">
                        Generated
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
            <DialogTitle>Generate Report</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Report Type</FormLabel>
                    <Select onValueChange={handleTypeChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-report-type">
                          <SelectValue placeholder="Select report type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="sales">Sales Report</SelectItem>
                        <SelectItem value="receivables">Receivables Report</SelectItem>
                        <SelectItem value="overdue">Overdue Report</SelectItem>
                        <SelectItem value="monthly">Monthly Summary</SelectItem>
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
                    <FormLabel>Period</FormLabel>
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
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Report title" {...field} data-testid="input-report-title" />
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
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  data-testid="button-submit-report"
                >
                  {createMutation.isPending ? "Generating..." : "Generate"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
