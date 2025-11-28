import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Link } from "wouter";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  FileText,
  DollarSign,
  Calendar,
  AlertTriangle,
  Send,
  Building2,
  Download,
  Bell,
} from "lucide-react";
import { format } from "date-fns";
import type { Buyer, Client, InvoiceWithBuyer, InvoiceWithClient, Plan, Office } from "@shared/schema";

const officeInvoiceFormSchema = z.object({
  buyerId: z.string().min(1, "Cliente é obrigatório"),
  invoiceNumber: z.string().min(1, "Número da fatura é obrigatório"),
  total: z.string().min(1, "Valor total é obrigatório"),
  status: z.enum(["open", "pending", "paid", "overdue"]),
  issueDate: z.string().min(1, "Data de emissão é obrigatória"),
  dueDate: z.string().optional(),
  notes: z.string().optional(),
});

const legacyInvoiceFormSchema = z.object({
  clientId: z.string().min(1, "Cliente é obrigatório"),
  invoiceNumber: z.string().min(1, "Número da fatura é obrigatório"),
  amount: z.string().min(1, "Valor é obrigatório"),
  status: z.enum(["pending", "paid", "overdue"]),
  issueDate: z.string().min(1, "Data de emissão é obrigatória"),
  dueDate: z.string().optional(),
  description: z.string().optional(),
});

type OfficeInvoiceFormData = z.infer<typeof officeInvoiceFormSchema>;
type LegacyInvoiceFormData = z.infer<typeof legacyInvoiceFormSchema>;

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

