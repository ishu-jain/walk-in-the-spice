import { useQuery } from "@tanstack/react-query";
import { getAccessToken } from "@/lib/supabase";
import type { Customer } from "@shared/schema";

export function useCustomers() {
  return useQuery<Customer[]>({
    queryKey: ["/api/customers"],
    queryFn: async () => {
      const token = await getAccessToken();
      const res = await fetch("/api/customers", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Failed to fetch customers");
      return res.json();
    },
  });
}
