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
import { Settings, Building2, Mail, FileText, Palette, BarChart3, Bell, Upload, ImageIcon, Trash2, Webhook, Link2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import type { OfficeSettings, SystemSettings, Office } from "@shared/schema";

const officeSettingsSchema = z.object({
  name: z.string().min(1, "Office name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().optional(),
  address: z.string().optional(),
  contactEmail: z.string().email("Valid email").optional().or(z.literal("")),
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
        title: "Invalid file type",
        description: "Please select an image file (PNG, JPG, etc.)",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please select an image under 2MB",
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
      title: "Logo preview updated",
      description: "Save settings to apply the new logo.",
    });
  };

  const handleRemoveLogo = () => {
    onLogoChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    toast({
      title: "Logo removed",
      description: "Save settings to apply this change.",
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
          Upload your office logo for invoices and branding
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-6">
          <div className="shrink-0" data-testid="logo-preview-container">
            {logoUrl ? (
              <div className="relative h-24 w-24 rounded-md border overflow-hidden">
                <img
                  src={logoUrl}
                  alt="Logo preview"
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
              Recommended size: 200x200 pixels. Max file size: 2MB.
              Supported formats: PNG, JPG, SVG.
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
                {logoUrl ? "Change Logo" : "Upload Logo"}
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
                  Remove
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
      toast({ title: "Settings saved successfully" });
    },
    onError: () => {
      toast({ title: "Failed to save settings", variant: "destructive" });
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
              Office Information
            </CardTitle>
            <CardDescription>
              Basic information about your office
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Office Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Your Office Name" {...field} data-testid="input-office-name" />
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
                      <Input placeholder="office@example.com" {...field} data-testid="input-office-email" />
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
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input placeholder="+1 234 567 890" {...field} data-testid="input-office-phone" />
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
                    <FormLabel>Tax ID</FormLabel>
                    <FormControl>
                      <Input placeholder="XX-XXXXXXX" {...field} data-testid="input-tax-id" />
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
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Textarea placeholder="123 Main St, City, Country" {...field} data-testid="input-address" />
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
              Invoice Settings
            </CardTitle>
            <CardDescription>
              Customize your invoice appearance
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="invoicePrefix"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Invoice Prefix</FormLabel>
                    <FormControl>
                      <Input placeholder="INV" {...field} data-testid="input-invoice-prefix" />
                    </FormControl>
                    <FormDescription>
                      Prefix for invoice numbers (e.g., INV-001)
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
                    <FormLabel>Brand Color</FormLabel>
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
                  <FormLabel>Payment Terms</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Payment is due within 30 days..."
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
                  <FormLabel>Invoice Footer</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Thank you for your business!"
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
              Connect your Google Analytics account
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="ga4MeasurementId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>GA4 Measurement ID</FormLabel>
                  <FormControl>
                    <Input placeholder="G-XXXXXXXXXX" {...field} data-testid="input-ga4-id" />
                  </FormControl>
                  <FormDescription>
                    Your Google Analytics 4 measurement ID for tracking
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
            {updateMutation.isPending ? "Saving..." : "Save Settings"}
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
      emailNotificationsEnabled: true,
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
        emailNotificationsEnabled: settings.emailNotificationsEnabled ?? true,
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
      toast({ title: "System settings saved successfully" });
    },
    onError: () => {
      toast({ title: "Failed to save system settings", variant: "destructive" });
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
              <Bell className="h-5 w-5" />
              Notifications
            </CardTitle>
            <CardDescription>
              Configure system-wide notification settings
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormField
              control={form.control}
              name="emailNotificationsEnabled"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Email Notifications</FormLabel>
                    <FormDescription>
                      Enable automated email notifications for invoices
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="switch-email-notifications"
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
                    <FormLabel>Payment Reminder (days before due)</FormLabel>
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
                      Send reminder this many days before due date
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
                    <FormLabel>Overdue Grace Period (days)</FormLabel>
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
                      Days after due date before marking as overdue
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
              Global analytics configuration
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="ga4MeasurementId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>GA4 Measurement ID</FormLabel>
                  <FormControl>
                    <Input placeholder="G-XXXXXXXXXX" {...field} data-testid="input-system-ga4-id" />
                  </FormControl>
                  <FormDescription>
                    System-wide Google Analytics 4 measurement ID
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
              Webhook Integrations
            </CardTitle>
            <CardDescription>
              Configure webhooks to automate workflows with external tools like Make.com
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border p-4 bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Link2 className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Webhook URL</span>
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
                      <FormLabel className="text-base">Invoice Created</FormLabel>
                      <FormDescription>
                        Trigger when a new invoice is created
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
                      <FormLabel className="text-base">Invoice Status Changed</FormLabel>
                      <FormDescription>
                        Trigger when an invoice status changes (e.g., paid, sent)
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
                      <FormLabel className="text-base">Invoice Overdue</FormLabel>
                      <FormDescription>
                        Trigger when an invoice becomes overdue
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
              When enabled, webhooks will forward invoice events to Make.com for automation workflows. 
              Each event includes buyer details, invoice totals, and status information.
            </p>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={updateMutation.isPending}
            data-testid="button-save-system-settings"
          >
            {updateMutation.isPending ? "Saving..." : "Save System Settings"}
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
          Settings
        </h1>
        <p className="text-muted-foreground mt-1">
          {isSuperAdmin ? "Manage system-wide settings" : "Manage your office settings"}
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
            <h3 className="text-lg font-medium mb-2">No Settings Available</h3>
            <p className="text-sm text-muted-foreground">
              You need to be assigned to an office to access settings.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
