import { useAuth } from "@/hooks/useAuth";
import AccessDenied from "./access-denied";

interface RoleGuardProps {
  children: React.ReactNode;
  requireSuperAdmin?: boolean;
  requireOfficeUser?: boolean;
  requireLegacyUser?: boolean;
  allowAny?: string[];
}

export function RoleGuard({
  children,
  requireSuperAdmin,
  requireOfficeUser,
  requireLegacyUser,
  allowAny,
}: RoleGuardProps) {
  const { isSuperAdmin, isOfficeUser, isLegacyUser, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-full flex items-center justify-center">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Super Admin tem acesso TOTAL a todas as rotas protegidas
  if (isSuperAdmin) {
    return <>{children}</>;
  }

  if (allowAny) {
    const hasAccess = allowAny.some((role) => {
      if (role === "super_admin") return isSuperAdmin;
      if (role === "office_user") return isOfficeUser;
      if (role === "legacy_user") return isLegacyUser;
      return false;
    });
    if (hasAccess) return <>{children}</>;
    return <AccessDenied />;
  }

  if (requireSuperAdmin && isSuperAdmin) return <>{children}</>;
  if (requireOfficeUser && isOfficeUser) return <>{children}</>;
  if (requireLegacyUser && isLegacyUser) return <>{children}</>;

  if (requireSuperAdmin || requireOfficeUser || requireLegacyUser) {
    return <AccessDenied />;
  }

  return <>{children}</>;
}

export function SuperAdminGuard({ children }: { children: React.ReactNode }) {
  return <RoleGuard requireSuperAdmin>{children}</RoleGuard>;
}

export function OfficeUserGuard({ children }: { children: React.ReactNode }) {
  return <RoleGuard requireOfficeUser>{children}</RoleGuard>;
}

export function LegacyUserGuard({ children }: { children: React.ReactNode }) {
  return <RoleGuard requireLegacyUser>{children}</RoleGuard>;
}
