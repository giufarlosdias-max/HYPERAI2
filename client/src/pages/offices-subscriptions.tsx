import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  Building2, 
  Plus, 
  Search, 
  Pencil, 
  Trash2, 
  MoreHorizontal, 
  Phone, 
  User, 
  Eye, 
  EyeOff, 
  ExternalLink,
  Ban,
  CheckCircle2,
  CreditCard,
  Calendar,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import { useLocation } from "wouter";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Office, Plan, Subscription } from "@shared/schema";

const officeWithSubscriptionSchema = z.object({
  ownerName: z.string().min(1, "Nome do proprietario e obrigatorio"),
  ownerDocument: z.string().min(1, "CPF/CNPJ e obrigatorio"),
  ownerWhatsapp: z.string().min(1, "WhatsApp e obrigatorio"),
  email: z.string().email("Email valido e obrigatorio"),
  name: z.string().min(1, "Nome do escritorio e obrigatorio"),
  planId: z.string().min(1, "Selecione um plano"),
  customPrice: z.string().optional(),
});

const officeUpdateSchema = z.object({
  ownerName: z.string().min(1, "Nome do proprietario e obrigatorio"),
  ownerDocument: z.string().min(1, "CPF/CNPJ e obrigatorio"),
  ownerWhatsapp: z.string().min(1, "WhatsApp e obrigatorio"),
  email: z.string().email("Email valido e obrigatorio"),
  password: z.string().optional(),
  name: z.string().min(1, "Nome do escritorio e obrigatorio"),
});

type OfficeWithSubscriptionFormValues = z.infer<typeof officeWithSubscriptionSchema>;
type OfficeUpdateValues = z.infer<typeof officeUpdateSchema>;

const statusLabels: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  active: { label: "Ativo", variant: "default" },
  past_due: { label: "Atrasado", variant: "destructive" },
  blocked: { label: "Bloqueado", variant: "destructive" },
  cancelled: { label: "Cancelado", variant: "secondary" },
  pending_payment: { label: "Aguardando Pagamento", variant: "outline" },
};

const periodicityLabels: Record<string, string> = {
  monthly: "Mensal",
  quarterly: "Trimestral",
  biannual: "Semestral",
  yearly: "Anual",
};

function formatCurrency(value: string | number | null | undefined): string {
  if (!value) return "R$ 0,00";
  const num = typeof value === "string" ? parseFloat(value) : value;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(num);
}

