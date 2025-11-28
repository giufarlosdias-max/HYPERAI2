import { useQuery } from "@tanstack/react-query";
import type { UserWithOffice, Office } from "@shared/schema";

async function fetchUser(): Promise<UserWithOffice | null> {
  try {
    const response = await fetch("/api/auth/me", {
      credentials: "include",
    });
    if (response.ok) {
      return response.json();
    }
    const oidcResponse = await fetch("/api/auth/user", {
      credentials: "include",
    });
    if (oidcResponse.ok) {
      return oidcResponse.json();
    }
    return null;
  } catch {
    return null;
  }
}

export function useAuth() {
  const { data: user, isLoading, refetch } = useQuery<UserWithOffice | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchUser,
    retry: false,
    staleTime: 30000,
  });

  const isSuperAdmin = user?.role === "superadmin";
  const isOfficeUser = user?.role === "office" && !!user?.officeId;
  const isLegacyUser = !!user && !isSuperAdmin && !isOfficeUser;
  const office: Office | undefined = user?.office;

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    isSuperAdmin,
    isOfficeUser,
    isLegacyUser,
    office,
    refetch,
  };
}
