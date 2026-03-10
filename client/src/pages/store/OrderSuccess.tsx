import { useEffect, useState, useRef } from "react";
import { StoreLayout } from "@/components/layout/StoreLayout";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { CheckCircle2, Clock, ArrowRight, FileText } from "lucide-react";
import { formatDateLong } from "@/hooks/use-settings";
import { useCart } from "@/store/use-cart";

interface OrderSummary {
  id: string;
  orderNumber: string | null;
  orderForDate: string | null;
  orderType: string;
  status: string;
  total: number;
  items: { menuItemName: string; quantity: number; lineItemTotal: number }[];
  customer: { name: string } | null;
}

export default function OrderSuccess() {
  const sessionId = new URLSearchParams(window.location.search).get("session_id");
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [paid, setPaid] = useState(false);
  const [loading, setLoading] = useState(true);
  const [timedOut, setTimedOut] = useState(false);
  const pollCount = useRef(0);
  const hasOrder = useRef(false);
  const { clearCart } = useCart();

  useEffect(() => {
    if (!sessionId) return;
    clearCart();

    const poll = async () => {
      try {
        const res = await fetch(`/api/order/by-session/${sessionId}`);
        if (!res.ok) return false;
        const data = await res.json();

        if (data.paid) setPaid(true);

        if (!data.pending && data.order) {
          setOrder(data.order);
          hasOrder.current = true;
          // Keep polling until Airtable computes the formula-based order number
          if (data.order.orderNumber) {
            setLoading(false);
            return true;
          }
        }
      } catch {
        /* ignore */
      }
      return false;
    };

    const run = async () => {
      const done = await poll();
      if (done) return;

      const interval = setInterval(async () => {
        pollCount.current += 1;
        if (pollCount.current >= 20) {
          clearInterval(interval);
          setLoading(false);
          if (!hasOrder.current) setTimedOut(true);
          return;
        }
        const done = await poll();
        if (done) clearInterval(interval);
      }, 2000);

      return () => clearInterval(interval);
    };

    run();
  }, [sessionId]);

  const displayNumber = order?.orderNumber
    ? `#${order.orderNumber}`
    : "";

  return (
    <StoreLayout>
      <div className="min-h-[60vh] flex flex-col items-center justify-center container mx-auto px-4 py-16">
        <div className="bg-card border border-border/50 rounded-3xl p-8 md:p-12 text-center max-w-xl w-full shadow-2xl shadow-black/5">

          {loading && !timedOut ? (
            <>
              {paid ? (
                <>
                  <div className="w-20 h-20 bg-green-100 dark:bg-green-950 rounded-full flex items-center justify-center mx-auto mb-6">
                    <CheckCircle2 className="h-10 w-10 text-green-600" />
                  </div>
                  <h1 className="text-3xl font-display font-bold mb-3">Payment Received!</h1>
                  <p className="text-muted-foreground mb-8">Creating your order…</p>
                </>
              ) : (
                <>
                  <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Clock className="h-10 w-10 text-primary animate-spin" />
                  </div>
                  <h1 className="text-3xl font-display font-bold mb-3">Verifying Payment…</h1>
                  <p className="text-muted-foreground mb-8">Please wait while we confirm your payment.</p>
                </>
              )}
              <div className="flex justify-center gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="w-2 h-2 rounded-full bg-primary/40 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
            </>
          ) : order ? (
            <>
              <div className="w-20 h-20 bg-green-100 dark:bg-green-950 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="h-10 w-10 text-green-600" />
              </div>
              <h1 className="text-3xl md:text-4xl font-display font-bold mb-3">Order Confirmed!</h1>
              <p className="text-lg text-muted-foreground mb-8">
                Thank you{order.customer?.name ? `, ${order.customer.name.split(" ")[0]}` : ""}! We'll have it ready for you.
              </p>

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
                  <span className="text-muted-foreground">Total paid</span>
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

              <Link href="/">
                <Button size="lg" className="rounded-xl h-14 px-8 font-semibold w-full">
                  Back to Menu <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            </>
          ) : (
            <>
              <div className="w-20 h-20 bg-green-100 dark:bg-green-950 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="h-10 w-10 text-green-600" />
              </div>
              <h1 className="text-3xl font-display font-bold mb-3">Payment Received!</h1>
              <p className="text-muted-foreground mb-6">
                Your order is being processed. It may take a moment to appear.
              </p>
              <p className="text-sm text-muted-foreground mb-8">
                You'll receive a confirmation shortly. If you have any questions, please contact us on WhatsApp.
              </p>
              <Link href="/">
                <Button size="lg" className="rounded-xl h-14 px-8 font-semibold w-full">
                  Back to Menu <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </StoreLayout>
  );
}
