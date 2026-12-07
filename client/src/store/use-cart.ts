import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DailyMenuItem } from '@shared/schema';

// Everything the kitchen cooks for one cart line: always-included curries, then
// the customer's choice (or every option when there is nothing to choose).
export function lineCurries(item: DailyMenuItem, chosen?: string[]): string[] | undefined {
  const picked = chosen ?? (item.curryOptions && !item.curryChoiceCount ? item.curryOptions : []);
  const all = [...(item.includedCurries ?? []), ...picked];
  return all.length ? all : undefined;
}

export interface CartItem {
  menuItem: DailyMenuItem;
  quantity: number;
  sideChoice?: "Rotis" | "Rice";
  curryChoices?: string[];
}

export function needsChoice(item: DailyMenuItem): boolean {
  return !!item.curryChoiceCount || item.hasSideChoice;
}

// One cart line per distinct combination of item, side and chosen curries.
export function lineKey(line: { menuItem: DailyMenuItem; sideChoice?: string; curryChoices?: string[] }): string {
  const chosen = line.menuItem.curryChoiceCount ? [...(line.curryChoices ?? [])].sort().join("|") : "";
  return [line.menuItem.id, line.sideChoice ?? "", chosen].join("::");
}

export function effectiveLineTotal(item: CartItem): number {
  const { priceToday, dealQty, dealPrice } = item.menuItem;
  if (dealQty && dealPrice && item.quantity >= dealQty) {
    const deals = Math.floor(item.quantity / dealQty);
    const remainder = item.quantity % dealQty;
    return deals * Number(dealPrice) + remainder * Number(priceToday);
  }
  return Number(priceToday) * item.quantity;
}

export function effectiveUnitPrice(item: CartItem): number {
  return effectiveLineTotal(item) / item.quantity;
}

interface CartStore {
  items: CartItem[];
  selectedDate: string | null;
  orderType: 'Pickup' | 'Delivery';
  deliveryFee: number;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  setOrderType: (type: 'Pickup' | 'Delivery') => void;
  setDeliveryFee: (fee: number) => void;
  setSelectedDate: (date: string) => void;
  addItem: (item: DailyMenuItem, sideChoice?: "Rotis" | "Rice", curryChoices?: string[]) => void;
  removeItem: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getTotal: () => number;
}

export const useCart = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      selectedDate: null,
      orderType: 'Pickup',
      deliveryFee: 0,
      isOpen: false,

      setIsOpen: (isOpen) => set({ isOpen }),
      setOrderType: (type) => set({ orderType: type }),
      setDeliveryFee: (fee) => set({ deliveryFee: fee }),

      setSelectedDate: (date) => {
        const current = get().selectedDate;
        if (current !== date) {
          set({ selectedDate: date, items: [], deliveryFee: 0 });
        }
      },

      addItem: (item, sideChoice, curryChoices) => {
        set((state) => {
          const line = { menuItem: item, quantity: 1, sideChoice, curryChoices };
          const key = lineKey(line);
          if (state.items.some((i) => lineKey(i) === key)) {
            return {
              items: state.items.map((i) => (lineKey(i) === key ? { ...i, quantity: i.quantity + 1 } : i)),
            };
          }
          return { items: [...state.items, line] };
        });
      },

      removeItem: (key) => set((state) => ({
        items: state.items.filter((i) => lineKey(i) !== key),
      })),

      updateQuantity: (key, quantity) => set((state) => ({
        items: quantity > 0
          ? state.items.map((i) => (lineKey(i) === key ? { ...i, quantity } : i))
          : state.items.filter((i) => lineKey(i) !== key),
      })),

      clearCart: () => set({ items: [], deliveryFee: 0 }),

      getSubtotal: () => get().items.reduce((total, item) => total + effectiveLineTotal(item), 0),

      getTotal: () => {
        const subtotal = get().getSubtotal();
        const fee = get().orderType === 'Delivery' ? get().deliveryFee : 0;
        return subtotal + fee;
      },
    }),
    {
      name: 'wits-cart',
      partialize: (state) => ({ items: state.items, orderType: state.orderType, selectedDate: state.selectedDate }),
    }
  )
);
