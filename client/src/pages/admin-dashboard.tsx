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
      {isActive ? "Active" : "Inactive"}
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
              Super Admin Dashboard
            </h1>
            <Badge variant="secondary">
              <Shield className="h-3 w-3 mr-1" />
              Admin
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ""}! Manage all offices and view system-wide metrics.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/offices">
            <Button data-testid="button-add-office">
              <Plus className="h-4 w-4 mr-2" />
              Add Office
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Offices"
          value={stats?.totalOffices?.toString() ?? "0"}
          subtitle={`${stats?.activeOffices ?? 0} active`}
          icon={Building2}
          isLoading={statsLoading}
          testId="card-metric-offices"
        />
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
          icon={FileText}
          isLoading={statsLoading}
          testId="card-metric-invoices"
        />
        <MetricCard
          title="Total Sold"
          value={stats?.totalSold ?? "$0.00"}
          subtitle={`Received: ${stats?.totalReceived ?? "$0.00"}`}
          icon={DollarSign}
          trend="up"
          isLoading={statsLoading}
          testId="card-metric-sold"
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
          title="Active Offices"
          value={stats?.activeOffices?.toString() ?? "0"}
          subtitle={`of ${stats?.totalOffices ?? 0} total`}
          icon={Building2}
          isLoading={statsLoading}
          testId="card-metric-active-offices"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-4">
          <CardTitle className="text-lg font-medium">Recent Offices</CardTitle>
          <Link href="/offices">
            <Button variant="ghost" size="sm" data-testid="link-view-all-offices">
              View All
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
              <p className="text-sm text-muted-foreground">No offices yet</p>
              <Link href="/offices">
                <Button variant="outline" size="sm" className="mt-3" data-testid="button-add-first-office">
                  Add your first office
                </Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Office
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Email
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Plan
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">
                    Invoices Used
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
                      {office.invoicesUsedThisMonth}/{office.monthlyInvoiceLimit === -1 ? "Unlimited" : office.monthlyInvoiceLimit}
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
