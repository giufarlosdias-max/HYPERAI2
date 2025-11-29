import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Link, useLocation } from "wouter";
import { Building2, Plus, Search, Pencil, Trash2, MoreHorizontal, Mail, Phone, Users } from "lucide-react";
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
import type { Office, Plan } from "@shared/schema";

const officeFormSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  email: z.string().email("Email válido é obrigatório"),
  phone: z.string().optional(),
  address: z.string().optional(),
  planId: z.string().default("starter"),
  monthlyInvoiceLimit: z.number().default(50),
  isActive: z.boolean().default(true),
});

type OfficeFormValues = z.infer<typeof officeFormSchema>;

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge variant={isActive ? "default" : "secondary"}>
      {isActive ? "Ativo" : "Inativo"}
    </Badge>
  );
}

export default function Offices() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOffice, setEditingOffice] = useState<Office | null>(null);
  const [deletingOffice, setDeletingOffice] = useState<Office | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: offices, isLoading } = useQuery<Office[]>({
    queryKey: ["/api/offices"],
  });

  const { data: plans } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const form = useForm<OfficeFormValues>({
    resolver: zodResolver(officeFormSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
      planId: "starter",
      monthlyInvoiceLimit: 50,
      isActive: true,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: OfficeFormValues) => {
      return apiRequest("/api/offices", "POST", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Escritório criado com sucesso" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({ title: "Falha ao criar escritório", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<OfficeFormValues> }) => {
      return apiRequest(`/api/offices/${id}`, "PATCH", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Escritório atualizado com sucesso" });
      setIsDialogOpen(false);
      setEditingOffice(null);
      form.reset();
    },
    onError: () => {
      toast({ title: "Falha ao atualizar escritório", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/offices/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Escritório excluído com sucesso" });
      setDeletingOffice(null);
    },
    onError: () => {
      toast({ title: "Falha ao excluir escritório", variant: "destructive" });
    },
  });

  const handleOpenDialog = (office?: Office) => {
    if (office) {
      setEditingOffice(office);
      form.reset({
        name: office.name,
        email: office.email,
        phone: office.phone || "",
        address: office.address || "",
        planId: office.planId || "starter",
        monthlyInvoiceLimit: office.monthlyInvoiceLimit || 50,
        isActive: office.isActive ?? true,
      });
    } else {
      setEditingOffice(null);
      form.reset({
        name: "",
        email: "",
        phone: "",
        address: "",
        planId: "starter",
        monthlyInvoiceLimit: 50,
        isActive: true,
      });
    }
    setIsDialogOpen(true);
  };

  const onSubmit = (data: OfficeFormValues) => {
    if (editingOffice) {
      updateMutation.mutate({ id: editingOffice.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const filteredOffices = offices?.filter(
    (office) =>
      office.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      office.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-offices-title">
            Escritórios
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerencie todos os escritórios e seus planos de assinatura
          </p>
        </div>
        <Button onClick={() => handleOpenDialog()} data-testid="button-add-office">
          <Plus className="h-4 w-4 mr-2" />
          Adicionar Escritório
        </Button>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar escritórios..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-offices"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !filteredOffices?.length ? (
            <div className="text-center py-12">
              <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">Nenhum escritório encontrado</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {searchQuery
                  ? "Nenhum escritório corresponde à sua busca"
                  : "Comece adicionando seu primeiro escritório"}
              </p>
              {!searchQuery && (
                <Button onClick={() => handleOpenDialog()} data-testid="button-add-first-office">
                  <Plus className="h-4 w-4 mr-2" />
                  Adicionar Escritório
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Escritório
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Contato
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Plano
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide text-right">
                    Uso
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Status
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Criado
                  </TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOffices.map((office) => (
                  <TableRow key={office.id} data-testid={`row-office-${office.id}`}>
                    <TableCell>
                      <div className="font-medium">{office.name}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Mail className="h-3 w-3" />
                          {office.email}
                        </div>
                        {office.phone && (
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            {office.phone}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {office.planId}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {office.invoicesUsedThisMonth}/{office.monthlyInvoiceLimit === -1 ? "Ilimitado" : office.monthlyInvoiceLimit}
                    </TableCell>
                    <TableCell>
                      <StatusBadge isActive={office.isActive ?? true} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {office.createdAt ? format(new Date(office.createdAt), "dd MMM yyyy", { locale: ptBR }) : "-"}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" data-testid={`button-office-menu-${office.id}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setLocation(`/offices/${office.id}/users`)}>
                            <Users className="h-4 w-4 mr-2" />
                            Gerenciar Usuários
                          </DropdownMenuItem>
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
            <DialogTitle>{editingOffice ? "Editar Escritório" : "Novo Escritório"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome do Escritório</FormLabel>
                    <FormControl>
                      <Input placeholder="Empresa LTDA" {...field} data-testid="input-office-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input placeholder="contato@empresa.com" {...field} data-testid="input-office-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefone (Opcional)</FormLabel>
                    <FormControl>
                      <Input placeholder="(11) 99999-9999" {...field} data-testid="input-office-phone" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Endereço (Opcional)</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Rua Principal, 123, Cidade" {...field} data-testid="input-office-address" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="planId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Plano de Assinatura</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-office-plan">
                          <SelectValue placeholder="Selecione um plano" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {plans?.map((plan) => (
                          <SelectItem key={plan.id} value={plan.id}>
                            {plan.name} - R${plan.price}/mês
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit-office"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Salvando..."
                    : editingOffice
                    ? "Atualizar"
                    : "Criar"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingOffice} onOpenChange={() => setDeletingOffice(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Escritório</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir "{deletingOffice?.name}"? Esta ação não pode ser desfeita
              e também excluirá todos os clientes e faturas associados.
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
    </div>
  );
}
