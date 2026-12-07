// Drizzle Postgres schema — the source of truth for storage.
// shared/schema.ts holds the API-facing TS interfaces these tables are mapped to.

import { pgTable, pgEnum, uuid, text, integer, numeric, boolean, timestamp, date, unique } from "drizzle-orm/pg-core";

export const orderTypeEnum = pgEnum("order_type", ["Delivery", "Pickup"]);
export const orderStatusEnum = pgEnum("order_status", [
  "New", "Pending", "Confirmed", "Preparing", "Ready", "Delivered", "Cancelled",
]);
export const sideChoiceEnum = pgEnum("side_choice", ["Rotis", "Rice"]);

// Single-row table — app always reads the first (only) row.
export const settings = pgTable("settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  timezone: text("timezone").notNull().default("Australia/Sydney"),
  dailyCutoffTime: text("daily_cutoff_time").notNull().default("12:00 PM"),
  afterCutoffMessage: text("after_cutoff_message").notNull().default("Ordering is closed for today."),
  whatsappLink: text("whatsapp_link"),
  deliveryMinimumSubtotal: numeric("delivery_minimum_subtotal", { precision: 10, scale: 2 }).notNull().default("0"),
  pickupAddress: text("pickup_address").notNull().default(""),
  pickupWindowText: text("pickup_window_text").notNull().default(""),
  orderableWeekStartDate: date("orderable_week_start_date"),
  orderableWeekEndDate: date("orderable_week_end_date"),
});

export const deliveryZones = pgTable("delivery_zones", {
  id: uuid("id").primaryKey().defaultRandom(),
  postcode: text("postcode").notNull(),
  name: text("name").notNull().default(""), // suburb; blank = postcode-wide fallback zone
  deliveryFee: numeric("delivery_fee", { precision: 10, scale: 2 }).notNull().default("0"),
  active: boolean("active").notNull().default(true),
  notes: text("notes"),
});

// Replaces the Airtable meta-API call that read single-select choice order.
export const categories = pgTable("categories", {
  name: text("name").primaryKey(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const menuItems = pgTable("menu_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  defaultPrice: numeric("default_price", { precision: 10, scale: 2 }).notNull().default("0"),
  active: boolean("active").notNull().default(true),
  isRegular: boolean("is_regular").notNull().default(false),
  category: text("category"),
  hasSideChoice: boolean("has_side_choice").notNull().default(false),
  curryOptions: text("curry_options").array(),
  curryChoiceCount: integer("curry_choice_count"),
  curryServingSize: integer("curry_serving_size").notNull().default(1),
  rotiCount: integer("roti_count").notNull().default(0),
  parathaCount: integer("paratha_count").notNull().default(0),
  riceCount: integer("rice_count").notNull().default(0),
  includedCurries: text("included_curries").array(), // always part of the item, on top of any choice
  description: text("description"),
});

export const dailyMenuItems = pgTable("daily_menu_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  menuDate: date("menu_date").notNull(),
  menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }),
  priceToday: numeric("price_today", { precision: 10, scale: 2 }),
  available: boolean("available").notNull().default(true),
  orderingEnabled: boolean("ordering_enabled").notNull().default(true),
  maxQty: integer("max_qty"),
  description: text("description"),
  sideItems: text("side_items"),
  dealQty: integer("deal_qty"),
  dealPrice: numeric("deal_price", { precision: 10, scale: 2 }),
}, (t) => ({
  uniqDateItem: unique().on(t.menuDate, t.menuItemId),
}));

export const customers = pgTable("customers", {
  id: uuid("id").primaryKey().defaultRandom(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull().default(""),
  mobileRaw: text("mobile_raw").notNull(),
  mobileNormalized: text("mobile_normalized").notNull(),
  email: text("email"),
  deliveryAddress: text("delivery_address"),
  postcode: text("postcode"),
  suburb: text("suburb"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
}, (t) => ({
  uniqMobile: unique().on(t.mobileNormalized),
}));
// `name` (was an Airtable formula field) is computed in app code as `${firstName} ${lastName}`.
// `totalOrders` (was a rollup) is computed via COUNT(orders) join, not stored.

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderNumber: integer("order_number").generatedAlwaysAsIdentity().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
  orderForDate: date("order_for_date").notNull(),
  customerId: uuid("customer_id").notNull().references(() => customers.id),
  orderType: orderTypeEnum("order_type").notNull(),
  deliveryPostcode: text("delivery_postcode"),
  deliveryAddress: text("delivery_address"),
  deliveryFee: numeric("delivery_fee", { precision: 10, scale: 2 }).notNull().default("0"),
  subtotal: numeric("subtotal", { precision: 10, scale: 2 }).notNull(),
  total: numeric("total", { precision: 10, scale: 2 }).notNull(),
  paymentStatus: text("payment_status"),
  status: orderStatusEnum("status").notNull().default("New"),
  spiceLevel: text("spice_level"),
  notes: text("notes"),
  totalRotis: integer("total_rotis").notNull().default(0),
  totalParathas: integer("total_parathas").notNull().default(0),
  totalRice: integer("total_rice").notNull().default(0),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  stripeCheckoutSessionId: text("stripe_checkout_session_id"),
}, (t) => ({
  uniqPaymentIntent: unique().on(t.stripePaymentIntentId), // idempotency lookup for the webhook
}));

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  menuItemId: uuid("menu_item_id").references(() => menuItems.id), // nullable: ad hoc line items had no link in Airtable either
  menuItemName: text("menu_item_name").notNull(), // denormalized snapshot at order time
  quantity: integer("quantity").notNull().default(1),
  lineItemTotal: numeric("line_item_total", { precision: 10, scale: 2 }).notNull(),
  rotis: integer("rotis").notNull().default(0),
  parathas: integer("parathas").notNull().default(0),
  rice: integer("rice").notNull().default(0),
  sideChoice: sideChoiceEnum("side_choice"),
  specialInstructions: text("special_instructions"),
  curryChoices: text("curry_choices").array(), // what goes in this line's boxes
});

export const currySelections = pgTable("curry_selections", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderForDate: date("order_for_date").notNull(),
  curryName: text("curry_name").notNull(),
  quantity: integer("quantity").notNull().default(0),
}, (t) => ({
  uniqDateName: unique().on(t.orderForDate, t.curryName),
}));
