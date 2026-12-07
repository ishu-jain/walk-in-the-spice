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
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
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
          const existing = state.items.find((i) => i.menuItem.id === item.id);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.menuItem.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
              ),
            };
          }
          return { items: [...state.items, { menuItem: item, quantity: 1, sideChoice, curryChoices }] };
        });
      },

      removeItem: (itemId) => set((state) => ({
        items: state.items.filter((i) => i.menuItem.id !== itemId),
      })),

      updateQuantity: (itemId, quantity) => set((state) => ({
        items: quantity > 0
          ? state.items.map((i) => i.menuItem.id === itemId ? { ...i, quantity } : i)
          : state.items.filter((i) => i.menuItem.id !== itemId),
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
