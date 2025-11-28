import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { Link } from "wouter";
import {
  Zap,
  Users,
  FileText,
  BarChart3,
  Shield,
  Rocket,
  Check,
  ArrowRight,
  MessageSquare,
  Bot,
} from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Gestão de Clientes",
    description:
      "Mantenha todas as informações dos seus clientes organizadas em um só lugar. Fácil de pesquisar, filtrar e gerenciar.",
  },
  {
    icon: FileText,
    title: "Criação de Faturas",
    description:
      "Crie faturas profissionais em segundos. Acompanhe o status de pagamento e envie lembretes automaticamente.",
  },
  {
    icon: BarChart3,
    title: "Insights de Negócio",
    description:
      "Tenha uma visão clara do seu negócio com métricas em tempo real e análises no seu painel.",
  },
  {
    icon: Shield,
    title: "Seguro e Confiável",
    description:
      "Seus dados são protegidos com segurança de nível empresarial. Backups regulares garantem que nada seja perdido.",
  },
  {
    icon: MessageSquare,
    title: "Integração WhatsApp",
    description:
      "Envie mensagens e lembretes diretamente para seus clientes via WhatsApp com nossa integração Z-API.",
  },
  {
    icon: Bot,
    title: "Assistente HYPERAI",
    description:
      "Tire suas dúvidas instantaneamente com nosso assistente de IA integrado. Suporte inteligente 24/7.",
  },
];

const pricingPlans = [
  {
    name: "Inicial",
    price: "97",
    description: "Perfeito para profissionais autônomos começando",
    limit: "50 faturas/mês",
    features: [
      "Até 50 faturas por mês",
      "Clientes ilimitados",
      "Painel básico",
      "Suporte por email",
    ],
  },
  {
    name: "Profissional",
    price: "197",
    description: "Para negócios em crescimento que precisam de mais",
    limit: "200 faturas/mês",
    features: [
      "Até 200 faturas por mês",
      "Clientes ilimitados",
      "Análises avançadas",
      "Suporte prioritário",
      "Modelos de fatura personalizados",
      "Integração WhatsApp",
    ],
    isPopular: true,
  },
  {
    name: "Empresarial",
    price: "397",
    description: "Para empresas estabelecidas com alto volume",
    limit: "Ilimitado",
    features: [
      "Faturas ilimitadas",
      "Clientes ilimitados",
      "Suite completa de análises",
      "Suporte dedicado",
      "Integrações personalizadas",
      "Colaboração em equipe",
      "Assistente HYPERAI",
    ],
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary">
              <Zap className="h-5 w-5 text-primary-foreground" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-bold leading-tight" data-testid="text-landing-logo">
                HYPERAI
              </span>
              <span className="text-[10px] text-muted-foreground leading-tight">
                AmbnTech
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login">
              <Button data-testid="button-login">
                Entrar
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-6">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <Badge variant="secondary" className="px-4 py-1.5" data-testid="badge-hero">
            Confiado por mais de 1.000 empresas
          </Badge>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight">
            Sua empresa
            <br />
            <span className="text-primary">na palma da mão</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Simplifique sua gestão empresarial com gerenciamento poderoso de clientes,
            faturamento fácil e análises inteligentes. Foque no que importa
            — seus clientes.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link href="/login">
              <Button size="lg" className="px-8" data-testid="button-get-started">
                Começar Grátis
                <Rocket className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 px-6 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-semibold mb-4">
              Tudo que você precisa para administrar seu negócio
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Ferramentas desenvolvidas para empresas modernas. Simples, poderosas e
              projetadas para economizar seu tempo.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card
                key={feature.title}
                className="hover-elevate"
                data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <CardContent className="p-6 space-y-4">
                  <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                    <feature.icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-medium">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 px-6" id="pricing">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-semibold mb-4">
              Preços simples e transparentes
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Escolha o plano que se adapta ao seu negócio. Todos os planos incluem
              14 dias de teste grátis.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {pricingPlans.map((plan) => (
              <Card
                key={plan.name}
                className={`relative ${plan.isPopular ? "border-primary" : ""}`}
                data-testid={`card-plan-${plan.name.toLowerCase()}`}
              >
                {plan.isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="px-3" data-testid="badge-popular">Mais Popular</Badge>
                  </div>
                )}
                <CardContent className="p-6 space-y-6">
                  <div>
                    <h3 className="text-xl font-semibold">{plan.name}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {plan.description}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-bold">R${plan.price}</span>
                    <span className="text-muted-foreground">/mês</span>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {plan.limit}
                  </Badge>
                  <ul className="space-y-3">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <a href="/api/login" className="block">
                    <Button
                      className="w-full"
                      variant={plan.isPopular ? "default" : "outline"}
                      data-testid={`button-select-${plan.name.toLowerCase()}`}
                    >
                      Começar Agora
                    </Button>
                  </a>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6 bg-primary text-primary-foreground">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <h2 className="text-3xl font-semibold">
            Pronto para transformar seu negócio?
          </h2>
          <p className="text-primary-foreground/80">
            Junte-se a milhares de empresas que estão economizando tempo e
            crescendo com o HYPERAI.
          </p>
          <a href="/api/login">
            <Button
              size="lg"
              variant="secondary"
              className="px-8"
              data-testid="button-cta-start"
            >
              Iniciar Teste Grátis
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
              <Zap className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-sm leading-tight">HYPERAI</span>
              <span className="text-[9px] text-muted-foreground leading-tight">AmbnTech</span>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} AmbnTech HYPERAI. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
