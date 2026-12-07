// API-facing type definitions for Walk In The Spice

export interface AppSettings {
  id: string;
  timezone: string;
  dailyCutoffTime: string;  // e.g. "12:00 PM"
  afterCutoffMessage: string;
  whatsappLink: string | null;
  deliveryMinimumSubtotal: number;
  pickupAddress: string;
  pickupWindowText: string;
  orderableWeekStartDate: string | null;  // YYYY-MM-DD
  orderableWeekEndDate: string | null;    // YYYY-MM-DD
}

export interface DeliveryZone {
  id: string;
  postcode: string;
  deliveryFee: number;
  notes: string | null;
}

export interface MenuItem {
  id: string;
  name: string;
  defaultPrice: number;
  active: boolean;
  isRegular: boolean;
  category: string | null;
  hasSideChoice: boolean;
}

export interface DailyMenuItem {
  id: string;
  menuDate: string;
  menuItemId: string | null;
  menuItemName: string;
  description: string | null;
  priceToday: number;
  available: boolean;
  orderingEnabled: boolean;
  maxQty: number | null;
  category: string | null;
  sideItems: string | null;
  dealQty: number | null;
  dealPrice: number | null;
  hasSideChoice: boolean;
  curryOptions: string[] | null;
  curryChoiceCount: number | null;
  curryServingSize: number;
  includedCurries: string[] | null;
}

export interface Customer {
  id: string;
  name: string;
  mobileRaw: string;
  email: string | null;
  totalOrders?: number;
}

export interface OrderItem {
  id: string;
  menuItemName: string;
  quantity: number;
  specialInstructions: string | null;
  lineItemTotal: number;
  sideChoice?: "Rotis" | "Rice" | null;
  curryChoices?: string[] | null;
}

export interface Order {
  id: string;
  orderNumber: number | null;
  createdAt: string | null;
  orderForDate: string | null;
  customer: Customer | null;
  orderType: string;
  deliveryPostcode: string | null;
  deliveryAddress: string | null;
  deliveryFee: number;
  subtotal: number;
  total: number;
  paymentStatus: string;
  status: string;
  notes: string | null;
  items: OrderItem[];
}

export interface CreateOrderRequest {
  customer: {
    name: string;
    mobileRaw: string;
    email?: string;
  };
  orderForDate: string;
  orderType: "Delivery" | "Pickup";
  deliveryPostcode?: string;
  deliveryAddress?: string;
  deliveryFee: number;
  spiceLevel?: string;
  notes?: string;
  items: {
    menuItemName: string;
    quantity: number;
    priceEach: number;
    specialInstructions?: string;
  }[];
}
