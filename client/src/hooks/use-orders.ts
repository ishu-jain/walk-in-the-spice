import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { getAccessToken } from "@/lib/supabase";
import type { Order, CreateOrderRequest } from "@shared/schema";

async function apiFetch(method: string, path: string, body?: any) {
  const token = await getAccessToken();
  const res = await fetch(path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || "Request failed");
  }
  if (res.status === 204) return null;
  return res.json();
}

export function useOrders(date?: string, status?: string) {
  return useQuery<Order[]>({
    queryKey: ["/api/orders", date, status],
    queryFn: () => {
      const params = new URLSearchParams();
      if (date) params.append("date", date);
      if (status) params.append("status", status);
      return apiFetch("GET", `/api/orders?${params}`);
    },
  });
}

export function useOrder(id: string) {
  return useQuery<Order | null>({
    queryKey: ["/api/orders", id],
    queryFn: async () => {
      const token = await getAccessToken();
      const res = await fetch(`/api/orders/${id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch order");
      return res.json();
    },
    enabled: !!id,
  });
}

export function useCreateOrder() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: CreateOrderRequest) => apiFetch("POST", "/api/orders", data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/orders"] }),
    onError: (e: Error) => toast({ title: "Failed to submit order", description: e.message, variant: "destructive" }),
  });
}

export function useCreateCheckoutSession() {
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: any): Promise<{ url: string }> => apiFetch("POST", "/api/checkout/session", data),
    onError: (e: Error) => toast({ title: "Payment setup failed", description: e.message, variant: "destructive" }),
  });
}

export function useUpdateOrder() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch("PUT", `/api/orders/${id}`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/orders"] });
      toast({ title: "Order status updated" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
}
