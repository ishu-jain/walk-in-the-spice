import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { DailyMenuItem } from "@shared/schema";

interface Props {
  item: DailyMenuItem | null;
  onClose: () => void;
  onAdd: (item: DailyMenuItem, sideChoice?: "Rotis" | "Rice", curryChoices?: string[]) => void;
}

// Asks for whatever an item needs (curries first, then rotis or rice) and adds one portion.
export function ItemChoiceDialog({ item, onClose, onAdd }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [curriesDone, setCurriesDone] = useState(false);

  useEffect(() => {
    setSelected([]);
    setCurriesDone(false);
  }, [item]);

  if (!item) return null;

  const count = item.curryChoiceCount ?? 0;
  const pickingCurries = count > 0 && !curriesDone;

  const finish = (side?: "Rotis" | "Rice") => {
    onAdd(item, side, count > 0 ? selected : undefined);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm">
        {pickingCurries ? (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl">
                Choose {count} {count === 1 ? "Curry" : "Curries"}
              </DialogTitle>
              <DialogDescription>
                {item.menuItemName} — pick {count} to go with your meal.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap gap-2 mt-3">
              {item.curryOptions?.map((curry) => {
                const chosen = selected.includes(curry);
                return (
                  <button
                    key={curry}
                    data-testid={`button-curry-option-${curry.replace(/\s+/g, "-").toLowerCase()}`}
                    onClick={() => {
                      setSelected((prev) => {
                        if (prev.includes(curry)) return prev.filter((c) => c !== curry);
                        if (count === 1) return [curry];
                        if (prev.length >= count) return prev;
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
              {selected.length} / {count} selected
            </p>
            <Button
              data-testid="button-curry-confirm"
              className="w-full mt-4"
              disabled={selected.length !== count}
              onClick={() => (item.hasSideChoice ? setCurriesDone(true) : finish())}
            >
              Confirm
            </Button>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl">Choose your side</DialogTitle>
              <DialogDescription>
                {item.menuItemName} — pick one side to go with your meal.
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3 mt-2">
              {(["Rotis", "Rice"] as const).map((side) => (
                <button
                  key={side}
                  data-testid={`button-side-choice-${side.toLowerCase()}`}
                  onClick={() => finish(side)}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card hover:border-primary hover:bg-primary/5 transition-all p-5 h-28 text-center"
                >
                  <span className="text-3xl">{side === "Rotis" ? "🫓" : "🍚"}</span>
                  <span className="font-semibold text-sm leading-tight">{side}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
