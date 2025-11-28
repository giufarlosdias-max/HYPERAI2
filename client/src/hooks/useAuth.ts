import { useQuery } from "@tanstack/react-query";
import type { UserWithOffice, Office } from "@shared/schema";

export function useAuth() {
  const { data: user, isLoading, refetch } = useQuery<UserWithOffice>({
    queryKey: ["/api/auth/user"],
    retry: false,
  });

  const isSuperAdmin = user?.role === "superadmin";
  const isOfficeUser = user?.role === "office" && !!user?.officeId;
  const office: Office | undefined = user?.office;

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    isSuperAdmin,
    isOfficeUser,
    office,
    refetch,
  };
}
