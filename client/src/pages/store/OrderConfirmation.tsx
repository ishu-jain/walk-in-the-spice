import { useEffect, useState } from "react";
import { StoreLayout } from "@/components/layout/StoreLayout";
import { Button } from "@/components/ui/button";
import { Link, useParams } from "wouter";
import { CheckCircle2, FileText, ArrowRight, Package } from "lucide-react";
import { formatDateLong } from "@/hooks/use-settings";

interface OrderSummary {
  id: string;
  orderNumber: number | null;
  orderForDate: string | null;
  orderType: string;
  status: string;
  total: number;
  items: { menuItemName: string; quantity: number; lineItemTotal: number }[];
  customer: { name: string } | null;
}

export default function OrderConfirmation() {
  const params = useParams<{ id: string }>();
  const orderId = params.id;
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderId) return;
    fetch(`/api/order/${orderId}`)
      .then((r) => r.json())
      .then((data) => { setOrder(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [orderId]);

  const displayNumber = order?.orderNumber
    ? `#${order.orderNumber}`
    : orderId ? `#${orderId.slice(-6).toUpperCase()}` : "";

  return (
    <StoreLayout>
      <div className="min-h-[60vh] flex flex-col items-center justify-center container mx-auto px-4 py-16">
        <div className="bg-card border border-border/50 rounded-3xl p-8 md:p-12 text-center max-w-xl w-full shadow-2xl shadow-black/5">
          <div className="w-20 h-20 bg-green-100 dark:bg-green-950 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-green-600" />
          </div>

          <h1 className="text-3xl md:text-4xl font-display font-bold mb-3">Order Confirmed!</h1>
          <p className="text-lg text-muted-foreground mb-8">
            Thank you{order?.customer?.name ? `, ${order.customer.name.split(" ")[0]}` : ""}! We're preparing your order.
          </p>

          {!loading && order && (
            <>
              <div className="bg-secondary/50 rounded-2xl p-5 mb-6 text-left space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <FileText className="h-4 w-4" />
                    <span className="text-sm">Order</span>
                  </div>
                  <span className="font-bold text-lg">{displayNumber}</span>
                </div>
                {order.orderForDate && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Date</span>
                    <span className="font-medium">{formatDateLong(order.orderForDate)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Type</span>
                  <span className="font-medium">{order.orderType}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Total</span>
                  <span className="font-bold text-primary">${Number(order.total).toFixed(2)}</span>
                </div>
              </div>

              {order.items.length > 0 && (
                <div className="text-left mb-6 space-y-1.5">
                  {order.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{item.quantity}× {item.menuItemName}</span>
                      <span>${Number(item.lineItemTotal).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {loading && (
            <div className="bg-secondary/50 rounded-2xl p-6 mb-8 flex items-center justify-center gap-3">
              <Package className="text-muted-foreground h-6 w-6 animate-pulse" />
              <span className="text-muted-foreground">Loading order details…</span>
            </div>
          )}

          <p className="text-sm text-muted-foreground mb-8">
            Payment will be collected on {order?.orderType === "Delivery" ? "delivery" : "pickup"}.
          </p>

          <Link href="/">
            <Button size="lg" className="rounded-xl h-14 px-8 font-semibold">
              Back to Menu <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </div>
    </StoreLayout>
  );
}
