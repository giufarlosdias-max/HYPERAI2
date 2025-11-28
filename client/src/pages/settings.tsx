import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Settings, Building2, Mail, FileText, Palette, BarChart3, Bell, Upload, ImageIcon, Trash2, Webhook, Link2, MessageCircle, Phone, Send } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import type { OfficeSettings, SystemSettings, Office } from "@shared/schema";

const officeSettingsSchema = z.object({
  name: z.string().min(1, "Nome do escritório é obrigatório"),
  email: z.string().email("E-mail válido é obrigatório"),
  phone: z.string().optional(),
  address: z.string().optional(),
  contactEmail: z.string().email("E-mail válido").optional().or(z.literal("")),
  contactPhone: z.string().optional(),
  businessAddress: z.string().optional(),
  taxId: z.string().optional(),
  invoicePrefix: z.string().optional(),
  paymentTerms: z.string().optional(),
  footerText: z.string().optional(),
  primaryColor: z.string().optional(),
  logoUrl: z.string().optional(),
  ga4MeasurementId: z.string().optional(),
});

const systemSettingsSchema = z.object({
  ga4MeasurementId: z.string().optional(),
  adminPhone: z.string().optional(),
  whatsappNotificationsEnabled: z.boolean().optional(),
  emailNotificationsEnabled: z.boolean().optional(),
  reminderDaysBefore: z.number().min(0).max(30).optional(),
  overdueGraceDays: z.number().min(0).max(30).optional(),
  webhookInvoiceCreatedEnabled: z.boolean().optional(),
  webhookInvoiceStatusEnabled: z.boolean().optional(),
  webhookInvoiceOverdueEnabled: z.boolean().optional(),
});

type OfficeSettingsFormValues = z.infer<typeof officeSettingsSchema>;
type SystemSettingsFormValues = z.infer<typeof systemSettingsSchema>;

