import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { StoreLayout } from "@/components/layout/StoreLayout";
import { useCart } from "@/store/use-cart";
import { useSettings, useWeekMenu, isCutoffPassed, isSundayInTz, todayInTz, dateRange, formatDateShort, formatDateLong } from "@/hooks/use-settings";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Plus, Minus, Clock, AlertCircle, MessageCircle, CalendarDays, Truck, CreditCard, ShoppingBag, ChevronDown, UtensilsCrossed, Flame } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { DailyMenuItem } from "@shared/schema";
export default function Home() {
  const { data: settings } = useSettings();
  const [, setLocation] = useLocation();
  const { addItem, items, updateQuantity, selectedDate, setSelectedDate, orderType, setOrderType, getSubtotal, getTotal } = useCart();
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [pendingSideChoiceItem, setPendingSideChoiceItem] = useState<DailyMenuItem | null>(null);
  const [pendingCurryItem, setPendingCurryItem] = useState<DailyMenuItem | null>(null);
  const [selectedCurries, setSelectedCurries] = useState<string[]>([]);
  const [pendingCurryChoices, setPendingCurryChoices] = useState<string[] | undefined>(undefined);

  function toggleCategory(cat: string) {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  }

  const timezone = settings?.timezone || "Australia/Sydney";
  const isSunday = isSundayInTz(timezone);
  const today = todayInTz(timezone);

  const startDate = settings?.orderableWeekStartDate || null;
  const endDate = settings?.orderableWeekEndDate || null;

  const { data: weekMenu, isLoading } = useWeekMenu(startDate, endDate);
  const { data: categoryOrder = [] } = useQuery<string[]>({ queryKey: ["/api/category-order"] });

  // All dates in the orderable week that have at least one menu item
  const orderableDates = useMemo(() => {
    if (!startDate || !endDate || !weekMenu) return [];
    const datesWithItems = new Set(weekMenu.map((i) => i.menuDate));
    const allDates = dateRange(startDate, endDate);
    return allDates.filter((d) => {
      if (!datesWithItems.has(d)) return false;
      // Exclude days strictly in the past (before today)
      if (d < today) return false;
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

  // Items grouped by category, sorted by Airtable field option order with uncategorised last
  // Deal items are pulled out and placed first under "Deal of the Day"
  const categoryGroups = useMemo((): [string, DailyMenuItem[]][] => {
    if (menuForDate.length === 0) return [];
    const dealItems = menuForDate.filter((i) => i.dealQty && i.dealPrice);
    const nonDealItems = menuForDate.filter((i) => !i.dealQty || !i.dealPrice);
    const grouped = new Map<string, DailyMenuItem[]>();
    for (const item of nonDealItems) {
      const cat = item.category || "Other";
      if (!grouped.has(cat)) grouped.set(cat, []);
      grouped.get(cat)!.push(item);
    }
    const sorted = [...grouped.entries()].sort(([a], [b]) => {
      const ai = categoryOrder.indexOf(a);
      const bi = categoryOrder.indexOf(b);
      if (a === "Other" && b !== "Other") return 1;
      if (b === "Other" && a !== "Other") return -1;
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
    if (dealItems.length > 0) {
      return [["Deal of the Day", dealItems], ...sorted];
    }
    return sorted;
  }, [menuForDate, categoryOrder]);

  // True when the selected date is today AND its cutoff has passed (blocks Add to Order)
  const cutoffPassedToday = settings && selectedDate === today
    ? isCutoffPassed(settings.dailyCutoffTime, today, timezone)
    : false;

  // Show the banner when today is the selected date and its cutoff has passed
  const todayHasMenu = weekMenu?.some((i) => i.menuDate === today) ?? false;
  const isTodayClosed = settings && todayHasMenu && selectedDate === today
    ? isCutoffPassed(settings.dailyCutoffTime, today, timezone)
    : false;



  return (
    <StoreLayout>
      {/* Hero */}
      <section className="relative pt-2 pb-6 md:pt-4 md:pb-10 overflow-hidden bg-background">
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=1920&h=900&fit=crop&q=80"
            alt="Homemade Indian food"
            className="w-full h-full object-cover object-center opacity-[0.13]"
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_40%,transparent_30%,hsl(var(--background))_85%)]" />
          <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
        </div>

        <div className="container relative mx-auto px-4 max-w-3xl text-center">
          <div className="flex items-center justify-center gap-3 mb-5">
            <div className="h-px w-10 bg-primary/50" />
            <span className="text-primary text-[11px] font-semibold uppercase tracking-[0.22em]">
              Homemade &middot; Fresh Daily
            </span>
            <div className="h-px w-10 bg-primary/50" />
          </div>

          <button
            onClick={() => document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" })}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground rounded-full px-8 h-12 text-sm font-semibold tracking-wide shadow-lg shadow-primary/30 hover:bg-primary/90 hover:-translate-y-0.5 transition-all"
          >
            See the Menu
          </button>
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
      <section id="menu" className="pt-8 pb-10 md:pt-10 md:pb-12 bg-background">
        <div className="container mx-auto px-4 max-w-7xl">

          {/* Date selector */}
          {!isLoading && orderableDates.length > 0 && (
            <div className="mb-10">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground mb-3">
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
                      onClick={() => {
                        if (items.length > 0 && date !== selectedDate) {
                          setPendingDate(date);
                        } else {
                          setSelectedDate(date);
                        }
                      }}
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
              <h2 className="text-3xl md:text-4xl font-display font-semibold">
                {selectedDate === today ? "Today's Menu" : `Menu for ${formatDateLong(selectedDate)}`}
              </h2>
              {settings?.pickupWindowText && (
                <div className="flex items-center gap-1.5 text-muted-foreground text-sm mt-2">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  {settings.pickupWindowText}
                </div>
              )}
            </div>
          )}

          {/* Banner: today's ordering is closed — always visible once cutoff passes */}
          {isTodayClosed && settings && (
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
            <div className="space-y-8">
              {categoryGroups.map(([category, catItems]) => {
                const isCollapsed = !expandedCategories.has(category);
                return (
                  <div key={category}>
                    <button
                      data-testid={`category-header-${category}`}
                      onClick={() => toggleCategory(category)}
                      className="w-full flex items-center justify-between gap-3 py-2 px-1 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        {category === "Deal of the Day" && <Flame className="h-4 w-4 text-amber-500" />}
                        <h3 className={`text-xl font-display font-bold tracking-tight ${category === "Deal of the Day" ? "text-amber-600 dark:text-amber-400" : ""}`}>{category}</h3>
                        <span className="text-xs font-medium text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">{catItems.length}</span>
                      </div>
                      <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${isCollapsed ? "" : "rotate-180"}`} />
                    </button>
                    <div className="border-t border-border/50 mb-5" />
                    {!isCollapsed && (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {catItems.map((item: DailyMenuItem) => {
                          const soldOut = item.maxQty === 0;
                          return (
                            <div
                              key={item.id}
                              data-testid={`card-menu-item-${item.id}`}
                              className="bg-card rounded-2xl p-6 border border-border/60 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 flex flex-col group"
                            >
                              <div className="flex-1">
                                <div className="flex justify-between items-start gap-3 mb-2">
                                  <h4 className="text-xl font-display font-semibold leading-tight group-hover:text-primary transition-colors">
                                    {item.menuItemName}
                                  </h4>
                                  <span className="text-sm font-bold text-primary bg-primary/8 border border-primary/20 px-3 py-1 rounded-full shrink-0">
                                    ${Number(item.priceToday).toFixed(2)}
                                  </span>
                                </div>
                                {item.description && (
                                  <p className="text-sm text-muted-foreground leading-relaxed mb-2">{item.description}</p>
                                )}
                                {item.sideItems && (
                                  <div className="flex items-start gap-1.5 mt-2 mb-1 text-sm text-primary/80">
                                    <UtensilsCrossed className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                                    <p><span className="font-semibold">Includes:</span> {item.sideItems}</p>
                                  </div>
                                )}
                                {item.dealQty && item.dealPrice && (
                                  <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                                    <div className="flex items-center gap-1.5 mb-1.5">
                                      <Flame className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                      <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wide">Deal of the Day</span>
                                    </div>
                                    <div className="flex items-baseline gap-2">
                                      <span data-testid={`text-deal-price-${item.id}`} className="text-xl font-bold text-amber-700 dark:text-amber-400">
                                        ${Number(item.dealPrice).toFixed(2)}
                                      </span>
                                      <span data-testid={`text-deal-regular-price-${item.id}`} className="text-sm text-muted-foreground line-through">
                                        ${(Number(item.priceToday) * item.dealQty).toFixed(2)}
                                      </span>
                                      <span className="text-xs text-muted-foreground">for {item.dealQty}</span>
                                    </div>
                                  </div>
                                )}
                                {item.maxQty !== null && item.maxQty <= 5 && item.maxQty > 0 && (
                                  <p className="text-xs text-amber-600 font-medium mt-2">Only {item.maxQty} left</p>
                                )}
                              </div>
                              {(() => {
                                const cartQty = items.find((ci) => ci.menuItem.id === item.id)?.quantity ?? 0;
                                const hasDeal = !!(item.dealQty && item.dealPrice);
                                const addDeal = () => {
                                  const dealUnitPrice = Number(item.dealPrice!) / item.dealQty!;
                                  const dealItem = { ...item, priceToday: dealUnitPrice };
                                  updateQuantity(item.id, 0);
                                  for (let i = 0; i < item.dealQty!; i++) addItem(dealItem);
                                };
                                if (soldOut) {
                                  return (
                                    <button disabled className="w-full rounded-xl h-11 mt-5 text-sm font-semibold border border-border text-muted-foreground opacity-50 cursor-not-allowed">
                                      Sold Out
                                    </button>
                                  );
                                }
                                if (cutoffPassedToday) {
                                  return (
                                    <button disabled className="w-full rounded-xl h-11 mt-5 text-sm font-semibold border border-border text-muted-foreground opacity-50 cursor-not-allowed">
                                      Orders Closed
                                    </button>
                                  );
                                }
                                if (cartQty > 0) {
                                  return (
                                    <div className="mt-5 space-y-2">
                                      <div className="flex items-center justify-between h-11 rounded-xl bg-primary px-1">
                                        <button
                                          data-testid={`button-decrease-${item.id}`}
                                          onClick={() => updateQuantity(item.id, cartQty - 1)}
                                          className="h-9 w-9 rounded-lg flex items-center justify-center text-primary-foreground hover:bg-white/20 transition-all"
                                        >
                                          <Minus className="h-3.5 w-3.5" />
                                        </button>
                                        <span data-testid={`qty-${item.id}`} className="text-sm font-bold text-primary-foreground w-6 text-center">{cartQty}</span>
                                        <button
                                          data-testid={`button-increase-${item.id}`}
                                          onClick={() => addItem(item)}
                                          className="h-9 w-9 rounded-lg flex items-center justify-center text-primary-foreground hover:bg-white/20 transition-all"
                                        >
                                          <Plus className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                      {hasDeal && (
                                        <button
                                          data-testid={`button-add-deal-${item.id}`}
                                          onClick={addDeal}
                                          className="w-full rounded-xl h-10 text-sm font-semibold bg-amber-500 hover:bg-amber-600 text-white transition-all flex items-center justify-center gap-1.5"
                                        >
                                          <Flame className="h-3.5 w-3.5" />
                                          Get Deal · {item.dealQty}× for ${Number(item.dealPrice).toFixed(2)}
                                        </button>
                                      )}
                                    </div>
                                  );
                                }
                                return (
                                  <div className="mt-5 space-y-2">
                                    <button
                                      data-testid={`button-add-${item.id}`}
                                      className="w-full rounded-xl h-11 text-sm font-semibold tracking-wide transition-all border border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground hover:border-primary hover:shadow-md hover:shadow-primary/20 hover:-translate-y-0.5"
                                      onClick={() => {
                                        if (item.curryChoiceCount && item.curryChoiceCount > 0) {
                                          // Show curry picker; side choice dialog follows if needed
                                          setPendingCurryItem(item);
                                          setSelectedCurries([]);
                                        } else if (item.curryOptions?.length) {
                                          // Fixed curries — auto-include all, no dialog needed
                                          const autoCurries = item.curryOptions;
                                          if (item.hasSideChoice) {
                                            setPendingCurryChoices(autoCurries);
                                            setPendingSideChoiceItem(item);
                                          } else {
                                            addItem(item, undefined, autoCurries);
                                          }
                                        } else if (item.hasSideChoice) {
                                          setPendingSideChoiceItem(item);
                                        } else {
                                          addItem(item);
                                        }
                                      }}
                                    >
                                      <span className="flex items-center justify-center gap-1.5"><Plus className="h-3.5 w-3.5" /> Add to Order</span>
                                    </button>
                                    {hasDeal && (
                                      <button
                                        data-testid={`button-add-deal-${item.id}`}
                                        onClick={addDeal}
                                        className="w-full rounded-xl h-10 text-sm font-semibold bg-amber-500 hover:bg-amber-600 text-white transition-all flex items-center justify-center gap-1.5"
                                      >
                                        <Flame className="h-3.5 w-3.5" />
                                        Get Deal · {item.dealQty}× for ${Number(item.dealPrice).toFixed(2)}
                                      </button>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Bottom checkout panel — shown when cart has items */}
          {items.length > 0 && !cutoffPassedToday && (
            <div className="mt-10 bg-card border border-border/60 rounded-3xl p-6 md:p-8 shadow-xl">
              <div className="flex items-center gap-2 mb-6">
                <ShoppingBag className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-display font-bold">Ready to order?</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                {/* Pickup / Delivery selector */}
                <div>
                  <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">How would you like your order?</p>
                  <RadioGroup
                    value={orderType}
                    onValueChange={(v) => setOrderType(v as "Pickup" | "Delivery")}
                    className="grid grid-cols-2 gap-3"
                    data-testid="radio-order-type"
                  >
                    {(["Pickup", "Delivery"] as const).map((type) => (
                      <div key={type}>
                        <RadioGroupItem value={type} id={`home-${type}`} className="peer sr-only" />
                        <Label
                          htmlFor={`home-${type}`}
                          data-testid={`label-order-type-${type.toLowerCase()}`}
                          className="flex flex-col items-center justify-center rounded-xl border-2 border-border bg-background p-4 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 cursor-pointer transition-all"
                        >
                          {type === "Pickup" ? <Clock className="mb-1.5 h-5 w-5 text-primary" /> : <Truck className="mb-1.5 h-5 w-5 text-primary" />}
                          <span className="font-semibold">{type}</span>
                          <span className="text-xs text-muted-foreground mt-0.5">
                            {type === "Pickup"
                              ? (settings?.pickupWindowText || "Free")
                              : `Min. $${(settings?.deliveryMinimumSubtotal || 0).toFixed(2)} order`}
                          </span>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>

                {/* Order summary + button */}
                <div>
                  <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Order Summary</p>
                  <div className="space-y-2 text-sm mb-4">
                    {items.map((ci) => (
                      <div key={ci.menuItem.id} className="flex justify-between items-start gap-2 text-muted-foreground">
                        <div>
                          <span>
                            {ci.quantity}× {ci.menuItem.menuItemName}
                            {ci.sideChoice && (
                              <span className="ml-1.5 text-xs text-primary/70 font-medium">
                                ({ci.sideChoice === "Rotis" ? "Rotis 🫓" : "Rice 🍚"})
                              </span>
                            )}
                          </span>
                          {ci.curryChoices && ci.curryChoices.length > 0 && (
                            <p className="text-xs text-muted-foreground/80 mt-0.5">{ci.curryChoices.join(", ")}</p>
                          )}
                        </div>
                        <span className="shrink-0">${(Number(ci.menuItem.priceToday) * ci.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                  <Separator className="my-3" />
                  <div className="flex justify-between font-bold text-lg mb-5">
                    <span>Total</span>
                    <span className="text-primary">${getTotal().toFixed(2)}</span>
                  </div>
                  <Button
                    data-testid="button-checkout-bottom"
                    className="w-full h-13 rounded-xl text-base font-bold shadow-lg shadow-primary/20 gap-2"
                    onClick={() => { setLocation("/checkout"); window.scrollTo({ top: 0, behavior: "instant" }); }}
                  >
                    <CreditCard className="h-5 w-5" />
                    Proceed to Checkout · ${getTotal().toFixed(2)}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
      {/* Curry Picker Dialog */}
      <Dialog
        open={!!pendingCurryItem}
        onOpenChange={(open) => {
          if (!open) { setPendingCurryItem(null); setSelectedCurries([]); }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              Choose {pendingCurryItem?.curryChoiceCount} {pendingCurryItem?.curryChoiceCount === 1 ? "Curry" : "Curries"}
            </DialogTitle>
            <DialogDescription>
              {pendingCurryItem?.menuItemName} — pick {pendingCurryItem?.curryChoiceCount} to go with your meal.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2 mt-3">
            {pendingCurryItem?.curryOptions?.map((curry) => {
              const chosen = selectedCurries.includes(curry);
              return (
                <button
                  key={curry}
                  data-testid={`button-curry-option-${curry.replace(/\s+/g, "-").toLowerCase()}`}
                  onClick={() => {
                    setSelectedCurries((prev) => {
                      if (prev.includes(curry)) return prev.filter((c) => c !== curry);
                      if (prev.length >= (pendingCurryItem?.curryChoiceCount ?? 1)) return prev;
                      return [...prev, curry];
                    });
                  }}
                  className={`px-4 py-2 rounded-full text-sm font-medium border-2 transition-all ${
                    chosen
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card hover:border-primary/50"
                  }`}
                >
                  {curry}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {selectedCurries.length} / {pendingCurryItem?.curryChoiceCount} selected
          </p>
          <Button
            data-testid="button-curry-confirm"
            className="w-full mt-4"
            disabled={selectedCurries.length !== (pendingCurryItem?.curryChoiceCount ?? 0)}
            onClick={() => {
              if (!pendingCurryItem) return;
              const choices = [...selectedCurries];
              if (pendingCurryItem.hasSideChoice) {
                setPendingCurryChoices(choices);
                setPendingSideChoiceItem(pendingCurryItem);
              } else {
                addItem(pendingCurryItem, undefined, choices);
              }
              setPendingCurryItem(null);
              setSelectedCurries([]);
            }}
          >
            Confirm
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pendingSideChoiceItem} onOpenChange={(open) => { if (!open) setPendingSideChoiceItem(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Choose your side</DialogTitle>
            <DialogDescription>
              {pendingSideChoiceItem?.menuItemName} — pick one side to go with your meal.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <button
              data-testid="button-side-choice-rotis"
              onClick={() => {
                if (pendingSideChoiceItem) {
                  addItem(pendingSideChoiceItem, "Rotis", pendingCurryChoices);
                  setPendingSideChoiceItem(null);
                  setPendingCurryChoices(undefined);
                }
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card hover:border-primary hover:bg-primary/5 transition-all p-5 h-28 text-center"
            >
              <span className="text-3xl">🫓</span>
              <span className="font-semibold text-sm leading-tight">Rotis</span>
            </button>
            <button
              data-testid="button-side-choice-rice"
              onClick={() => {
                if (pendingSideChoiceItem) {
                  addItem(pendingSideChoiceItem, "Rice", pendingCurryChoices);
                  setPendingSideChoiceItem(null);
                  setPendingCurryChoices(undefined);
                }
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card hover:border-primary hover:bg-primary/5 transition-all p-5 h-28 text-center"
            >
              <span className="text-3xl">🍚</span>
              <span className="font-semibold text-sm leading-tight">Rice</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!pendingDate} onOpenChange={(open) => { if (!open) setPendingDate(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change your order date?</AlertDialogTitle>
            <AlertDialogDescription>
              You can only order for one date at a time. Switching to{" "}
              <strong>{pendingDate ? formatDateLong(pendingDate) : ""}</strong> will
              clear your current cart. Do you want to continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingDate(null)}>Keep current date</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDate) setSelectedDate(pendingDate);
                setPendingDate(null);
              }}
            >
              Yes, change date
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </StoreLayout>
  );
}
