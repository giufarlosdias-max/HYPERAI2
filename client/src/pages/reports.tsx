import { useState } from "react";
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
import { Input } from "@/components/ui/input";
import { BarChart3, Plus, FileText, Download, Trash2, Calendar } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import type { Report } from "@shared/schema";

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

export default function Reports() {
  const { toast } = useToast();
  const { isSuperAdmin } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: reports, isLoading } = useQuery<Report[]>({
    queryKey: ["/api/reports"],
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
            Reports
          </h1>
          <p className="text-muted-foreground mt-1">
            Generate and view historical reports
          </p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} data-testid="button-generate-report">
          <Plus className="h-4 w-4 mr-2" />
          Generate Report
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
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
