import { useState, useEffect } from "react";
import { StoreLayout } from "@/components/layout/StoreLayout";
import { useDailyMenu } from "@/hooks/use-menu-items";
import { useCart } from "@/store/use-cart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Plus, Clock, AlertCircle } from "lucide-react";
import type { DailyMenuItem, AppSettings } from "@shared/schema";

function useSettings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  useEffect(() => {
    fetch("/api/settings").then(r => r.json()).then(setSettings).catch(() => {});
  }, []);
  return settings;
}

function isCutoffPassed(cutoffTime: string, timezone: string) {
  try {
    const now = new Date();
    const [h, m] = cutoffTime.split(":").map(Number);
    const cutoff = new Date();
    cutoff.setHours(h, m, 0, 0);
    return now > cutoff;
  } catch {
    return false;
  }
}

export default function Home() {
  const { data: dailyMenu, isLoading } = useDailyMenu();
  const { addItem } = useCart();
  const settings = useSettings();

  const cutoffPassed = settings ? isCutoffPassed(settings.dailyCutoffTime, settings.timezone) : false;

  // Group by category
  const categories = dailyMenu
    ? Array.from(new Set(dailyMenu.map(i => i.category || "Other"))).sort()
    : [];

  const todayStr = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <StoreLayout>
      {/* Hero */}
      <section className="relative pt-12 pb-20 md:pt-24 md:pb-32 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=1920&h=800&fit=crop"
            alt="Indian food"
            className="w-full h-full object-cover object-center opacity-10"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        </div>
        <div className="container relative z-10 mx-auto px-4 max-w-7xl text-center">
          {settings && (
            <Badge className={`mb-6 px-4 py-1.5 text-sm rounded-full border ${cutoffPassed ? "bg-destructive/10 text-destructive border-destructive/20" : "bg-primary/10 text-primary border-primary/20"}`}>
              <Clock className="mr-1.5 h-3.5 w-3.5 inline" />
              {cutoffPassed ? settings.afterCutoffMessage : `Order by ${settings.dailyCutoffTime} today`}
            </Badge>
          )}
          <h1 className="text-5xl md:text-7xl font-display font-extrabold text-foreground mb-6 leading-tight max-w-4xl mx-auto">
            Walk In The Spice<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-amber-500">
              Fresh homemade food, daily.
            </span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
            {todayStr} — {isLoading ? "Loading today's menu…" : `${dailyMenu?.length ?? 0} items available today`}
          </p>
          <Button
            size="lg"
            className="rounded-full h-14 px-8 text-lg shadow-xl shadow-primary/20 hover:-translate-y-1 transition-all"
            onClick={() => document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" })}
          >
            See Today's Menu
          </Button>
        </div>
      </section>

      {/* Cutoff banner */}
      {cutoffPassed && settings && (
        <div className="bg-destructive/10 border-y border-destructive/20 py-4">
          <div className="container mx-auto px-4 max-w-7xl flex items-center gap-3 text-destructive">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p className="font-medium">{settings.afterCutoffMessage}</p>
          </div>
        </div>
      )}

      {/* Menu */}
      <section id="menu" className="py-16 md:py-24 bg-background">
        <div className="container mx-auto px-4 max-w-7xl">
          <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">Today's Menu</h2>
          <p className="text-muted-foreground mb-12">Fresh, made daily. Order before {settings?.dailyCutoffTime ?? "cutoff"}.</p>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="bg-card rounded-3xl p-8 border border-border/50">
                  <Skeleton className="h-6 w-3/4 mb-4" />
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-10 w-full mt-8" />
                </div>
              ))}
            </div>
          ) : dailyMenu?.length === 0 ? (
            <div className="text-center py-24 bg-secondary/50 rounded-3xl border border-border/50">
              <h3 className="text-2xl font-display font-semibold mb-2">No items available today</h3>
              <p className="text-muted-foreground">Please check back soon or contact us.</p>
            </div>
          ) : (
            categories.map(category => {
              const items = dailyMenu!.filter(i => (i.category || "Other") === category);
              return (
                <div key={category} className="mb-14">
                  <h3 className="text-xl font-display font-bold text-primary mb-6 border-b border-border pb-2">{category}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {items.map((item: DailyMenuItem) => {
                      const soldOut = item.maxQty === 0;
                      return (
                        <div
                          key={item.id}
                          data-testid={`card-menu-item-${item.id}`}
                          className="bg-card rounded-3xl p-8 shadow-sm border border-border/50 hover:shadow-xl hover:border-primary/20 transition-all duration-300 flex flex-col group"
                        >
                          <div className="flex-1">
                            <div className="flex justify-between items-start gap-4 mb-3">
                              <h4 className="text-xl font-display font-bold leading-tight group-hover:text-primary transition-colors">
                                {item.menuItemName}
                              </h4>
                              <span className="text-lg font-bold text-foreground bg-secondary px-3 py-1 rounded-full shrink-0">
                                £{Number(item.priceToday).toFixed(2)}
                              </span>
                            </div>
                            {item.maxQty !== null && item.maxQty <= 5 && item.maxQty > 0 && (
                              <p className="text-xs text-amber-600 font-medium mb-2">Only {item.maxQty} left!</p>
                            )}
                          </div>
                          <Button
                            data-testid={`button-add-${item.id}`}
                            className="w-full rounded-xl h-12 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground font-semibold shadow-none mt-6 transition-colors"
                            onClick={() => addItem(item)}
                            disabled={cutoffPassed || soldOut}
                          >
                            {soldOut ? "Sold Out" : cutoffPassed ? "Ordering Closed" : <><Plus className="mr-2 h-5 w-5" /> Add to Order</>}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </StoreLayout>
  );
}
