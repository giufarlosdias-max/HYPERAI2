import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Calculator,
  Users,
  FileText,
  BarChart3,
  Shield,
  Zap,
  Check,
  ArrowRight,
} from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Client Management",
    description:
      "Keep all your client information organized in one place. Easy to search, filter, and manage.",
  },
  {
    icon: FileText,
    title: "Invoice Creation",
    description:
      "Create professional invoices in seconds. Track payment status and send reminders automatically.",
  },
  {
    icon: BarChart3,
    title: "Business Insights",
    description:
      "Get a clear overview of your practice with real-time metrics and analytics on your dashboard.",
  },
  {
    icon: Shield,
    title: "Secure & Reliable",
    description:
      "Your data is protected with enterprise-grade security. Regular backups ensure nothing is ever lost.",
  },
  {
    icon: Zap,
    title: "Fast & Efficient",
    description:
      "Streamlined workflows help you work faster. Spend less time on admin, more time growing your practice.",
  },
  {
    icon: Calculator,
    title: "Built for Accountants",
    description:
      "Every feature is designed with accountants in mind. No unnecessary complexity, just what you need.",
  },
];

const pricingPlans = [
  {
    name: "Starter",
    price: "19",
    description: "Perfect for individual accountants just getting started",
    limit: "50 invoices/month",
    features: [
      "Up to 50 invoices per month",
      "Unlimited clients",
      "Basic dashboard",
      "Email support",
    ],
  },
  {
    name: "Professional",
    price: "49",
    description: "For growing practices that need more capacity",
    limit: "200 invoices/month",
    features: [
      "Up to 200 invoices per month",
      "Unlimited clients",
      "Advanced analytics",
      "Priority support",
      "Custom invoice templates",
    ],
    isPopular: true,
  },
  {
    name: "Enterprise",
    price: "99",
    description: "For established firms with high volume needs",
    limit: "Unlimited",
    features: [
      "Unlimited invoices",
      "Unlimited clients",
      "Full analytics suite",
      "Dedicated support",
      "Custom integrations",
      "Team collaboration",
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
              <Calculator className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-semibold" data-testid="text-landing-logo">
              AccountPro
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <a href="/api/login">
              <Button data-testid="button-login">
                Log In
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-6">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <Badge variant="secondary" className="px-4 py-1.5" data-testid="badge-hero">
            Trusted by 1,000+ accountants
          </Badge>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight">
            Professional accounting
            <br />
            <span className="text-primary">made simple</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Streamline your accounting practice with powerful client management,
            effortless invoicing, and insightful analytics. Focus on what matters
            most — your clients.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <a href="/api/login">
              <Button size="lg" className="px-8" data-testid="button-get-started">
                Get Started Free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 px-6 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-semibold mb-4">
              Everything you need to run your practice
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Purpose-built tools for modern accountants. Simple, powerful, and
              designed to save you time.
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
              Simple, transparent pricing
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Choose the plan that fits your practice. All plans include a 14-day
              free trial.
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
                    <Badge className="px-3" data-testid="badge-popular">Most Popular</Badge>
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
                    <span className="text-4xl font-bold">${plan.price}</span>
                    <span className="text-muted-foreground">/month</span>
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
                      Get Started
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
            Ready to streamline your practice?
          </h2>
          <p className="text-primary-foreground/80">
            Join thousands of accountants who are saving time and growing their
            business with AccountPro.
          </p>
          <a href="/api/login">
            <Button
              size="lg"
              variant="secondary"
              className="px-8"
              data-testid="button-cta-start"
            >
              Start Your Free Trial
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
              <Calculator className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-medium">AccountPro</span>
          </div>
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} AccountPro. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
