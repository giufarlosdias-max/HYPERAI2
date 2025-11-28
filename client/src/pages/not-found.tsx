import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, Home } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          <div className="flex flex-col items-center text-center gap-4">
            <AlertCircle className="h-12 w-12 text-destructive" />
            <div>
              <h1 className="text-2xl font-bold" data-testid="text-404">
                404 - Página Não Encontrada
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Desculpe, a página que você está procurando não existe ou foi movida.
              </p>
            </div>
            <Button
              onClick={() => setLocation("/")}
              data-testid="button-go-home"
            >
              <Home className="mr-2 h-4 w-4" />
              Voltar ao Início
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
