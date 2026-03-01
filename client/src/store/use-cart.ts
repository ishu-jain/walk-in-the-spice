import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MenuItem } from '@shared/schema';

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
}

interface CartStore {
  items: CartItem[];
  orderType: 'pickup' | 'delivery';
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  setOrderType: (type: 'pickup' | 'delivery') => void;
  addItem: (item: MenuItem) => void;
  removeItem: (itemId: number) => void;
  updateQuantity: (itemId: number, quantity: number) => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getTotal: () => number;
}

const DELIVERY_CHARGE = 5.00;

export const useCart = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      orderType: 'pickup',
      isOpen: false,
      
      setIsOpen: (isOpen) => set({ isOpen }),
      
      setOrderType: (type) => set({ orderType: type }),
      
      addItem: (item) => {
        set((state) => {
          const existingItem = state.items.find((i) => i.menuItem.id === item.id);
          if (existingItem) {
            return {
              items: state.items.map((i) =>
                i.menuItem.id === item.id
                  ? { ...i, quantity: i.quantity + 1 }
                  : i
              ),
              isOpen: true,
            };
          }
          return { items: [...state.items, { menuItem: item, quantity: 1 }], isOpen: true };
        });
      },
      
      removeItem: (itemId) => {
        set((state) => ({
          items: state.items.filter((i) => i.menuItem.id !== itemId),
        }));
      },
      
      updateQuantity: (itemId, quantity) => {
        set((state) => ({
          items: quantity > 0 
            ? state.items.map((i) => i.menuItem.id === itemId ? { ...i, quantity } : i)
            : state.items.filter((i) => i.menuItem.id !== itemId),
        }));
      },
      
      clearCart: () => set({ items: [] }),
      
      getSubtotal: () => {
        return get().items.reduce((total, item) => {
          return total + (Number(item.menuItem.price) * item.quantity);
        }, 0);
      },
      
      getTotal: () => {
        const subtotal = get().getSubtotal();
        const deliveryCharge = get().orderType === 'delivery' ? DELIVERY_CHARGE : 0;
        return subtotal + deliveryCharge;
      }
    }),
    {
      name: 'food-order-cart',
      partialize: (state) => ({ items: state.items, orderType: state.orderType }),
    }
  )
);
