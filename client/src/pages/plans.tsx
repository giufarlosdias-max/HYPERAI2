import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Check, Zap, CreditCard } from "lucide-react";
import type { Plan } from "@shared/schema";

export default function Plans() {
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: plans, isLoading } = useQuery<Plan[]>({
    queryKey: ["/api/plans"],
  });

  const changePlanMutation = useMutation({
    mutationFn: async (planId: string) => {
      return await apiRequest("/api/user/plan", "POST", { planId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({ title: "Plano atualizado com sucesso" });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Não autorizado",
          description: "Você foi desconectado. Entrando novamente...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Erro ao alterar plano",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const currentPlan = plans?.find((p) => p.id === user?.planId);
  const usedInvoices = user?.invoicesUsedThisMonth ?? 0;
  const limitInvoices = currentPlan?.monthlyLimit ?? 50;
  const usagePercent =
    limitInvoices === -1 ? 0 : Math.min((usedInvoices / limitInvoices) * 100, 100);
  const isNearLimit = usagePercent >= 80;
  const isAtLimit = usagePercent >= 100;

  return (
    <div className="p-6 space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-semibold" data-testid="text-plans-title">
          Planos e Preços
        </h1>
        <p className="text-muted-foreground">
          Escolha o plano ideal para seu negócio
        </p>
      </div>

      {/* Current Usage */}
      {currentPlan && (
        <Card data-testid="card-current-usage">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-medium flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Uso Atual
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium">Plano {currentPlan.name}</p>
                <p className="text-sm text-muted-foreground">
                  {limitInvoices === -1
                    ? "Faturas ilimitadas por mês"
                    : `${limitInvoices} faturas por mês`}
                </p>
              </div>
              <Badge variant="secondary" data-testid="badge-current-plan">
                Plano Atual
              </Badge>
            </div>
            {limitInvoices !== -1 && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Faturas usadas este mês</span>
                  <span
                    className={`font-mono ${
                      isAtLimit
                        ? "text-destructive"
                        : isNearLimit
                        ? "text-chart-4"
                        : ""
                    }`}
                  >
                    {usedInvoices} / {limitInvoices}
                  </span>
                </div>
                <Progress
                  value={usagePercent}
                  className={`h-2 ${
                    isAtLimit
                      ? "[&>div]:bg-destructive"
                      : isNearLimit
                      ? "[&>div]:bg-chart-4"
                      : ""
                  }`}
                  data-testid="progress-usage"
                />
                {isAtLimit && (
                  <p className="text-sm text-destructive">
                    Você atingiu seu limite mensal. Faça upgrade para criar mais
                    faturas.
                  </p>
                )}
                {isNearLimit && !isAtLimit && (
                  <p className="text-sm text-chart-4">
                    Você está se aproximando do seu limite mensal. Considere fazer
                    upgrade do seu plano.
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Plans Grid */}
      <div className="grid md:grid-cols-3 gap-6">
        {isLoading
          ? [...Array(3)].map((_, i) => (
              <Card key={i}>
                <CardContent className="p-6 space-y-4">
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="h-10 w-32" />
                  <Skeleton className="h-4 w-full" />
                  <div className="space-y-2 pt-4">
                    {[...Array(4)].map((_, j) => (
                      <Skeleton key={j} className="h-4 w-full" />
                    ))}
                  </div>
                  <Skeleton className="h-10 w-full mt-6" />
                </CardContent>
              </Card>
            ))
          : plans?.map((plan) => {
              const isCurrentPlan = plan.id === user?.planId;
              const canDowngrade =
                !isCurrentPlan &&
                plans.findIndex((p) => p.id === plan.id) <
                  plans.findIndex((p) => p.id === user?.planId);

              return (
                <Card
                  key={plan.id}
                  className={`relative ${
                    plan.isPopular ? "border-primary" : ""
                  } ${isCurrentPlan ? "ring-2 ring-primary" : ""}`}
                  data-testid={`card-plan-${plan.id}`}
                >
                  {plan.isPopular && !isCurrentPlan && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="px-3" data-testid="badge-popular">
                        Mais Popular
                      </Badge>
                    </div>
                  )}
                  {isCurrentPlan && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge variant="secondary" className="px-3">
                        Plano Atual
                      </Badge>
                    </div>
                  )}
                  <CardContent className="p-6 space-y-6 pt-8">
                    <div>
                      <h3 className="text-xl font-semibold">{plan.name}</h3>
                      {plan.description && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {plan.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-bold">
                        R${parseFloat(plan.price).toFixed(0)}
                      </span>
                      <span className="text-muted-foreground">/mês</span>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {plan.monthlyLimit === -1
                        ? "Faturas ilimitadas"
                        : `${plan.monthlyLimit} faturas/mês`}
                    </Badge>
                    <ul className="space-y-3">
                      {plan.features?.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2 text-sm"
                        >
                          <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="w-full"
                      variant={
                        isCurrentPlan
                          ? "secondary"
                          : plan.isPopular
                          ? "default"
                          : "outline"
                      }
                      disabled={isCurrentPlan || changePlanMutation.isPending}
                      onClick={() => changePlanMutation.mutate(plan.id)}
                      data-testid={`button-select-${plan.id}`}
                    >
                      {changePlanMutation.isPending &&
                      changePlanMutation.variables === plan.id ? (
                        "Processando..."
                      ) : isCurrentPlan ? (
                        "Plano Atual"
                      ) : canDowngrade ? (
                        "Rebaixar"
                      ) : (
                        <>
                          <Zap className="h-4 w-4 mr-2" />
                          Fazer Upgrade
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
      </div>

      {/* Feature Comparison */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-medium">
            Comparação de Recursos
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium">Recurso</th>
                  {plans?.map((plan) => (
                    <th
                      key={plan.id}
                      className={`text-center py-3 px-4 font-medium ${
                        plan.id === user?.planId ? "bg-primary/5" : ""
                      }`}
                    >
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="py-3 px-4">Limite Mensal de Faturas</td>
                  {plans?.map((plan) => (
                    <td
                      key={plan.id}
                      className={`text-center py-3 px-4 font-mono ${
                        plan.id === user?.planId ? "bg-primary/5" : ""
                      }`}
                    >
                      {plan.monthlyLimit === -1 ? "Ilimitado" : plan.monthlyLimit}
                    </td>
                  ))}
                </tr>
                <tr className="border-b">
                  <td className="py-3 px-4">Clientes Ilimitados</td>
                  {plans?.map((plan) => (
                    <td
                      key={plan.id}
                      className={`text-center py-3 px-4 ${
                        plan.id === user?.planId ? "bg-primary/5" : ""
                      }`}
                    >
                      <Check className="h-4 w-4 text-primary mx-auto" />
                    </td>
                  ))}
                </tr>
                <tr className="border-b">
                  <td className="py-3 px-4">Painel de Análises</td>
                  {plans?.map((plan) => (
                    <td
                      key={plan.id}
                      className={`text-center py-3 px-4 ${
                        plan.id === user?.planId ? "bg-primary/5" : ""
                      }`}
                    >
                      <Check className="h-4 w-4 text-primary mx-auto" />
                    </td>
                  ))}
                </tr>
                <tr className="border-b">
                  <td className="py-3 px-4">Suporte Prioritário</td>
                  {plans?.map((plan, index) => (
                    <td
                      key={plan.id}
                      className={`text-center py-3 px-4 ${
                        plan.id === user?.planId ? "bg-primary/5" : ""
                      }`}
                    >
                      {index >= 1 ? (
                        <Check className="h-4 w-4 text-primary mx-auto" />
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4">Modelos de Fatura Personalizados</td>
                  {plans?.map((plan, index) => (
                    <td
                      key={plan.id}
                      className={`text-center py-3 px-4 ${
                        plan.id === user?.planId ? "bg-primary/5" : ""
                      }`}
                    >
                      {index >= 1 ? (
                        <Check className="h-4 w-4 text-primary mx-auto" />
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
