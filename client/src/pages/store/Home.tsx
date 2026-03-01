import { useEffect, useMemo } from "react";
import { Link } from "wouter";
import { StoreLayout } from "@/components/layout/StoreLayout";
import { useCart } from "@/store/use-cart";
import { useSettings, useWeekMenu, isCutoffPassed, isSundayInTz, todayInTz, dateRange, formatDateShort, formatDateLong } from "@/hooks/use-settings";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Clock, AlertCircle, MessageCircle, CalendarDays } from "lucide-react";
import type { DailyMenuItem } from "@shared/schema";
import logoSrc from "@assets/WITS_Logo_Canva_1772373032615.png";

export default function Home() {
  const { data: settings } = useSettings();
  const { addItem, selectedDate, setSelectedDate } = useCart();

  const timezone = settings?.timezone || "Australia/Sydney";
  const isSunday = isSundayInTz(timezone);
  const today = todayInTz(timezone);

  const startDate = settings?.orderableWeekStartDate || null;
  const endDate = settings?.orderableWeekEndDate || null;

  const { data: weekMenu, isLoading } = useWeekMenu(startDate, endDate);

  // All dates in the orderable week that have at least one menu item
  const orderableDates = useMemo(() => {
    if (!startDate || !endDate || !weekMenu) return [];
    const datesWithItems = new Set(weekMenu.map((i) => i.menuDate));
    const allDates = dateRange(startDate, endDate);
    return allDates.filter((d) => {
      if (!datesWithItems.has(d)) return false;
      // Exclude today if past cutoff
      if (d === today && settings && isCutoffPassed(settings.dailyCutoffTime, d, timezone)) return false;
      return true;
    });
  }, [startDate, endDate, weekMenu, settings, today, timezone]);

  // Auto-select the first available date
  useEffect(() => {
    if (orderableDates.length > 0 && (!selectedDate || !orderableDates.includes(selectedDate))) {
      setSelectedDate(orderableDates[0]);
    }
  }, [orderableDates]);

  // Menu for the selected date
  const menuForDate = useMemo(() => {
    if (!weekMenu || !selectedDate) return [];
    return weekMenu.filter((i) => i.menuDate === selectedDate);
  }, [weekMenu, selectedDate]);

  const cutoffPassedToday = settings && selectedDate === today
    ? isCutoffPassed(settings.dailyCutoffTime, today, timezone)
    : false;

  // Group by category
  const categories = useMemo(
    () => Array.from(new Set(menuForDate.map((i) => i.category || "Other"))).sort(),
    [menuForDate]
  );

  return (
    <StoreLayout>
      {/* Hero */}
      <section className="relative pt-12 pb-16 md:pt-20 md:pb-24 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=1920&h=800&fit=crop"
            alt="Indian food"
            className="w-full h-full object-cover object-center opacity-10"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        </div>
        <div className="container relative z-10 mx-auto px-4 max-w-7xl text-center">
          <img
            src={logoSrc}
            alt="Walk In The Spice"
            className="h-32 md:h-44 w-auto mx-auto mb-6 mix-blend-multiply dark:mix-blend-screen"
          />
          <p className="text-xl text-muted-foreground max-w-xl mx-auto mb-8">
            Fresh homemade food, made daily.
          </p>
          <Button
            size="lg"
            className="rounded-full h-12 px-8 text-base shadow-xl shadow-primary/20 hover:-translate-y-1 transition-all"
            onClick={() => document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" })}
          >
            See the Menu
          </Button>
        </div>
      </section>

      {/* Sunday banner */}
      {isSunday && (
        <div className="bg-primary/10 border-y border-primary/20 py-4">
          <div className="container mx-auto px-4 max-w-7xl flex items-center gap-3 text-primary">
            <CalendarDays className="h-5 w-5 shrink-0" />
            <p className="font-semibold">Now taking orders for next week (Mon–Sat). Select your date below.</p>
          </div>
        </div>
      )}

      {/* Menu section */}
      <section id="menu" className="py-12 md:py-16 bg-background">
        <div className="container mx-auto px-4 max-w-7xl">

          {/* Date selector */}
          {!isLoading && orderableDates.length > 0 && (
            <div className="mb-10">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Choose your order date
              </h2>
              <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
                {orderableDates.map((date) => {
                  const isSelected = selectedDate === date;
                  const isToday = date === today;
                  return (
                    <button
                      key={date}
                      data-testid={`button-date-${date}`}
                      onClick={() => setSelectedDate(date)}
                      className={`shrink-0 flex flex-col items-center px-4 py-3 rounded-2xl border-2 transition-all text-sm font-medium ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                          : "border-border bg-card hover:border-primary/40 hover:bg-primary/5"
                      }`}
                    >
                      <span className="font-bold">{formatDateShort(date).split(" ")[0]}</span>
                      <span className="text-xs mt-0.5 opacity-80">{formatDateShort(date).split(" ").slice(1).join(" ")}</span>
                      {isToday && <span className="text-[10px] mt-1 opacity-70">Today</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected date heading */}
          {selectedDate && (
            <div className="mb-8">
              <h2 className="text-2xl md:text-3xl font-display font-bold">
                {selectedDate === today ? "Today's Menu" : `Menu for ${formatDateLong(selectedDate)}`}
              </h2>
              {settings?.pickupWindowText && (
                <div className="flex items-center gap-1.5 text-muted-foreground text-sm mt-1">
                  <Clock className="h-3.5 w-3.5" />
                  {settings.pickupWindowText}
                </div>
              )}
            </div>
          )}

          {/* Cutoff passed for today */}
          {cutoffPassedToday && settings && (
            <div className="mb-8 p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex items-start gap-3 flex-1">
                <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-amber-800 dark:text-amber-300 text-sm font-medium">{settings.afterCutoffMessage}</p>
              </div>
              {settings.whatsappLink && (
                <a href={settings.whatsappLink} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white rounded-xl gap-2 shrink-0">
                    <MessageCircle className="h-4 w-4" /> Message on WhatsApp
                  </Button>
                </a>
              )}
            </div>
          )}

          {/* Loading skeleton */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-card rounded-3xl p-8 border border-border/50">
                  <Skeleton className="h-6 w-3/4 mb-4" />
                  <Skeleton className="h-10 w-full mt-8" />
                </div>
              ))}
            </div>
          ) : !settings ? (
            <div className="text-center py-16 text-muted-foreground">Loading menu…</div>
          ) : !selectedDate || orderableDates.length === 0 ? (
            <div className="text-center py-24 bg-secondary/50 rounded-3xl border border-border/50">
              <h3 className="text-xl font-display font-semibold mb-2">No menu available this week</h3>
              <p className="text-muted-foreground text-sm">Check back soon or message us on WhatsApp.</p>
              {settings.whatsappLink && (
                <a href={settings.whatsappLink} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block">
                  <Button variant="outline" size="sm" className="rounded-xl gap-2">
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </Button>
                </a>
              )}
            </div>
          ) : menuForDate.length === 0 ? (
            <div className="text-center py-24 bg-secondary/50 rounded-3xl border border-border/50">
              <h3 className="text-xl font-display font-semibold mb-2">No items available on this date</h3>
              <p className="text-muted-foreground text-sm">Try selecting a different date above.</p>
            </div>
          ) : (
            categories.map((category) => {
              const items = menuForDate.filter((i) => (i.category || "Other") === category);
              return (
                <div key={category} className="mb-12">
                  <h3 className="text-lg font-display font-bold text-primary mb-4 border-b border-border pb-2">
                    {category}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {items.map((item: DailyMenuItem) => {
                      const soldOut = item.maxQty === 0;
                      const blocked = cutoffPassedToday || soldOut;
                      return (
                        <div
                          key={item.id}
                          data-testid={`card-menu-item-${item.id}`}
                          className="bg-card rounded-3xl p-6 shadow-sm border border-border/50 hover:shadow-lg hover:border-primary/20 transition-all duration-300 flex flex-col group"
                        >
                          <div className="flex-1">
                            <div className="flex justify-between items-start gap-3 mb-2">
                              <h4 className="text-lg font-display font-bold leading-tight group-hover:text-primary transition-colors">
                                {item.menuItemName}
                              </h4>
                              <span className="text-base font-bold bg-secondary px-3 py-1 rounded-full shrink-0">
                                ${Number(item.priceToday).toFixed(2)}
                              </span>
                            </div>
                            {item.maxQty !== null && item.maxQty <= 5 && item.maxQty > 0 && (
                              <p className="text-xs text-amber-600 font-medium">Only {item.maxQty} left!</p>
                            )}
                          </div>
                          <Button
                            data-testid={`button-add-${item.id}`}
                            className="w-full rounded-xl h-11 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground font-semibold shadow-none mt-5 transition-colors"
                            onClick={() => addItem(item)}
                            disabled={blocked}
                          >
                            {soldOut ? "Sold Out" : cutoffPassedToday ? "Orders Closed" : <><Plus className="mr-1.5 h-4 w-4" /> Add to Order</>}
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
