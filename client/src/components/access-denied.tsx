import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldOff, Home } from "lucide-react";
import { useLocation } from "wouter";

export default function AccessDenied() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-full w-full flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          <div className="flex flex-col items-center text-center gap-4">
            <ShieldOff className="h-12 w-12 text-muted-foreground" />
            <div>
              <h1 className="text-xl font-semibold" data-testid="text-access-denied">
                Acesso Negado
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Você não tem permissão para acessar esta página.
              </p>
            </div>
            <Button
              onClick={() => setLocation("/")}
              data-testid="button-go-dashboard"
            >
              <Home className="mr-2 h-4 w-4" />
              Ir para o Painel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
