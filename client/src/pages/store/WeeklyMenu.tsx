import { useMemo, useState } from "react";
import { StoreLayout } from "@/components/layout/StoreLayout";
import { useSettings, useWeekMenu, dateRange, formatDateShort, formatDateLong, isCutoffPassed, todayInTz } from "@/hooks/use-settings";
import { useCart, needsChoice } from "@/store/use-cart";
import { ItemChoiceDialog } from "@/components/ItemChoiceDialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, CalendarDays } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import type { DailyMenuItem } from "@shared/schema";

export default function WeeklyMenu() {
  const { data: settings } = useSettings();
  const startDate = settings?.orderableWeekStartDate || null;
  const endDate = settings?.orderableWeekEndDate || null;
  const timezone = settings?.timezone || "Australia/Sydney";
  const { data: weekMenu, isLoading } = useWeekMenu(startDate, endDate);
  const { addItem, selectedDate, setSelectedDate, items } = useCart();

  const [activeDay, setActiveDay] = useState<string | null>(null);
  const [pendingEntry, setPendingEntry] = useState<DailyMenuItem | null>(null);

  const [choosingItem, setChoosingItem] = useState<DailyMenuItem | null>(null);

  const today = todayInTz(timezone);
  const add = (entry: DailyMenuItem) => (needsChoice(entry) ? setChoosingItem(entry) : addItem(entry));
  const qtyInCart = (id: string) => items.filter((ci) => ci.menuItem.id === id).reduce((n, ci) => n + ci.quantity, 0);

  const dates = useMemo(() => {
    if (!startDate || !endDate) return [];
    return dateRange(startDate, endDate);
  }, [startDate, endDate]);

  const currentActiveDay = activeDay ?? dates[0] ?? null;

  const allRows = useMemo((): { name: string; category: string | null }[] => {
    if (!weekMenu) return [];
    const seen = new Map<string, string | null>();
    for (const item of weekMenu) {
      const key = `${item.menuItemName}|||${item.category ?? ""}`;
      if (!seen.has(key)) seen.set(key, item.category);
    }
    return [...seen.entries()]
      .map(([key, category]) => ({ name: key.split("|||")[0], category }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [weekMenu]);

  const itemMap = useMemo((): Map<string, Map<string, DailyMenuItem>> => {
    const map = new Map<string, Map<string, DailyMenuItem>>();
    for (const item of weekMenu ?? []) {
      const key = `${item.menuItemName}|||${item.category ?? ""}`;
      if (!map.has(key)) map.set(key, new Map());
      map.get(key)!.set(item.menuDate, item);
    }
    return map;
  }, [weekMenu]);

  function isAddEnabled(entry: DailyMenuItem): boolean {
    if (!entry.available) return false;
    if (!entry.orderingEnabled) return false;
    if (entry.maxQty === 0) return false;
    if (settings && entry.menuDate === today) {
      if (isCutoffPassed(settings.dailyCutoffTime, entry.menuDate, timezone)) return false;
    }
    return true;
  }

  function handleAdd(entry: DailyMenuItem) {
    if (items.length > 0 && selectedDate !== entry.menuDate) {
      setPendingEntry(entry);
    } else {
      if (selectedDate !== entry.menuDate) setSelectedDate(entry.menuDate);
      add(entry);
    }
  }

  return (
    <StoreLayout>
      <div className="container mx-auto px-4 max-w-7xl py-16 md:py-20">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="h-px w-10 bg-primary/50" />
          <span className="text-primary text-[11px] font-semibold uppercase tracking-[0.22em]">This Week</span>
          <div className="h-px w-10 bg-primary/50" />
        </div>

        <h1 className="text-4xl md:text-5xl font-display font-semibold text-center mb-4" data-testid="heading-weekly-menu">
          Weekly Menu
        </h1>

        <p className="text-muted-foreground text-center text-base leading-relaxed mb-12 max-w-xl mx-auto">
          Here's what's on offer this week. Prices shown per portion. Use the homepage to add items to your order.
        </p>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : !weekMenu || allRows.length === 0 ? (
          <div className="text-center py-24 bg-secondary/50 rounded-3xl border border-border/50">
            <CalendarDays className="h-12 w-12 mx-auto text-muted-foreground opacity-40 mb-4" />
            <h3 className="text-xl font-display font-semibold mb-2">No menu available yet</h3>
            <p className="text-muted-foreground text-sm">Check back soon — the weekly menu is updated every Sunday.</p>
          </div>
        ) : (
          <>
            {/* Desktop: scrollable table with full date range as columns */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-border/60 bg-card">
              <table className="w-full text-sm border-collapse" data-testid="table-weekly-menu">
                <thead>
                  <tr className="border-b border-border/60 bg-secondary/40">
                    <th className="text-left py-4 px-5 font-semibold text-foreground min-w-[160px]">Item</th>
                    <th className="text-left py-4 px-3 font-semibold text-foreground min-w-[110px]">Category</th>
                    {dates.map((date) => (
                      <th
                        key={date}
                        className="py-4 px-4 font-semibold text-center text-foreground min-w-[120px]"
                        data-testid={`th-date-${date}`}
                      >
                        {formatDateShort(date)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allRows.map(({ name, category }, rowIdx) => {
                    const rowKey = `${name}|||${category ?? ""}`;
                    return (
                      <tr
                        key={rowKey}
                        className={`border-b border-border/40 last:border-0 ${rowIdx % 2 === 0 ? "" : "bg-secondary/20"}`}
                        data-testid={`row-item-${name}`}
                      >
                        <td className="py-3.5 px-5 font-medium text-foreground">{name}</td>
                        <td className="py-3.5 px-3 text-muted-foreground text-xs">{category ?? "—"}</td>
                        {dates.map((date) => {
                          const entry = itemMap.get(rowKey)?.get(date);
                          const cartQty = entry ? qtyInCart(entry.id) : 0;
                          const canAdd = entry ? isAddEnabled(entry) : false;
                          return (
                            <td
                              key={date}
                              className="py-3.5 px-4 text-center"
                              data-testid={`cell-${name}-${date}`}
                            >
                              {entry ? (
                                <div className="flex flex-col items-center gap-1.5">
                                  <span className="font-semibold text-primary text-sm">
                                    ${Number(entry.priceToday).toFixed(2)}
                                  </span>
                                  {canAdd && (
                                    <button
                                      data-testid={`button-menu-add-${entry.id}`}
                                      onClick={() => handleAdd(entry)}
                                      className="flex items-center gap-1 text-xs text-primary border border-primary/30 rounded-lg px-2.5 py-1 hover:bg-primary hover:text-primary-foreground transition-all"
                                    >
                                      {cartQty > 0 ? (
                                        <span className="font-bold">{cartQty}×</span>
                                      ) : (
                                        <Plus className="h-3 w-3" />
                                      )}
                                      Add
                                    </button>
                                  )}
                                  {!canAdd && entry && (
                                    <span className="text-[10px] text-muted-foreground">
                                      {entry.maxQty === 0 ? "Sold out" : "Closed"}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-muted-foreground/50 text-base">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile: day-by-day tabs */}
            <div className="md:hidden" data-testid="mobile-weekly-menu">
              <div className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-1 px-1">
                {dates.map((date) => (
                  <button
                    key={date}
                    data-testid={`tab-day-${date}`}
                    onClick={() => setActiveDay(date)}
                    className={`shrink-0 flex flex-col items-center px-4 py-3 rounded-2xl border-2 transition-all text-sm font-medium ${
                      currentActiveDay === date
                        ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                        : "border-border bg-card hover:border-primary/40"
                    }`}
                  >
                    <span className="font-bold">{formatDateShort(date).split(" ")[0]}</span>
                    <span className="text-xs mt-0.5 opacity-80">{formatDateShort(date).split(" ").slice(1).join(" ")}</span>
                  </button>
                ))}
              </div>

              {currentActiveDay && (
                <div className="space-y-3">
                  <h2 className="text-lg font-display font-semibold text-muted-foreground mb-4">
                    {formatDateLong(currentActiveDay)}
                  </h2>
                  {(() => {
                    const dayRows = allRows
                      .map(({ name, category }) => {
                        const rowKey = `${name}|||${category ?? ""}`;
                        return { name, category, entry: itemMap.get(rowKey)?.get(currentActiveDay) };
                      })
                      .filter(({ entry }) => !!entry);

                    if (dayRows.length === 0) {
                      return (
                        <div className="text-center py-12 text-muted-foreground text-sm">
                          No items available on this day.
                        </div>
                      );
                    }

                    return dayRows.map(({ name, category, entry }) => {
                      const cartQty = entry ? qtyInCart(entry!.id) : 0;
                      const canAdd = entry ? isAddEnabled(entry) : false;
                      return (
                        <div
                          key={`${name}-${category}`}
                          className="bg-card border border-border/60 rounded-xl px-5 py-4 flex items-center justify-between gap-4"
                          data-testid={`mobile-row-${name}`}
                        >
                          <div>
                            <p className="font-medium text-foreground text-sm">{name}</p>
                            {category && (
                              <p className="text-xs text-muted-foreground mt-0.5">{category}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-semibold text-primary text-sm">
                              ${Number(entry!.priceToday).toFixed(2)}
                            </span>
                            {canAdd ? (
                              <button
                                data-testid={`button-mobile-add-${entry!.id}`}
                                onClick={() => handleAdd(entry!)}
                                className="flex items-center gap-1 text-xs text-primary border border-primary/30 rounded-lg px-3 py-1.5 hover:bg-primary hover:text-primary-foreground transition-all"
                              >
                                {cartQty > 0 ? (
                                  <span className="font-bold">{cartQty}×</span>
                                ) : (
                                  <Plus className="h-3 w-3" />
                                )}
                                Add
                              </button>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                {entry!.maxQty === 0 ? "Sold out" : "Closed"}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>
          </>
        )}

        <div className="mt-10 text-center">
          <p className="text-xs text-muted-foreground">
            Menu is updated weekly. Availability may change. You can add items directly from this page or visit the{" "}
            <a href="/" className="text-primary hover:underline">homepage</a> for the full ordering experience.
          </p>
        </div>
      </div>

      <ItemChoiceDialog item={choosingItem} onClose={() => setChoosingItem(null)} onAdd={addItem} />

      <AlertDialog open={!!pendingEntry} onOpenChange={(open) => { if (!open) setPendingEntry(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change your order date?</AlertDialogTitle>
            <AlertDialogDescription>
              You can only order for one date at a time. Switching to{" "}
              <strong>{pendingEntry ? formatDateLong(pendingEntry.menuDate) : ""}</strong> will
              clear your current cart. Do you want to continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingEntry(null)}>Keep current date</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingEntry) {
                  setSelectedDate(pendingEntry.menuDate);
                  add(pendingEntry);
                }
                setPendingEntry(null);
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
