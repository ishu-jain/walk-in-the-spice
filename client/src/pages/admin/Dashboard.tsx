import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { useOrders } from "@/hooks/use-orders";
import { useCustomers } from "@/hooks/use-customers";
import { supabase } from "@/lib/supabase";

// A minimal landing page — proves the Supabase Auth + JWT middleware + Drizzle
// pipeline works end to end. The real Orders/Menu/Customers admin UI is being
// designed separately and will replace this.
export default function AdminDashboard() {
  const [email, setEmail] = useState<string | null>(null);
  const { data: orders, isLoading: ordersLoading } = useOrders();
  const { data: customers, isLoading: customersLoading } = useCustomers();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Signed in as {email ?? "…"}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="bg-card border border-border/50 rounded-2xl p-6">
          <p className="text-sm text-muted-foreground mb-1">Orders</p>
          <p className="text-2xl font-bold">{ordersLoading ? "…" : orders?.length ?? 0}</p>
        </div>
        <div className="bg-card border border-border/50 rounded-2xl p-6">
          <p className="text-sm text-muted-foreground mb-1">Customers</p>
          <p className="text-2xl font-bold">{customersLoading ? "…" : customers?.length ?? 0}</p>
        </div>
      </div>
    </AdminLayout>
  );
}
