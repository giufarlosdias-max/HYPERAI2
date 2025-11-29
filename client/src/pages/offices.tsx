import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Building2, Plus, Search, Pencil, Trash2, MoreHorizontal, Phone, User, Eye, EyeOff, ExternalLink } from "lucide-react";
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
import type { Office } from "@shared/schema";

const officeFormSchema = z.object({
  ownerName: z.string().min(1, "Nome do proprietário é obrigatório"),
  ownerDocument: z.string().min(1, "CPF/CNPJ é obrigatório"),
  ownerWhatsapp: z.string().min(1, "WhatsApp é obrigatório"),
  email: z.string().email("Email válido é obrigatório"),
  password: z.string().min(6, "Senha deve ter no mínimo 6 caracteres"),
  name: z.string().min(1, "Nome do escritório é obrigatório"),
});

const officeUpdateSchema = z.object({
  ownerName: z.string().min(1, "Nome do proprietário é obrigatório"),
  ownerDocument: z.string().min(1, "CPF/CNPJ é obrigatório"),
  ownerWhatsapp: z.string().min(1, "WhatsApp é obrigatório"),
  email: z.string().email("Email válido é obrigatório"),
  password: z.string().optional(),
  name: z.string().min(1, "Nome do escritório é obrigatório"),
});

type OfficeFormValues = z.infer<typeof officeFormSchema>;
type OfficeUpdateValues = z.infer<typeof officeUpdateSchema>;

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
  const [showPassword, setShowPassword] = useState(false);

  const { data: offices, isLoading } = useQuery<Office[]>({
    queryKey: ["/api/offices"],
  });

  const form = useForm<OfficeFormValues | OfficeUpdateValues>({
    resolver: zodResolver(editingOffice ? officeUpdateSchema : officeFormSchema),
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
    mutationFn: async (data: OfficeFormValues) => {
      return apiRequest("/api/offices", "POST", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/offices"] });
      toast({ title: "Escritório criado com sucesso!" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao criar escritório", 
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
      toast({ title: "Escritório atualizado com sucesso!" });
      setIsDialogOpen(false);
      setEditingOffice(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao atualizar escritório", 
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
      toast({ title: "Escritório excluído com sucesso!" });
      setDeletingOffice(null);
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao excluir escritório", 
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
      toast({ title: "Entrando no escritório..." });
      setLocation("/office-panel");
    },
    onError: (error: any) => {
      toast({ 
        title: "Erro ao entrar no escritório", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const handleOpenDialog = (office?: Office) => {
    if (office) {
      setEditingOffice(office);
      form.reset({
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
        password: "",
        name: "",
      });
    }
    setShowPassword(false);
    setIsDialogOpen(true);
  };

  const onSubmit = (data: OfficeFormValues | OfficeUpdateValues) => {
    if (editingOffice) {
      updateMutation.mutate({ id: editingOffice.id, data });
    } else {
      createMutation.mutate(data as OfficeFormValues);
    }
  };

  const filteredOffices = offices?.filter(
    (office) =>
      office.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      office.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (office.ownerName?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-offices-title">
            Escritórios
          </h1>
          <p className="text-muted-foreground mt-1">
            Gerencie os escritórios e seus proprietários
          </p>
        </div>
        <Button onClick={() => handleOpenDialog()} data-testid="button-add-office">
          <Plus className="h-4 w-4 mr-2" />
          Novo Escritório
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
                  Novo Escritório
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
                    Proprietário
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    WhatsApp
                  </TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wide">
                    Email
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
                      {office.ownerDocument && (
                        <div className="text-xs text-muted-foreground">
                          {office.ownerDocument}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <User className="h-3 w-3 text-muted-foreground" />
                        <span>{office.ownerName || "-"}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Phone className="h-3 w-3 text-muted-foreground" />
                        <span>{office.ownerWhatsapp || "-"}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{office.email}</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge isActive={office.isActive ?? true} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {office.createdAt ? format(new Date(office.createdAt), "dd MMM yyyy", { locale: ptBR }) : "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => enterOfficeMutation.mutate(office.id)}
                          disabled={enterOfficeMutation.isPending || !office.isActive}
                          data-testid={`button-enter-office-${office.id}`}
                        >
                          <ExternalLink className="h-4 w-4 mr-1" />
                          ABRIR
                        </Button>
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
            <DialogDescription>
              {editingOffice 
                ? "Atualize as informações do escritório. Deixe a senha em branco para manter a atual."
                : "Preencha os dados do proprietário e do escritório."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="ownerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome do Proprietário</FormLabel>
                    <FormControl>
                      <Input placeholder="João da Silva" {...field} data-testid="input-owner-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Senha {editingOffice && <span className="text-muted-foreground text-xs">(deixe em branco para manter)</span>}
                    </FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input 
                          placeholder={editingOffice ? "••••••" : "Mínimo 6 caracteres"}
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
              Tem certeza que deseja excluir "{deletingOffice?.name}"? Esta ação não pode ser desfeita.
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
