import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Plus, 
  Ban, 
  CheckCircle2, 
  XCircle, 
  CreditCard,
  Building2,
  Calendar,
  Loader2,
  Search,
  AlertTriangle
} from "lucide-react";
import type { Subscription, Office, Plan } from "@shared/schema";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

const statusLabels: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  active: { label: "Ativa", variant: "default" },
  past_due: { label: "Atrasada", variant: "destructive" },
  blocked: { label: "Bloqueada", variant: "destructive" },
  cancelled: { label: "Cancelada", variant: "secondary" },
};

const periodicityLabels: Record<string, string> = {
  weekly: "Semanal",
  biweekly: "Quinzenal",
  monthly: "Mensal",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  yearly: "Anual",
};

export default function AdminSubscriptionsPage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [isNewDialogOpen, setIsNewDialogOpen] = useState(false);
  const [blockDialogId, setBlockDialogId] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState("");
  const [newSubscription, setNewSubscription] = useState({
    officeId: "",
    planId: "",
  });

  const { data: subscriptions = [], isLoading } = useQuery<Subscription[]>({
    queryKey: ["/api/subscriptions"],
  });

  const { data: offices = [] } = useQuery<Office[]>({
    queryKey: ["/api/offices"],
  });

  const { data: plans = [] } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: { officeId: string; planId: string }) => {
      return apiRequest("/api/subscriptions", "POST", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Assinatura criada com sucesso!" });
      setIsNewDialogOpen(false);
      setNewSubscription({ officeId: "", planId: "" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao criar assinatura", 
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
      toast({ title: "Assinatura bloqueada com sucesso!" });
      setBlockDialogId(null);
      setBlockReason("");
    },
    onError: () => {
      toast({ title: "Erro ao bloquear assinatura", variant: "destructive" });
    },
  });

  const unblockMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/subscriptions/${id}/unblock`, "POST");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Assinatura desbloqueada com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao desbloquear assinatura", variant: "destructive" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/subscriptions/${id}/cancel`, "POST");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions"] });
      toast({ title: "Assinatura cancelada com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao cancelar assinatura", variant: "destructive" });
    },
  });

  const getOffice = (officeId: string) => offices.find(o => o.id === officeId);
  const getPlan = (planId: string) => plans.find(p => p.id === planId);

  const filteredSubscriptions = subscriptions.filter(sub => {
    if (!searchTerm) return true;
    const office = getOffice(sub.officeId);
    const plan = getPlan(sub.planId);
    const term = searchTerm.toLowerCase();
    return (
      office?.name?.toLowerCase().includes(term) ||
      office?.ownerName?.toLowerCase().includes(term) ||
      plan?.name?.toLowerCase().includes(term)
    );
  });

  const officesWithoutSubscription = offices.filter(
    office => !subscriptions.find(sub => sub.officeId === office.id && sub.status !== 'cancelled')
  );

  const formatCurrency = (value: string | null) => {
    if (!value) return "R$ 0,00";
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(parseFloat(value));
  };

  const formatDate = (date: Date | string | null) => {
    if (!date) return "-";
    return format(new Date(date), "dd/MM/yyyy", { locale: ptBR });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Assinaturas</h1>
          <p className="text-muted-foreground">
            Gerencie as assinaturas dos escritórios
          </p>
        </div>
        <Button onClick={() => setIsNewDialogOpen(true)} data-testid="button-new-subscription">
          <Plus className="h-4 w-4 mr-2" />
          Nova Assinatura
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              <div>
                <p className="text-2xl font-bold">{subscriptions.length}</p>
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
                <p className="text-2xl font-bold">
                  {subscriptions.filter(s => s.status === 'active').length}
                </p>
                <p className="text-sm text-muted-foreground">Ativas</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-red-500" />
              <div>
                <p className="text-2xl font-bold">
                  {subscriptions.filter(s => s.status === 'blocked').length}
                </p>
                <p className="text-sm text-muted-foreground">Bloqueadas</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <div>
                <p className="text-2xl font-bold">
                  {subscriptions.filter(s => s.status === 'past_due').length}
                </p>
                <p className="text-sm text-muted-foreground">Atrasadas</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Lista de Assinaturas</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
                data-testid="input-search-subscriptions"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Escritório</TableHead>
                <TableHead>Plano</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Próxima Cobrança</TableHead>
                <TableHead>Último Pagamento</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSubscriptions.map((sub) => {
                const office = getOffice(sub.officeId);
                const plan = getPlan(sub.planId);
                const status = statusLabels[sub.status] || statusLabels.active;
                
                return (
                  <TableRow key={sub.id} data-testid={`row-subscription-${sub.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{office?.name || "Escritório não encontrado"}</p>
                          <p className="text-sm text-muted-foreground">{office?.ownerName}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{plan?.name || sub.planId}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatCurrency(plan?.price || null)} / {periodicityLabels[plan?.periodicity || "monthly"]?.toLowerCase()}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>
                        {status.label}
                      </Badge>
                      {sub.blockedReason && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {sub.blockedReason}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        {formatDate(sub.nextBillingDate)}
                      </div>
                    </TableCell>
                    <TableCell>
                      {sub.lastPaymentDate ? (
                        <div>
                          <p>{formatDate(sub.lastPaymentDate)}</p>
                          <p className="text-sm text-muted-foreground">
                            {formatCurrency(sub.lastPaymentAmount)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {sub.status === 'blocked' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => unblockMutation.mutate(sub.id)}
                            disabled={unblockMutation.isPending}
                            data-testid={`button-unblock-${sub.id}`}
                          >
                            <CheckCircle2 className="h-4 w-4 mr-1" />
                            Desbloquear
                          </Button>
                        ) : sub.status === 'active' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setBlockDialogId(sub.id)}
                            data-testid={`button-block-${sub.id}`}
                          >
                            <Ban className="h-4 w-4 mr-1" />
                            Bloquear
                          </Button>
                        ) : null}
                        
                        {sub.status !== 'cancelled' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => {
                              if (confirm("Tem certeza que deseja cancelar esta assinatura?")) {
                                cancelMutation.mutate(sub.id);
                              }
                            }}
                            disabled={cancelMutation.isPending}
                            data-testid={`button-cancel-${sub.id}`}
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {filteredSubscriptions.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              {searchTerm ? "Nenhuma assinatura encontrada" : "Nenhuma assinatura cadastrada"}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isNewDialogOpen} onOpenChange={setIsNewDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova Assinatura</DialogTitle>
            <DialogDescription>
              Crie uma assinatura para um escritório
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(newSubscription);
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label>Escritório</Label>
              <Select
                value={newSubscription.officeId}
                onValueChange={(value) => setNewSubscription({ ...newSubscription, officeId: value })}
              >
                <SelectTrigger data-testid="select-office">
                  <SelectValue placeholder="Selecione um escritório" />
                </SelectTrigger>
                <SelectContent>
                  {officesWithoutSubscription.map((office) => (
                    <SelectItem key={office.id} value={office.id}>
                      {office.name} - {office.ownerName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {officesWithoutSubscription.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Todos os escritórios já possuem assinatura ativa
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Plano</Label>
              <Select
                value={newSubscription.planId}
                onValueChange={(value) => setNewSubscription({ ...newSubscription, planId: value })}
              >
                <SelectTrigger data-testid="select-plan">
                  <SelectValue placeholder="Selecione um plano" />
                </SelectTrigger>
                <SelectContent>
                  {plans.filter(p => p.isActive).map((plan) => (
                    <SelectItem key={plan.id} value={plan.id}>
                      {plan.name} - {formatCurrency(plan.price)}/{periodicityLabels[plan.periodicity || "monthly"]?.toLowerCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsNewDialogOpen(false)}>
                Cancelar
              </Button>
              <Button 
                type="submit" 
                disabled={createMutation.isPending || !newSubscription.officeId || !newSubscription.planId}
                data-testid="button-create-subscription"
              >
                {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Criar Assinatura
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!blockDialogId} onOpenChange={() => setBlockDialogId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bloquear Assinatura</AlertDialogTitle>
            <AlertDialogDescription>
              Informe o motivo do bloqueio. O escritório será desativado e não poderá mais acessar o sistema.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Label>Motivo do Bloqueio</Label>
            <Input
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Ex: Pagamento não efetuado"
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
              {blockMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Bloquear
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
