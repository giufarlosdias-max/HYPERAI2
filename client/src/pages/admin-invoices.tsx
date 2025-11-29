import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  FileText,
  Send,
  Pencil,
  Trash2,
  Download,
  MessageCircle,
  Loader2,
} from "lucide-react";
import type { AdminInvoice } from "@shared/schema";

export default function AdminInvoices() {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<AdminInvoice | null>(null);
  const [formData, setFormData] = useState({
    clientName: "",
    clientCpf: "",
    clientWhatsapp: "",
    clientAddress: "",
    productName: "",
    quantity: 1,
    unitPrice: "",
    installments: 1,
    dueDate: "",
    status: "open",
  });

  const { data: invoices, isLoading } = useQuery<AdminInvoice[]>({
    queryKey: ["/api/admin-invoices"],
  });

  const { data: nextNumberData } = useQuery<{ invoiceNumber: string }>({
    queryKey: ["/api/admin-invoices-next-number"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("/api/admin-invoices", "POST", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin-invoices-next-number"] });
      toast({ title: "Fatura criada com sucesso!" });
      handleCloseDialog();
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao criar fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      return apiRequest(`/api/admin-invoices/${id}`, "PATCH", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin-invoices"] });
      toast({ title: "Fatura atualizada com sucesso!" });
      handleCloseDialog();
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao atualizar fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/admin-invoices/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin-invoices"] });
      toast({ title: "Fatura excluída com sucesso!" });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao excluir fatura",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const sendWhatsAppMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/admin-invoices/${id}/send-whatsapp`, "POST");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin-invoices"] });
      toast({ title: "Fatura enviada via WhatsApp!" });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao enviar WhatsApp",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setIsOpen(false);
    setEditingInvoice(null);
    setFormData({
      clientName: "",
      clientCpf: "",
      clientWhatsapp: "",
      clientAddress: "",
      productName: "",
      quantity: 1,
      unitPrice: "",
      installments: 1,
      dueDate: "",
      status: "open",
    });
  };

  const handleEdit = (invoice: AdminInvoice) => {
    setEditingInvoice(invoice);
    setFormData({
      clientName: invoice.clientName,
      clientCpf: invoice.clientCpf || "",
      clientWhatsapp: invoice.clientWhatsapp || "",
      clientAddress: invoice.clientAddress || "",
      productName: invoice.productName,
      quantity: invoice.quantity,
      unitPrice: invoice.unitPrice,
      installments: invoice.installments || 1,
      dueDate: invoice.dueDate ? new Date(invoice.dueDate).toISOString().split("T")[0] : "",
      status: invoice.status,
    });
    setIsOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const total = (formData.quantity * parseFloat(formData.unitPrice || "0")).toFixed(2);
    
    const data = {
      ...formData,
      invoiceNumber: editingInvoice?.invoiceNumber || nextNumberData?.invoiceNumber,
      total,
      dueDate: formData.dueDate || null,
    };

    if (editingInvoice) {
      updateMutation.mutate({ id: editingInvoice.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleDownloadPDF = (invoice: AdminInvoice) => {
    window.open(`/api/admin-invoices/${invoice.id}/pdf`, "_blank");
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
      open: { label: "Em Aberto", variant: "default" },
      paid: { label: "Pago", variant: "secondary" },
      overdue: { label: "Vencido", variant: "destructive" },
      cancelled: { label: "Cancelado", variant: "outline" },
    };
    const config = statusConfig[status] || statusConfig.open;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const formatCurrency = (value: string | number) => {
    const num = typeof value === "string" ? parseFloat(value) : value;
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(num);
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("pt-BR");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Minhas Faturas</h1>
          <p className="text-muted-foreground">
            Gerencie suas faturas pessoais
          </p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-invoice">
              <Plus className="h-4 w-4 mr-2" />
              Nova Fatura
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingInvoice ? "Editar Fatura" : "Nova Fatura"}
              </DialogTitle>
              <DialogDescription>
                {editingInvoice
                  ? "Atualize os dados da fatura"
                  : `Número da fatura: ${nextNumberData?.invoiceNumber || "Carregando..."}`}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label htmlFor="clientName">Nome do Cliente *</Label>
                  <Input
                    id="clientName"
                    value={formData.clientName}
                    onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                    required
                    data-testid="input-client-name"
                  />
                </div>
                <div>
                  <Label htmlFor="clientCpf">CPF/CNPJ</Label>
                  <Input
                    id="clientCpf"
                    value={formData.clientCpf}
                    onChange={(e) => setFormData({ ...formData, clientCpf: e.target.value })}
                    data-testid="input-client-cpf"
                  />
                </div>
                <div>
                  <Label htmlFor="clientWhatsapp">WhatsApp</Label>
                  <Input
                    id="clientWhatsapp"
                    value={formData.clientWhatsapp}
                    onChange={(e) => setFormData({ ...formData, clientWhatsapp: e.target.value })}
                    placeholder="5538988888888"
                    data-testid="input-client-whatsapp"
                  />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="clientAddress">Endereço</Label>
                  <Input
                    id="clientAddress"
                    value={formData.clientAddress}
                    onChange={(e) => setFormData({ ...formData, clientAddress: e.target.value })}
                    data-testid="input-client-address"
                  />
                </div>
              </div>

              <div className="border-t pt-4">
                <h4 className="font-medium mb-3">Produto/Serviço</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-3">
                    <Label htmlFor="productName">Descrição *</Label>
                    <Input
                      id="productName"
                      value={formData.productName}
                      onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                      required
                      data-testid="input-product-name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="quantity">Quantidade</Label>
                    <Input
                      id="quantity"
                      type="number"
                      min="1"
                      value={formData.quantity}
                      onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
                      data-testid="input-quantity"
                    />
                  </div>
                  <div>
                    <Label htmlFor="unitPrice">Valor Unitário *</Label>
                    <Input
                      id="unitPrice"
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.unitPrice}
                      onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })}
                      required
                      data-testid="input-unit-price"
                    />
                  </div>
                  <div>
                    <Label>Total</Label>
                    <div className="h-10 px-3 py-2 rounded-md border bg-muted flex items-center font-medium">
                      {formatCurrency(formData.quantity * parseFloat(formData.unitPrice || "0"))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t pt-4">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="installments">Parcelas</Label>
                    <Select
                      value={String(formData.installments)}
                      onValueChange={(value) => setFormData({ ...formData, installments: parseInt(value) })}
                    >
                      <SelectTrigger data-testid="select-installments">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                          <SelectItem key={n} value={String(n)}>
                            {n}x
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="dueDate">Vencimento</Label>
                    <Input
                      id="dueDate"
                      type="date"
                      value={formData.dueDate}
                      onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                      data-testid="input-due-date"
                    />
                  </div>
                  <div>
                    <Label htmlFor="status">Status</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(value) => setFormData({ ...formData, status: value })}
                    >
                      <SelectTrigger data-testid="select-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Em Aberto</SelectItem>
                        <SelectItem value="paid">Pago</SelectItem>
                        <SelectItem value="overdue">Vencido</SelectItem>
                        <SelectItem value="cancelled">Cancelado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={handleCloseDialog}>
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit-invoice"
                >
                  {(createMutation.isPending || updateMutation.isPending) && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  {editingInvoice ? "Salvar" : "Criar Fatura"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Lista de Faturas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!invoices || invoices.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nenhuma fatura encontrada</p>
              <p className="text-sm">Clique em "Nova Fatura" para criar sua primeira fatura</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Número</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((invoice) => (
                    <TableRow key={invoice.id} data-testid={`row-invoice-${invoice.id}`}>
                      <TableCell className="font-mono text-sm">
                        {invoice.invoiceNumber}
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{invoice.clientName}</div>
                          {invoice.clientWhatsapp && (
                            <div className="text-xs text-muted-foreground">
                              {invoice.clientWhatsapp}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div>{invoice.productName}</div>
                          <div className="text-xs text-muted-foreground">
                            {invoice.quantity}x {formatCurrency(invoice.unitPrice)}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(invoice.total)}
                        {invoice.installments && invoice.installments > 1 && (
                          <div className="text-xs text-muted-foreground">
                            {invoice.installments}x
                          </div>
                        )}
                      </TableCell>
                      <TableCell>{formatDate(invoice.dueDate)}</TableCell>
                      <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDownloadPDF(invoice)}
                            title="Baixar PDF"
                            data-testid={`button-pdf-${invoice.id}`}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          {invoice.clientWhatsapp && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => sendWhatsAppMutation.mutate(invoice.id)}
                              disabled={sendWhatsAppMutation.isPending}
                              title="Enviar via WhatsApp"
                              data-testid={`button-whatsapp-${invoice.id}`}
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(invoice)}
                            title="Editar"
                            data-testid={`button-edit-${invoice.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              if (confirm("Tem certeza que deseja excluir esta fatura?")) {
                                deleteMutation.mutate(invoice.id);
                              }
                            }}
                            disabled={deleteMutation.isPending}
                            title="Excluir"
                            data-testid={`button-delete-${invoice.id}`}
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
    </div>
  );
}