function LogoUploadSection({ logoUrl, onLogoChange }: { 
  logoUrl?: string; 
  onLogoChange: (url: string | null) => void;
}) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Tipo de arquivo inválido",
        description: "Por favor, selecione um arquivo de imagem (PNG, JPG, etc.)",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: "Arquivo muito grande",
        description: "Por favor, selecione uma imagem menor que 2MB",
        variant: "destructive",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      onLogoChange(base64);
    };
    reader.readAsDataURL(file);

    toast({
      title: "Preview do logo atualizado",
      description: "Salve as configurações para aplicar o novo logo.",
    });
  };

  const handleRemoveLogo = () => {
    onLogoChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    toast({
      title: "Logo removido",
      description: "Salve as configurações para aplicar esta alteração.",
    });
  };

  return (
    <Card data-testid="card-logo-upload">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ImageIcon className="h-5 w-5" />
          Logo
        </CardTitle>
        <CardDescription>
          Envie o logo do seu escritório para faturas e identidade visual
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-6">
          <div className="shrink-0" data-testid="logo-preview-container">
            {logoUrl ? (
              <div className="relative h-24 w-24 rounded-md border overflow-hidden">
                <img
                  src={logoUrl}
                  alt="Preview do logo"
                  className="h-full w-full object-contain"
                  data-testid="img-logo-preview"
                />
              </div>
            ) : (
              <div className="h-24 w-24 rounded-md border border-dashed flex items-center justify-center bg-muted/10" data-testid="logo-placeholder">
                <ImageIcon className="h-8 w-8 text-muted-foreground" />
              </div>
            )}
          </div>
          <div className="flex-1 space-y-3">
            <p className="text-sm text-muted-foreground">
              Tamanho recomendado: 200x200 pixels. Tamanho máximo: 2MB.
              Formatos suportados: PNG, JPG, SVG.
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-upload-logo"
              >
                <Upload className="h-4 w-4 mr-2" />
                {logoUrl ? "Alterar Logo" : "Enviar Logo"}
              </Button>
              {logoUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemoveLogo}
                  className="text-destructive"
                  data-testid="button-remove-logo"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Remover
                </Button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileSelect}
              data-testid="input-logo-file"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function OfficeSettingsForm() {
  const { toast } = useToast();
  
  const { data: settingsData, isLoading } = useQuery<{ settings?: OfficeSettings; office?: Office }>({
    queryKey: ["/api/settings/office"],
  });

  const form = useForm<OfficeSettingsFormValues>({
    resolver: zodResolver(officeSettingsSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
      contactEmail: "",
      contactPhone: "",
      businessAddress: "",
      taxId: "",
      invoicePrefix: "INV",
      paymentTerms: "",
      footerText: "",
      primaryColor: "#3b82f6",
      logoUrl: "",
      ga4MeasurementId: "",
    },
  });

  useEffect(() => {
    if (settingsData) {
      const { office, settings } = settingsData;
      form.reset({
        name: office?.name || "",
        email: office?.email || "",
        phone: office?.phone || "",
        address: office?.address || "",
        contactEmail: settings?.contactEmail || "",
        contactPhone: settings?.contactPhone || "",
        businessAddress: settings?.businessAddress || "",
        taxId: settings?.taxId || "",
        invoicePrefix: settings?.invoicePrefix || "INV",
        paymentTerms: settings?.paymentTerms || "",
        footerText: settings?.footerText || "",
        primaryColor: settings?.primaryColor || "#3b82f6",
        logoUrl: settings?.logoUrl || "",
        ga4MeasurementId: settings?.ga4MeasurementId || "",
      });
    }
  }, [settingsData, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: OfficeSettingsFormValues) => {
      const { name, email, phone, address, ...settingsData } = data;
      return apiRequest("/api/settings/office", "PATCH", {
        officeData: { name, email, phone, address },
        settingsData,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/office"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Configurações salvas com sucesso" });
    },
    onError: () => {
      toast({ title: "Falha ao salvar configurações", variant: "destructive" });
    },
  });

  const onSubmit = (data: OfficeSettingsFormValues) => {
    updateMutation.mutate(data);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Informações do Escritório
            </CardTitle>
            <CardDescription>
              Informações básicas sobre seu escritório
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome do Escritório</FormLabel>
                    <FormControl>
                      <Input placeholder="Nome do Seu Escritório" {...field} data-testid="input-office-name" />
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
                    <FormLabel>E-mail</FormLabel>
                    <FormControl>
                      <Input placeholder="escritorio@exemplo.com" {...field} data-testid="input-office-email" />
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
                    <FormLabel>Telefone</FormLabel>
                    <FormControl>
                      <Input placeholder="(11) 99999-9999" {...field} data-testid="input-office-phone" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="taxId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CNPJ</FormLabel>
                    <FormControl>
                      <Input placeholder="XX.XXX.XXX/0001-XX" {...field} data-testid="input-tax-id" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Endereço</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Rua Principal, 123, Cidade - Estado" {...field} data-testid="input-address" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <LogoUploadSection 
          logoUrl={form.watch("logoUrl")} 
          onLogoChange={(url) => form.setValue("logoUrl", url || "")} 
        />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Configurações de Fatura
            </CardTitle>
            <CardDescription>
              Personalize a aparência das suas faturas
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="invoicePrefix"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prefixo da Fatura</FormLabel>
                    <FormControl>
                      <Input placeholder="FAT" {...field} data-testid="input-invoice-prefix" />
                    </FormControl>
                    <FormDescription>
                      Prefixo para números de fatura (ex: FAT-001)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="primaryColor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cor da Marca</FormLabel>
                    <FormControl>
                      <div className="flex gap-2">
                        <Input
                          type="color"
                          className="w-12 h-9 p-1"
                          {...field}
                          data-testid="input-primary-color"
                        />
                        <Input
                          placeholder="#3b82f6"
                          value={field.value}
                          onChange={field.onChange}
                          data-testid="input-primary-color-text"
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
              name="paymentTerms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Condições de Pagamento</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Pagamento em até 30 dias..."
                      {...field}
                      data-testid="input-payment-terms"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="footerText"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rodapé da Fatura</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Obrigado pela sua preferência!"
                      {...field}
                      data-testid="input-footer-text"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Analytics
            </CardTitle>
            <CardDescription>
              Conecte sua conta do Google Analytics
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="ga4MeasurementId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ID de Medição GA4</FormLabel>
                  <FormControl>
                    <Input placeholder="G-XXXXXXXXXX" {...field} data-testid="input-ga4-id" />
                  </FormControl>
                  <FormDescription>
                    Seu ID de medição do Google Analytics 4 para rastreamento
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={updateMutation.isPending}
            data-testid="button-save-settings"
          >
            {updateMutation.isPending ? "Salvando..." : "Salvar Configurações"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

function SystemSettingsForm() {
  const { toast } = useToast();
  
  const { data: settings, isLoading } = useQuery<SystemSettings>({
    queryKey: ["/api/settings/system"],
  });

  const form = useForm<SystemSettingsFormValues>({
    resolver: zodResolver(systemSettingsSchema),
    defaultValues: {
      ga4MeasurementId: "",
      adminPhone: "38988289588",
      whatsappNotificationsEnabled: true,
      emailNotificationsEnabled: false,
      reminderDaysBefore: 1,
      overdueGraceDays: 1,
      webhookInvoiceCreatedEnabled: false,
      webhookInvoiceStatusEnabled: false,
      webhookInvoiceOverdueEnabled: false,
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        ga4MeasurementId: settings.ga4MeasurementId || "",
        adminPhone: (settings as any).adminPhone || "38988289588",
        whatsappNotificationsEnabled: (settings as any).whatsappNotificationsEnabled ?? true,
        emailNotificationsEnabled: settings.emailNotificationsEnabled ?? false,
        reminderDaysBefore: settings.reminderDaysBefore ?? 1,
        overdueGraceDays: settings.overdueGraceDays ?? 1,
        webhookInvoiceCreatedEnabled: settings.webhookInvoiceCreatedEnabled ?? false,
        webhookInvoiceStatusEnabled: settings.webhookInvoiceStatusEnabled ?? false,
        webhookInvoiceOverdueEnabled: settings.webhookInvoiceOverdueEnabled ?? false,
      });
    }
  }, [settings, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: SystemSettingsFormValues) => {
      return apiRequest("/api/settings/system", "PATCH", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/system"] });
      toast({ title: "Configurações do sistema salvas com sucesso" });
    },
    onError: () => {
      toast({ title: "Falha ao salvar configurações do sistema", variant: "destructive" });
    },
  });

  const testWhatsAppMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("/api/notifications/test-whatsapp", "POST", {});
    },
    onSuccess: () => {
      toast({ 
        title: "Mensagem de teste enviada!",
        description: "Verifique seu WhatsApp para confirmar o recebimento.",
      });
    },
    onError: () => {
      toast({ 
        title: "Falha ao enviar mensagem de teste",
        description: "Verifique se o número do administrador está correto.",
        variant: "destructive" 
      });
    },
  });

  const onSubmit = (data: SystemSettingsFormValues) => {
    updateMutation.mutate(data);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5" />
              Notificações WhatsApp
            </CardTitle>
            <CardDescription>
              Configure as notificações automáticas via WhatsApp (Z-API)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormField
              control={form.control}
              name="adminPhone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    Telefone do Administrador
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="38988289588"
                      {...field}
                      data-testid="input-admin-phone"
                    />
                  </FormControl>
                  <FormDescription>
                    Número para receber notificações administrativas (formato: DDD + número)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="whatsappNotificationsEnabled"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base flex items-center gap-2">
                      <MessageCircle className="h-4 w-4 text-green-500" />
                      Notificações via WhatsApp
                    </FormLabel>
                    <FormDescription>
                      Ativar notificações automáticas via WhatsApp para faturas
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="switch-whatsapp-notifications"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="reminderDaysBefore"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Lembrete de Pagamento (dias antes)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        max={30}
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                        data-testid="input-reminder-days"
                      />
                    </FormControl>
                    <FormDescription>
                      Enviar lembrete com estes dias de antecedência
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="overdueGraceDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Período de Carência (dias)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        max={30}
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                        data-testid="input-grace-days"
                      />
                    </FormControl>
                    <FormDescription>
                      Dias após o vencimento antes de marcar como atrasado
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Analytics
            </CardTitle>
            <CardDescription>
              Configuração global de analytics
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="ga4MeasurementId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ID de Medição GA4</FormLabel>
                  <FormControl>
                    <Input placeholder="G-XXXXXXXXXX" {...field} data-testid="input-system-ga4-id" />
                  </FormControl>
                  <FormDescription>
                    ID de medição do Google Analytics 4 global do sistema
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="h-5 w-5" />
              Integrações Webhook
            </CardTitle>
            <CardDescription>
              Configure webhooks para automatizar fluxos de trabalho com ferramentas externas como Make.com
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border p-4 bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Link2 className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">URL do Webhook</span>
              </div>
              <code className="text-xs bg-background p-2 rounded block overflow-x-auto" data-testid="text-webhook-url">
                https://hook.us2.make.com/c0pafu46vy79gt9t3g9l3hbek8qub4nh81
              </code>
            </div>

            <div className="space-y-4">
              <FormField
                control={form.control}
                name="webhookInvoiceCreatedEnabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Fatura Criada</FormLabel>
                      <FormDescription>
                        Disparar quando uma nova fatura é criada
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-webhook-invoice-created"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="webhookInvoiceStatusEnabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Status da Fatura Alterado</FormLabel>
                      <FormDescription>
                        Disparar quando o status de uma fatura muda (ex: pago, enviado)
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-webhook-invoice-status"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="webhookInvoiceOverdueEnabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Fatura Atrasada</FormLabel>
                      <FormDescription>
                        Disparar quando uma fatura se torna atrasada
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-webhook-invoice-overdue"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <p className="text-sm text-muted-foreground">
              Quando ativados, os webhooks encaminharão eventos de faturas para o Make.com para fluxos de automação. 
              Cada evento inclui detalhes do comprador, totais da fatura e informações de status.
            </p>
          </CardContent>
        </Card>

        <div className="flex justify-between items-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => testWhatsAppMutation.mutate()}
            disabled={testWhatsAppMutation.isPending}
            data-testid="button-test-whatsapp"
          >
            {testWhatsAppMutation.isPending ? (
              <>Enviando...</>
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Testar WhatsApp
              </>
            )}
          </Button>
          <Button
            type="submit"
            disabled={updateMutation.isPending}
            data-testid="button-save-system-settings"
          >
            {updateMutation.isPending ? "Salvando..." : "Salvar Configurações do Sistema"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

export default function SettingsPage() {
  const { isSuperAdmin, isOfficeUser } = useAuth();

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="text-settings-title">
          Configurações
        </h1>
        <p className="text-muted-foreground mt-1">
          {isSuperAdmin ? "Gerencie as configurações do sistema" : "Gerencie as configurações do seu escritório"}
        </p>
      </div>

      {isSuperAdmin ? (
        <SystemSettingsForm />
      ) : isOfficeUser ? (
        <OfficeSettingsForm />
      ) : (
        <Card>
          <CardContent className="py-8 text-center">
            <Settings className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">Nenhuma Configuração Disponível</h3>
            <p className="text-sm text-muted-foreground">
              Você precisa estar associado a um escritório para acessar configurações.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
