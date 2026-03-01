import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import type { MenuItem, DailyMenuItem } from "@shared/schema";

async function apiFetch(method: string, path: string, body?: any) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || "Request failed");
  }
  if (res.status === 204) return null;
  return res.json();
}

// ─── Master menu items (admin) ────────────────────────────────────────────────
export function useMenuItems() {
  return useQuery<MenuItem[]>({ queryKey: ["/api/menu-items"] });
}

export function useCreateMenuItem() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: Omit<MenuItem, "id">) => apiFetch("POST", "/api/menu-items", data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/menu-items"] }); toast({ title: "Item created" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
}

export function useUpdateMenuItem() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<MenuItem> & { id: string }) => apiFetch("PUT", `/api/menu-items/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/menu-items"] }); toast({ title: "Item updated" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
}

export function useDeleteMenuItem() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (id: string) => apiFetch("DELETE", `/api/menu-items/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/menu-items"] }); toast({ title: "Item deleted" }); },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
}

// ─── Daily menu ───────────────────────────────────────────────────────────────
export function useDailyMenu(date?: string) {
  const params = date ? `?date=${date}` : "";
  return useQuery<DailyMenuItem[]>({ queryKey: ["/api/daily-menu", date] ,
    queryFn: async () => {
      const res = await fetch(`/api/daily-menu${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch daily menu");
      return res.json();
    }
  });
}

export function useAllDailyMenuEntries() {
  return useQuery<DailyMenuItem[]>({
    queryKey: ["/api/daily-menu/all"],
    queryFn: async () => {
      const res = await fetch("/api/daily-menu/all", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch all daily menu entries");
      return res.json();
    }
  });
}

export function useCreateDailyMenuItem() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: { menuDate: string; menuItemId: string; priceToday: number; available?: boolean; orderingEnabled?: boolean; maxQty?: number | null }) =>
      apiFetch("POST", "/api/daily-menu", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/daily-menu"] });
      qc.invalidateQueries({ queryKey: ["/api/daily-menu/all"] });
      toast({ title: "Daily menu item added" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
}

export function useUpdateDailyMenuItem() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; priceToday?: number; available?: boolean; orderingEnabled?: boolean; maxQty?: number | null }) =>
      apiFetch("PUT", `/api/daily-menu/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/daily-menu"] });
      qc.invalidateQueries({ queryKey: ["/api/daily-menu/all"] });
      toast({ title: "Updated" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
}

export function useDeleteDailyMenuItem() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (id: string) => apiFetch("DELETE", `/api/daily-menu/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/daily-menu"] });
      qc.invalidateQueries({ queryKey: ["/api/daily-menu/all"] });
      toast({ title: "Removed from daily menu" });
    },
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
}
