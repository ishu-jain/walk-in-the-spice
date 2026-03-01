import { pgTable, text, serial, integer, boolean, timestamp, numeric } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone").notNull(),
  address: text("address"),
  postcode: text("postcode"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const menuItems = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  price: numeric("price").notNull(),
  isAvailable: boolean("is_available").default(true),
  availableDate: timestamp("available_date").defaultNow(), // To filter today's menu
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull(),
  orderType: text("order_type").notNull(), // 'delivery' or 'pickup'
  status: text("status").notNull().default('pending'), // 'pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'
  subtotal: numeric("subtotal").notNull(),
  deliveryCharge: numeric("delivery_charge").default('0'),
  totalAmount: numeric("total_amount").notNull(),
  paymentStatus: text("payment_status").notNull().default('pending'), // 'pending', 'paid'
  createdAt: timestamp("created_at").defaultNow(),
});

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  menuItemId: integer("menu_item_id").notNull(),
  quantity: integer("quantity").notNull(),
  priceAtTime: numeric("price_at_time").notNull(),
});

// Relations
export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  menuItem: one(menuItems, {
    fields: [orderItems.menuItemId],
    references: [menuItems.id],
  }),
}));

export const insertCustomerSchema = createInsertSchema(customers).omit({ id: true, createdAt: true });
export const insertMenuItemSchema = createInsertSchema(menuItems).omit({ id: true, availableDate: true });
export const insertOrderSchema = createInsertSchema(orders).omit({ id: true, createdAt: true });
export const insertOrderItemSchema = createInsertSchema(orderItems).omit({ id: true });

// Explicit API Contract Types
export type Customer = typeof customers.$inferSelect;
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;

export type MenuItem = typeof menuItems.$inferSelect;
export type InsertMenuItem = z.infer<typeof insertMenuItemSchema>;

export type Order = typeof orders.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;

export type OrderItem = typeof orderItems.$inferSelect;
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;

// Custom Order Creation Request
export const createOrderRequestSchema = z.object({
  customer: insertCustomerSchema.extend({
    // Make these optional since the customer might already exist or we just capture what we get
    id: z.number().optional(),
  }),
  orderType: z.enum(['delivery', 'pickup']),
  items: z.array(z.object({
    menuItemId: z.number(),
    quantity: z.number(),
    priceAtTime: z.union([z.string(), z.number()]).transform(val => String(val)),
  }))
});
export type CreateOrderRequest = z.infer<typeof createOrderRequestSchema>;

export type OrderResponse = Order & { 
  customer: Customer;
  items: (OrderItem & { menuItem: MenuItem })[] 
};

export type UpdateOrderRequest = Partial<InsertOrder>;