export default function OfficesSubscriptions() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOffice, setEditingOffice] = useState<Office | null>(null);
  const [deletingOffice, setDeletingOffice] = useState<Office | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [blockDialogId, setBlockDialogId] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);

  const { data: offices, isLoading: officesLoading } = useQuery<Office[]>({
    queryKey: ["/api/offices"],
  });

  const { data: plans = [] } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const { data: subscriptions = [] } = useQuery<Subscription[]>({
    queryKey: ["/api/subscriptions"],
  });

  const form = useForm<OfficeWithSubscriptionFormValues>({
    resolver: zodResolver(officeWithSubscriptionSchema),
    defaultValues: {
      ownerName: "",
      ownerDocument: "",
      ownerWhatsapp: "",
      email: "",
      name: "",
      planId: "",
      customPrice: "",
    },
  });

  const editForm = useForm<OfficeUpdateValues>({
    resolver: zodResolver(officeUpdateSchema),
    defaultValues: {
      ownerName: "",
      ownerDocument: "",
      ownerWhatsapp: "",
      email: "",
      password: "",
      name: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: OfficeWithSubscriptionFormValues) => {
      return apiRequest("/api/offices-with-subscription", "POST", {
        ownerName: data.ownerName,
        ownerDocument: data.ownerDocument,
        ownerWhatsapp: data.ownerWhatsapp,
        email: data.email,
        name: data.name,
        planId: data.planId,
        customPrice: data.customPrice || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions"] });
      toast({ title: "Escritorio e assinatura criados com sucesso!" });
      setIsDialogOpen(false);
      form.reset();
      setSelectedPlan(null);
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao criar escritorio", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<OfficeUpdateValues> }) => {
      const updateData = { ...data };
      if (!updateData.password) {
        delete updateData.password;
      }
      return apiRequest(`/api/offices/${id}`, "PATCH", updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Escritorio atualizado com sucesso!" });
      setIsDialogOpen(false);
      setEditingOffice(null);
      editForm.reset();
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao atualizar escritorio", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/offices/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions"] });
      toast({ title: "Escritorio excluido com sucesso!" });
      setDeletingOffice(null);
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao excluir escritorio", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const enterOfficeMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/offices/${id}/enter`, "POST");
    },
    onSuccess: () => {
      toast({ title: "Entrando no escritorio..." });
      setLocation("/office-panel");
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao entrar no escritorio", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const blockMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      return apiRequest(`/api/subscriptions/${id}/block`, "POST", { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Assinatura bloqueada!" });
      setBlockDialogId(null);
      setBlockReason("");
    },
    onError: () => {
      toast({ title: "Erro ao bloquear", variant: "destructive" });
    },
  });

  const unblockMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/subscriptions/${id}/unblock`, "POST");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Assinatura desbloqueada!" });
    },
    onError: () => {
      toast({ title: "Erro ao desbloquear", variant: "destructive" });
    },
  });

  const confirmPaymentMutation = useMutation({
    mutationFn: async (subscriptionId: string) => {
      return apiRequest(`/api/subscriptions/${subscriptionId}/confirm-payment`, "POST");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Pagamento confirmado! Login liberado." });
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao confirmar pagamento", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const handleOpenDialog = (office?: Office) => {
    if (office) {
      setEditingOffice(office);
      editForm.reset({
        ownerName: office.ownerName || "",
        ownerDocument: office.ownerDocument || "",
        ownerWhatsapp: office.ownerWhatsapp || "",
        email: office.email,
        password: "",
        name: office.name,
      });
    } else {
      setEditingOffice(null);
      form.reset({
        ownerName: "",
        ownerDocument: "",
        ownerWhatsapp: "",
        email: "",
        name: "",
        planId: "",
        customPrice: "",
      });
      setSelectedPlan(null);
    }
    setShowPassword(false);
    setIsDialogOpen(true);
  };

  const onSubmitNew = (data: OfficeWithSubscriptionFormValues) => {
    createMutation.mutate(data);
  };

  const onSubmitEdit = (data: OfficeUpdateValues) => {
    if (editingOffice) {
      updateMutation.mutate({ id: editingOffice.id, data });
    }
  };

  const getSubscriptionForOffice = (officeId: string) => {
    return subscriptions.find(sub => sub.officeId === officeId && sub.status !== 'cancelled');
  };

  const getPlan = (planId: string) => plans.find(p => p.id === planId);

  const handlePlanChange = (planId: string) => {
    const plan = plans.find(p => p.id === planId);
    setSelectedPlan(plan || null);
    form.setValue("planId", planId);
    if (plan) {
      form.setValue("customPrice", plan.price);
    }
  };

  const filteredOffices = offices?.filter(
    (office) =>
      office.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      office.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (office.ownerName?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)
  );

  const activeCount = subscriptions.filter(s => s.status === 'active').length;
  const blockedCount = subscriptions.filter(s => s.status === 'blocked').length;
  const pendingCount = subscriptions.filter(s => s.status === 'pending_payment').length;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-offices-title">
            Escritorios e Assinaturas
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerencie escritorios e suas assinaturas de planos
          </p>
        </div>
        <Button onClick={() => handleOpenDialog()} data-testid="button-add-office">
          <Plus className="h-4 w-4 mr-2" />
          Novo Escritorio
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              <div>
                <p className="text-2xl font-bold">{offices?.length || 0}</p>
                <p className="text-sm text-muted-foreground">Total</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              <div>
                <p className="text-2xl font-bold">{activeCount}</p>
                <p className="text-sm text-muted-foreground">Ativos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <div>
                <p className="text-2xl font-bold">{pendingCount}</p>
                <p className="text-sm text-muted-foreground">Aguardando Pagamento</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-red-500" />
              <div>
                <p className="text-2xl font-bold">{blockedCount}</p>
                <p className="text-sm text-muted-foreground">Bloqueados</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar escritorios..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-offices"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {officesLoading ? (
            <div className="p-6 space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !filteredOffices?.length ? (
            <div className="text-center py-12">
              <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Nenhum escritorio encontrado</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {searchQuery
                  ? "Nenhum escritorio corresponde a sua busca"
                  : "Comece adicionando seu primeiro escritorio com assinatura"}
              </p>
              {!searchQuery && (
                <Button onClick={() => handleOpenDialog()} data-testid="button-add-first-office">
                  <Plus className="h-4 w-4 mr-2" />
                  Novo Escritorio
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Escritorio
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Proprietario
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Plano / Valor
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Status
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Proxima Cobranca
                  </TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOffices.map((office) => {
                  const subscription = getSubscriptionForOffice(office.id);
                  const plan = subscription ? getPlan(subscription.planId) : null;
                  const status = subscription 
                    ? statusLabels[subscription.status] || statusLabels.active
                    : { label: "Sem Assinatura", variant: "secondary" as const };
                  
                  const canAccess = subscription?.status === 'active';
                  const isPendingPayment = subscription?.status === 'pending_payment';

                  return (
                    <TableRow key={office.id} data-testid={`row-office-${office.id}`}>
                      <TableCell>
                        <div className="font-medium">{office.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {office.email}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3 text-muted-foreground" />
                          <span>{office.ownerName || "-"}</span>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          <span>{office.ownerWhatsapp || "-"}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {plan ? (
                          <div>
                            <p className="font-medium">{plan.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {formatCurrency(subscription?.lastPaymentAmount || plan.price)} / {periodicityLabels[plan.periodicity || "monthly"]?.toLowerCase()}
                            </p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>
                          {status.label}
                        </Badge>
                        {subscription?.blockedReason && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {subscription.blockedReason}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {subscription?.nextBillingDate ? (
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(subscription.nextBillingDate), "dd/MM/yyyy", { locale: ptBR })}
                          </div>
                        ) : "-"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {isPendingPayment && (
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => subscription && confirmPaymentMutation.mutate(subscription.id)}
                              disabled={confirmPaymentMutation.isPending}
                              data-testid={`button-confirm-payment-${office.id}`}
                            >
                              <CreditCard className="h-4 w-4 mr-1" />
                              Confirmar Pagamento
                            </Button>
                          )}
                          {canAccess && (
                            <Button
                              size="sm"
                              onClick={() => enterOfficeMutation.mutate(office.id)}
                              disabled={enterOfficeMutation.isPending}
                              data-testid={`button-enter-office-${office.id}`}
                            >
                              <ExternalLink className="h-4 w-4 mr-1" />
                              ABRIR
                            </Button>
                          )}
                          {subscription?.status === 'blocked' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => unblockMutation.mutate(subscription.id)}
                              disabled={unblockMutation.isPending}
                              data-testid={`button-unblock-${office.id}`}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1" />
                              Desbloquear
                            </Button>
                          )}
                          {subscription?.status === 'active' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-destructive"
                              onClick={() => setBlockDialogId(subscription.id)}
                              data-testid={`button-block-${office.id}`}
                            >
                              <Ban className="h-4 w-4 mr-1" />
                              Bloquear
                            </Button>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" data-testid={`button-office-menu-${office.id}`}>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleOpenDialog(office)}>
                                <Pencil className="h-4 w-4 mr-2" />
                                Editar
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => setDeletingOffice(office)}
                                className="text-destructive"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Excluir
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingOffice ? "Editar Escritorio" : "Novo Escritorio com Assinatura"}</DialogTitle>
            <DialogDescription>
              {editingOffice 
                ? "Atualize as informacoes do escritorio."
                : "Preencha os dados do escritorio e escolha um plano. O acesso sera liberado apos confirmacao do pagamento."}
            </DialogDescription>
          </DialogHeader>
          
          {editingOffice ? (
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit(onSubmitEdit)} className="space-y-4">
                <FormField
                  control={editForm.control}
                  name="ownerName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome do Proprietario</FormLabel>
                      <FormControl>
                        <Input placeholder="Joao da Silva" {...field} data-testid="input-owner-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={editForm.control}
                    name="ownerDocument"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>CPF/CNPJ</FormLabel>
                        <FormControl>
                          <Input placeholder="000.000.000-00" {...field} data-testid="input-owner-document" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="ownerWhatsapp"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>WhatsApp</FormLabel>
                        <FormControl>
                          <Input placeholder="(11) 99999-9999" {...field} data-testid="input-owner-whatsapp" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={editForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input placeholder="contato@empresa.com" type="email" {...field} data-testid="input-office-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Nova Senha <span className="text-muted-foreground text-xs">(deixe em branco para manter)</span>
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input 
                            placeholder="******"
                            type={showPassword ? "text" : "password"} 
                            {...field} 
                            data-testid="input-office-password" 
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute right-0 top-0 h-full px-3"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome do Escritorio</FormLabel>
                      <FormControl>
                        <Input placeholder="Empresa LTDA" {...field} data-testid="input-office-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={updateMutation.isPending} data-testid="button-submit-office">
                    {updateMutation.isPending ? "Salvando..." : "Atualizar"}
                  </Button>
                </div>
              </form>
            </Form>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmitNew)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="ownerName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome do Proprietario</FormLabel>
                      <FormControl>
                        <Input placeholder="Joao da Silva" {...field} data-testid="input-owner-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="ownerDocument"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>CPF/CNPJ</FormLabel>
                        <FormControl>
                          <Input placeholder="000.000.000-00" {...field} data-testid="input-owner-document" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="ownerWhatsapp"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>WhatsApp</FormLabel>
                        <FormControl>
                          <Input placeholder="(11) 99999-9999" {...field} data-testid="input-owner-whatsapp" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input placeholder="contato@empresa.com" type="email" {...field} data-testid="input-office-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome do Escritorio</FormLabel>
                      <FormControl>
                        <Input placeholder="Empresa LTDA" {...field} data-testid="input-office-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="border-t pt-4 mt-4">
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    Assinatura
                  </h4>
                  <FormField
                    control={form.control}
                    name="planId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Plano</FormLabel>
                        <Select onValueChange={handlePlanChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-plan">
                              <SelectValue placeholder="Selecione um plano" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {plans.filter(p => p.isActive).map((plan) => (
                              <SelectItem key={plan.id} value={plan.id}>
                                {plan.name} - {formatCurrency(plan.price)} / {periodicityLabels[plan.periodicity || "monthly"]?.toLowerCase()}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="customPrice"
                    render={({ field }) => (
                      <FormItem className="mt-4">
                        <FormLabel>Valor do Plano (R$)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.01"
                            placeholder="0.00" 
                            {...field} 
                            data-testid="input-custom-price" 
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          Informe manualmente o valor a ser cobrado
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="bg-muted/50 rounded-lg p-3 text-sm">
                  <p className="font-medium mb-1">Importante:</p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1">
                    <li>O escritorio sera criado com status "Aguardando Pagamento"</li>
                    <li>O login e senha serao enviados por email apos confirmacao do pagamento</li>
                    <li>O acesso so sera liberado apos a confirmacao manual do pagamento</li>
                  </ul>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-office">
                    {createMutation.isPending ? "Criando..." : "Criar Escritorio"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingOffice} onOpenChange={() => setDeletingOffice(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Escritorio</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{deletingOffice?.name}"? Esta acao nao pode ser desfeita e a assinatura sera cancelada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingOffice && deleteMutation.mutate(deletingOffice.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!blockDialogId} onOpenChange={() => setBlockDialogId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bloquear Assinatura</AlertDialogTitle>
            <AlertDialogDescription>
              Informe o motivo do bloqueio. O escritorio sera desativado e nao podera mais acessar o sistema.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Label>Motivo do Bloqueio</Label>
            <Input
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Ex: Pagamento nao efetuado"
              data-testid="input-block-reason"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setBlockDialogId(null); setBlockReason(""); }}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (blockDialogId) {
                  blockMutation.mutate({ id: blockDialogId, reason: blockReason || "Bloqueio manual" });
                }
              }}
              disabled={blockMutation.isPending}
            >
              Bloquear
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