function OfficeInvoicesView() {
  const { toast } = useToast();
  const { office, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceWithBuyer | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<InvoiceWithBuyer | null>(null);

  const form = useForm<OfficeInvoiceFormData>({
    resolver: zodResolver(officeInvoiceFormSchema),
    defaultValues: {
      buyerId: "",
      invoiceNumber: "",
      total: "",
      status: "open",
      issueDate: format(new Date(), "yyyy-MM-dd"),
      dueDate: "",
      notes: "",
    },
  });

  const { data: invoices, isLoading } = useQuery<InvoiceWithBuyer[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: buyers } = useQuery<Buyer[]>({
    queryKey: ["/api/buyers"],
  });

  const { data: plans } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const currentPlan = plans?.find((p) => p.id === office?.planId);
  const usedInvoices = office?.invoicesUsedThisMonth ?? 0;
  const limitInvoices = office?.monthlyInvoiceLimit ?? currentPlan?.monthlyLimit ?? 50;
  const isAtLimit = limitInvoices !== -1 && usedInvoices >= limitInvoices;

  const createMutation = useMutation({
    mutationFn: async (data: OfficeInvoiceFormData) => {
      return apiRequest("/api/invoices", "POST", {
        ...data,
        issueDate: new Date(data.issueDate).toISOString(),
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/office-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Fatura criada com sucesso" });
      handleCloseForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao criar fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: OfficeInvoiceFormData }) => {
      return apiRequest(`/api/invoices/${id}`, "PATCH", {
        ...data,
        issueDate: new Date(data.issueDate).toISOString(),
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/office-stats"] });
      toast({ title: "Fatura atualizada com sucesso" });
      handleCloseForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao atualizar fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/invoices/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/office-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Fatura excluída com sucesso" });
      setDeletingInvoice(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao excluir fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/invoices/${id}/send`, "POST");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({ title: "Fatura enviada com sucesso" });
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao enviar fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const reminderMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("/api/notifications/send-reminder", "POST", { invoiceId: id });
    },
    onSuccess: (data: { message: string; type: string }) => {
      toast({ 
        title: data.type === "overdue" ? "Aviso de atraso enviado" : "Lembrete enviado",
        description: "O cliente receberá uma notificação por email."
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao enviar lembrete",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleOpenForm = (invoice?: InvoiceWithBuyer) => {
    if (invoice) {
      setEditingInvoice(invoice);
      form.reset({
        buyerId: invoice.buyerId || "",
        invoiceNumber: invoice.invoiceNumber,
        total: invoice.total || "0",
        status: invoice.status as "open" | "pending" | "paid" | "overdue",
        issueDate: invoice.issueDate
          ? format(new Date(invoice.issueDate), "yyyy-MM-dd")
          : "",
        dueDate: invoice.dueDate
          ? format(new Date(invoice.dueDate), "yyyy-MM-dd")
          : "",
        notes: invoice.notes || "",
      });
    } else {
      setEditingInvoice(null);
      const nextNumber = `INV-${String((invoices?.length ?? 0) + 1).padStart(4, "0")}`;
      form.reset({
        buyerId: "",
        invoiceNumber: nextNumber,
        total: "",
        status: "open",
        issueDate: format(new Date(), "yyyy-MM-dd"),
        dueDate: "",
        notes: "",
      });
    }
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingInvoice(null);
    form.reset();
  };

  const onSubmit = (data: OfficeInvoiceFormData) => {
    if (editingInvoice) {
      updateMutation.mutate({ id: editingInvoice.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const filteredInvoices = invoices?.filter((invoice) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      invoice.invoiceNumber.toLowerCase().includes(query) ||
      invoice.buyer?.name?.toLowerCase().includes(query);
    const matchesStatus =
      statusFilter === "all" || invoice.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-invoices-title">
            Faturas
          </h1>
          <p className="text-muted-foreground mt-1">
            Crie e gerencie suas faturas
          </p>
        </div>
        <Button
          onClick={() => handleOpenForm()}
          disabled={isAtLimit && !editingInvoice}
          data-testid="button-create-invoice"
        >
          <Plus className="h-4 w-4 mr-2" />
          Criar Fatura
        </Button>
      </div>

      {isAtLimit && (
        <Card className="border-destructive bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-4">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">Limite mensal de faturas atingido</p>
              <p className="text-sm text-muted-foreground">
                Você usou todas as {limitInvoices} faturas deste mês. Entre em contato
                com seu administrador para fazer upgrade do plano.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {!buyers?.length && !isLoading && (
        <Card className="border-chart-4 bg-chart-4/5">
          <CardContent className="p-4 flex items-center gap-4">
            <AlertTriangle className="h-5 w-5 text-chart-4 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">Nenhum cliente ainda</p>
              <p className="text-sm text-muted-foreground">
                Você precisa adicionar pelo menos um cliente antes de criar faturas.
              </p>
            </div>
            <Link href="/buyers">
              <Button variant="outline" size="sm" data-testid="button-add-buyer-first">
                Adicionar Cliente
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar faturas..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-invoices"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40" data-testid="select-status-filter">
            <SelectValue placeholder="Todos os status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os Status</SelectItem>
            <SelectItem value="open">Aberto</SelectItem>
            <SelectItem value="pending">Pendente</SelectItem>
            <SelectItem value="paid">Pago</SelectItem>
            <SelectItem value="overdue">Atrasado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium">
            Suas Faturas ({filteredInvoices?.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : !filteredInvoices?.length ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-1">Nenhuma fatura encontrada</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {searchQuery || statusFilter !== "all"
                  ? "Tente ajustar seus filtros"
                  : "Comece criando sua primeira fatura"}
              </p>
              {!searchQuery && statusFilter === "all" && buyers?.length ? (
                <Button
                  onClick={() => handleOpenForm()}
                  disabled={isAtLimit}
                  data-testid="button-create-first-invoice"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Criar Fatura
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Fatura #
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Cliente
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">
                      Total
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Status
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Emissão
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Vencimento
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">
                      Ações
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.map((invoice) => (
                    <TableRow
                      key={invoice.id}
                      className="hover-elevate"
                      data-testid={`row-invoice-${invoice.id}`}
                    >
                      <TableCell className="font-mono font-medium">
                        {invoice.invoiceNumber}
                      </TableCell>
                      <TableCell>{invoice.buyer?.name ?? "Desconhecido"}</TableCell>
                      <TableCell className="text-right font-mono">
                        ${parseFloat(invoice.total || "0").toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                        })}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={invoice.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {invoice.issueDate
                          ? format(new Date(invoice.issueDate), "MMM d, yyyy")
                          : "-"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {invoice.dueDate
                          ? format(new Date(invoice.dueDate), "MMM d, yyyy")
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => window.open(`/api/invoices/${invoice.id}/pdf`, '_blank')}
                            data-testid={`button-download-invoice-${invoice.id}`}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          {invoice.status === "open" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => sendMutation.mutate(invoice.id)}
                              disabled={sendMutation.isPending}
                              data-testid={`button-send-invoice-${invoice.id}`}
                            >
                              <Send className="h-4 w-4" />
                            </Button>
                          )}
                          {(invoice.status === "pending" || invoice.status === "overdue") && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => reminderMutation.mutate(invoice.id)}
                              disabled={reminderMutation.isPending}
                              title="Send payment reminder"
                              data-testid={`button-remind-invoice-${invoice.id}`}
                            >
                              <Bell className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenForm(invoice)}
                            data-testid={`button-edit-invoice-${invoice.id}`}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeletingInvoice(invoice)}
                            data-testid={`button-delete-invoice-${invoice.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingInvoice ? "Editar Fatura" : "Nova Fatura"}
            </DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="buyerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cliente *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-buyer">
                          <SelectValue placeholder="Selecione um cliente" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {buyers?.map((buyer) => (
                          <SelectItem key={buyer.id} value={buyer.id}>
                            {buyer.name}
                            {buyer.company && ` (${buyer.company})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="invoiceNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número da Fatura *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="FAT-0001"
                            className="pl-9 font-mono"
                            data-testid="input-invoice-number"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="total"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Valor Total *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0,00"
                            className="pl-9 font-mono"
                            data-testid="input-total"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-status">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="open">Aberto</SelectItem>
                        <SelectItem value="pending">Pendente</SelectItem>
                        <SelectItem value="paid">Pago</SelectItem>
                        <SelectItem value="overdue">Atrasado</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="issueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data de Emissão *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="date"
                            className="pl-9"
                            data-testid="input-issue-date"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data de Vencimento</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="date"
                            className="pl-9"
                            data-testid="input-due-date"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Observações</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Observações adicionais..."
                        className="resize-none"
                        data-testid="input-notes"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseForm}
                  data-testid="button-cancel"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  data-testid="button-submit-invoice"
                >
                  {isPending
                    ? "Salvando..."
                    : editingInvoice
                    ? "Atualizar Fatura"
                    : "Criar Fatura"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingInvoice} onOpenChange={() => setDeletingInvoice(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Fatura</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a fatura "{deletingInvoice?.invoiceNumber}"?
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingInvoice && deleteMutation.mutate(deletingInvoice.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SuperAdminInvoicesView() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: invoices, isLoading } = useQuery<(InvoiceWithBuyer & { office?: Office })[]>({
    queryKey: ["/api/invoices"],
  });

  const filteredInvoices = invoices?.filter((invoice) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      invoice.invoiceNumber.toLowerCase().includes(query) ||
      invoice.buyer?.name?.toLowerCase().includes(query) ||
      (invoice as any).office?.name?.toLowerCase().includes(query);
    const matchesStatus =
      statusFilter === "all" || invoice.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-invoices-title">
            Todas as Faturas
          </h1>
          <p className="text-muted-foreground mt-1">
            Visualize todas as faturas de todos os escritórios
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar faturas..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-invoices"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40" data-testid="select-status-filter">
            <SelectValue placeholder="Todos os status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os Status</SelectItem>
            <SelectItem value="open">Aberto</SelectItem>
            <SelectItem value="pending">Pendente</SelectItem>
            <SelectItem value="paid">Pago</SelectItem>
            <SelectItem value="overdue">Atrasado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium">
            Todas as Faturas ({filteredInvoices?.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : !filteredInvoices?.length ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-1">Nenhuma fatura encontrada</h3>
              <p className="text-sm text-muted-foreground">
                {searchQuery || statusFilter !== "all"
                  ? "Tente ajustar seus filtros"
                  : "Nenhuma fatura foi criada ainda"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Fatura #
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Escritório
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Cliente
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">
                      Total
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Status
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Emissão
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Vencimento
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.map((invoice) => (
                    <TableRow
                      key={invoice.id}
                      className="hover-elevate"
                      data-testid={`row-invoice-${invoice.id}`}
                    >
                      <TableCell className="font-mono font-medium">
                        {invoice.invoiceNumber}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Building2 className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm">
                            {(invoice as any).office?.name ?? "Desconhecido"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>{invoice.buyer?.name ?? "Desconhecido"}</TableCell>
                      <TableCell className="text-right font-mono">
                        ${parseFloat(invoice.total || "0").toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                        })}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={invoice.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {invoice.issueDate
                          ? format(new Date(invoice.issueDate), "MMM d, yyyy")
                          : "-"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {invoice.dueDate
                          ? format(new Date(invoice.dueDate), "MMM d, yyyy")
                          : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function LegacyInvoicesView() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceWithClient | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<InvoiceWithClient | null>(null);

  const form = useForm<LegacyInvoiceFormData>({
    resolver: zodResolver(legacyInvoiceFormSchema),
    defaultValues: {
      clientId: "",
      invoiceNumber: "",
      amount: "",
      status: "pending",
      issueDate: format(new Date(), "yyyy-MM-dd"),
      dueDate: "",
      description: "",
    },
  });

  const { data: invoices, isLoading } = useQuery<InvoiceWithClient[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: plans } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const currentPlan = plans?.find((p) => p.id === user?.planId);
  const usedInvoices = user?.invoicesUsedThisMonth ?? 0;
  const limitInvoices = currentPlan?.monthlyLimit ?? 50;
  const isAtLimit = limitInvoices !== -1 && usedInvoices >= limitInvoices;

  const createMutation = useMutation({
    mutationFn: async (data: LegacyInvoiceFormData) => {
      return apiRequest("/api/invoices", "POST", {
        ...data,
        issueDate: new Date(data.issueDate).toISOString(),
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Fatura criada com sucesso" });
      handleCloseForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao criar fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: LegacyInvoiceFormData }) => {
      return apiRequest(`/api/invoices/${id}`, "PATCH", {
        ...data,
        issueDate: new Date(data.issueDate).toISOString(),
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Fatura atualizada com sucesso" });
      handleCloseForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao atualizar fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/invoices/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Fatura excluída com sucesso" });
      setDeletingInvoice(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao excluir fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleOpenForm = (invoice?: InvoiceWithClient) => {
    if (invoice) {
      setEditingInvoice(invoice);
      form.reset({
        clientId: invoice.client?.id || "",
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.total || "0",
        status: invoice.status as "pending" | "paid" | "overdue",
        issueDate: invoice.issueDate
          ? format(new Date(invoice.issueDate), "yyyy-MM-dd")
          : "",
        dueDate: invoice.dueDate
          ? format(new Date(invoice.dueDate), "yyyy-MM-dd")
          : "",
        description: invoice.notes || "",
      });
    } else {
      setEditingInvoice(null);
      const nextNumber = `FAT-${String((invoices?.length ?? 0) + 1).padStart(4, "0")}`;
      form.reset({
        clientId: "",
        invoiceNumber: nextNumber,
        amount: "",
        status: "pending",
        issueDate: format(new Date(), "yyyy-MM-dd"),
        dueDate: "",
        description: "",
      });
    }
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingInvoice(null);
    form.reset();
  };

  const onSubmit = (data: LegacyInvoiceFormData) => {
    if (editingInvoice) {
      updateMutation.mutate({ id: editingInvoice.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const filteredInvoices = invoices?.filter((invoice) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      invoice.invoiceNumber.toLowerCase().includes(query) ||
      invoice.client?.name?.toLowerCase().includes(query);
    const matchesStatus =
      statusFilter === "all" || invoice.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-invoices-title">
            Faturas
          </h1>
          <p className="text-muted-foreground mt-1">
            Crie e gerencie suas faturas
          </p>
        </div>
        <Button
          onClick={() => handleOpenForm()}
          disabled={isAtLimit && !editingInvoice}
          data-testid="button-create-invoice"
        >
          <Plus className="h-4 w-4 mr-2" />
          Criar Fatura
        </Button>
      </div>

      {isAtLimit && (
        <Card className="border-destructive bg-destructive/5">
          <CardContent className="p-4 flex items-center gap-4">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">Limite mensal de faturas atingido</p>
              <p className="text-sm text-muted-foreground">
                Você usou todas as {limitInvoices} faturas deste mês. Faça upgrade
                do seu plano para criar mais faturas.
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

      {!clients?.length && !isLoading && (
        <Card className="border-chart-4 bg-chart-4/5">
          <CardContent className="p-4 flex items-center gap-4">
            <AlertTriangle className="h-5 w-5 text-chart-4 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium">Nenhum cliente ainda</p>
              <p className="text-sm text-muted-foreground">
                Você precisa adicionar pelo menos um cliente antes de criar faturas.
              </p>
            </div>
            <Link href="/clients">
              <Button variant="outline" size="sm" data-testid="button-add-client-first">
                Adicionar Cliente
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar faturas..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-invoices"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40" data-testid="select-status-filter">
            <SelectValue placeholder="Todos os status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os Status</SelectItem>
            <SelectItem value="pending">Pendente</SelectItem>
            <SelectItem value="paid">Pago</SelectItem>
            <SelectItem value="overdue">Atrasado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium">
            Todas as Faturas ({filteredInvoices?.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : !filteredInvoices?.length ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-1">Nenhuma fatura encontrada</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {searchQuery || statusFilter !== "all"
                  ? "Tente ajustar seus filtros"
                  : "Comece criando sua primeira fatura"}
              </p>
              {!searchQuery && statusFilter === "all" && clients?.length ? (
                <Button
                  onClick={() => handleOpenForm()}
                  disabled={isAtLimit}
                  data-testid="button-create-first-invoice"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Criar Fatura
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Fatura #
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
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Emissão
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide">
                      Vencimento
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">
                      Ações
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.map((invoice) => (
                    <TableRow
                      key={invoice.id}
                      className="hover-elevate"
                      data-testid={`row-invoice-${invoice.id}`}
                    >
                      <TableCell className="font-mono font-medium">
                        {invoice.invoiceNumber}
                      </TableCell>
                      <TableCell>{invoice.client?.name ?? "Desconhecido"}</TableCell>
                      <TableCell className="text-right font-mono">
                        ${parseFloat(invoice.total || "0").toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                        })}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={invoice.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {invoice.issueDate
                          ? format(new Date(invoice.issueDate), "MMM d, yyyy")
                          : "-"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {invoice.dueDate
                          ? format(new Date(invoice.dueDate), "MMM d, yyyy")
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenForm(invoice)}
                            data-testid={`button-edit-invoice-${invoice.id}`}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeletingInvoice(invoice)}
                            data-testid={`button-delete-invoice-${invoice.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingInvoice ? "Editar Fatura" : "Nova Fatura"}
            </DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="clientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cliente *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-client">
                          <SelectValue placeholder="Selecione um cliente" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {clients?.map((client) => (
                          <SelectItem key={client.id} value={client.id}>
                            {client.name}
                            {client.company && ` (${client.company})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="invoiceNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Número da Fatura *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="FAT-0001"
                            className="pl-9 font-mono"
                            data-testid="input-invoice-number"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Valor *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0,00"
                            className="pl-9 font-mono"
                            data-testid="input-amount"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-status">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="pending">Pendente</SelectItem>
                        <SelectItem value="paid">Pago</SelectItem>
                        <SelectItem value="overdue">Atrasado</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="issueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data de Emissão *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="date"
                            className="pl-9"
                            data-testid="input-issue-date"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data de Vencimento</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="date"
                            className="pl-9"
                            data-testid="input-due-date"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Descrição</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Descrição da fatura..."
                        className="resize-none"
                        data-testid="input-description"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseForm}
                  data-testid="button-cancel"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  data-testid="button-submit-invoice"
                >
                  {isPending
                    ? "Salvando..."
                    : editingInvoice
                    ? "Atualizar Fatura"
                    : "Criar Fatura"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingInvoice} onOpenChange={() => setDeletingInvoice(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Fatura</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a fatura "{deletingInvoice?.invoiceNumber}"?
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingInvoice && deleteMutation.mutate(deletingInvoice.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function Invoices() {
  const { isSuperAdmin, isOfficeUser } = useAuth();

  if (isSuperAdmin) {
    return <SuperAdminInvoicesView />;
  }

  if (isOfficeUser) {
    return <OfficeInvoicesView />;
  }

  return <LegacyInvoicesView />;
}
