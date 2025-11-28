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
import { format } from "date-fns";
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

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "secondary" | "destructive"> = {
    paid: "default",
    pending: "secondary",
    overdue: "destructive",
    open: "secondary",
  };

  return (
    <Badge variant={variants[status] || "secondary"} className="capitalize">
      {status}
    </Badge>
  );
}

export default function OfficeDashboard() {
  const { user, office } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/office-stats"],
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
              Dashboard
            </h1>
            {office && (
              <Badge variant="outline">
                <Building2 className="h-3 w-3 mr-1" />
                {office.name}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ""}!
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/buyers">
            <Button variant="outline" data-testid="button-add-buyer">
              <Plus className="h-4 w-4 mr-2" />
              Add Buyer
            </Button>
          </Link>
          <Link href="/invoices">
            <Button data-testid="button-create-invoice">
              <Plus className="h-4 w-4 mr-2" />
              Create Invoice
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
                You're approaching your monthly invoice limit
              </p>
              <p className="text-sm text-muted-foreground">
                {usedInvoices} of {limitInvoices} invoices used this month.
                Contact your administrator to upgrade your plan.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Buyers"
          value={stats?.totalBuyers?.toString() ?? "0"}
          icon={Users}
          isLoading={statsLoading}
          testId="card-metric-buyers"
        />
        <MetricCard
          title="Total Invoices"
          value={stats?.totalInvoices?.toString() ?? "0"}
          subtitle={
            limitInvoices !== -1
              ? `${usedInvoices} of ${limitInvoices} this month`
              : "Unlimited"
          }
          icon={FileText}
          trend={isNearLimit ? "warning" : undefined}
          isLoading={statsLoading}
          testId="card-metric-invoices"
        />
        <MetricCard
          title="Total Sold"
          value={stats?.totalSold ?? "$0.00"}
          icon={DollarSign}
          trend="up"
          isLoading={statsLoading}
          testId="card-metric-sold"
        />
        <MetricCard
          title="Total Received"
          value={stats?.totalReceived ?? "$0.00"}
          subtitle={`To receive: ${stats?.totalToReceive ?? "$0.00"}`}
          icon={TrendingUp}
          isLoading={statsLoading}
          testId="card-metric-received"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          title="To Receive"
          value={stats?.totalToReceive ?? "$0.00"}
          subtitle="Pending payments"
          icon={TrendingUp}
          isLoading={statsLoading}
          testId="card-metric-to-receive"
        />
        <MetricCard
          title="Overdue Amount"
          value={stats?.overdueAmount ?? "$0.00"}
          subtitle={`${stats?.defaultPercentage ?? 0}% default rate`}
          icon={AlertTriangle}
          trend="warning"
          isLoading={statsLoading}
          testId="card-metric-overdue"
        />
        <MetricCard
          title="Current Plan"
          value={currentPlan?.name ?? "Starter"}
          subtitle={`$${currentPlan?.price ?? "29.00"}/month`}
          icon={FileText}
          isLoading={statsLoading}
          testId="card-metric-plan"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
            <CardTitle className="text-lg font-medium">Recent Invoices</CardTitle>
            <Link href="/invoices">
              <Button variant="ghost" size="sm" data-testid="link-view-all-invoices">
                View All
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
                <p className="text-sm text-muted-foreground">No invoices yet</p>
                <Link href="/invoices">
                  <Button variant="outline" size="sm" className="mt-3" data-testid="button-create-first-invoice">
                    Create your first invoice
                  </Button>
                </Link>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Invoice
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Buyer
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">
                      Amount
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
                        {invoice.buyer?.name ?? "Unknown"}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        ${parseFloat(invoice.total || "0").toLocaleString("en-US", {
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
            <CardTitle className="text-lg font-medium">Recent Buyers</CardTitle>
            <Link href="/buyers">
              <Button variant="ghost" size="sm" data-testid="link-view-all-buyers">
                View All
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
                <p className="text-sm text-muted-foreground">No buyers yet</p>
                <Link href="/buyers">
                  <Button variant="outline" size="sm" className="mt-3" data-testid="button-add-first-buyer">
                    Add your first buyer
                  </Button>
                </Link>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Name
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Company
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Added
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
                          ? format(new Date(buyer.createdAt), "MMM d")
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
