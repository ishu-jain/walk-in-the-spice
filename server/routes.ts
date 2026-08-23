import type { Express } from "express";
import type { Server } from "http";
import * as storage from "./storage";
import { api } from "@shared/routes";
import { getUncachableStripeClient } from "./stripeClient";
import { requireAdminAuth } from "./adminAuth";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ─── PUBLIC ROUTES ─────────────────────────────────────────────────────────

  // Settings
  app.get(api.settings.get.path, async (_req, res) => {
    try {
      const settings = await storage.getSettings();
      res.json(settings);
    } catch (err: any) {
      console.error("Settings error:", err?.message || err);
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  // Category display order
  app.get("/api/category-order", async (_req, res) => {
    try {
      const order = await storage.getCategoryOrder();
      res.json(order);
    } catch (err: any) {
      console.error("Category order error:", err?.message || err);
      res.status(500).json({ message: "Failed to fetch category order" });
    }
  });

  // Delivery zones
  app.get(api.deliveryZones.list.path, async (_req, res) => {
    try {
      const zones = await storage.getDeliveryZones();
      res.json(zones);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch delivery zones" });
    }
  });

  app.get(api.deliveryZones.checkPostcode.path, async (req, res) => {
    try {
      const postcode = Array.isArray(req.params.postcode) ? req.params.postcode[0] : req.params.postcode;
      const suburb = typeof req.query.suburb === "string" ? req.query.suburb : undefined;
      const fee = await storage.getDeliveryFeeForPostcode(postcode, suburb);
      if (fee === null) {
        return res.json({ available: false, fee: null });
      }
      res.json({ available: true, fee });
    } catch (err) {
      res.status(500).json({ message: "Failed to check postcode" });
    }
  });

  // Weekly menu overview (public — which dates have items)
  app.get("/api/daily-menu/week", async (req, res) => {
    try {
      const start = req.query.start as string;
      const end = req.query.end as string;
      if (!start || !end) return res.status(400).json({ message: "start and end required" });
      const menu = await storage.getDailyMenuForWeek(start, end);
      res.json(menu);
    } catch (err: any) {
      console.error("Week menu error:", err?.message);
      res.status(500).json({ message: "Failed to fetch week menu" });
    }
  });

  // Order tracking (public — by order ID)
  app.get("/api/order/:id", async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const order = await storage.getOrder(id);
      if (!order) return res.status(404).json({ message: "Order not found" });
      res.json({
        id: order.id,
        orderNumber: order.orderNumber,
        orderForDate: order.orderForDate,
        orderType: order.orderType,
        status: order.status,
        total: order.total,
        items: order.items,
        customer: order.customer ? { name: order.customer.name } : null,
      });
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch order" });
    }
  });

  // Daily menu (customer-facing: today's available items)
  app.get(api.dailyMenu.list.path, async (req, res) => {
    try {
      const date = req.query.date as string | undefined;
      const menu = await storage.getDailyMenu(date);
      res.json(menu);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch daily menu" });
    }
  });

  // Place order (public — direct, cash-on-delivery fallback)
  app.post(api.orders.create.path, async (req, res) => {
    try {
      const order = await storage.createOrder(req.body);
      res.status(201).json(order);
    } catch (err: any) {
      console.error("Order creation error:", err);
      res.status(500).json({ message: err.message || "Failed to create order" });
    }
  });

  // ─── STRIPE CHECKOUT ────────────────────────────────────────────────────────

  // Create Stripe Checkout Session
  app.post("/api/checkout/session", async (req, res) => {
    try {
      const { customer, orderForDate, orderType, deliveryPostcode, deliveryAddress, deliverySuburb, deliveryFee, spiceLevel, notes, items, stripeLineItems } = req.body;

      if (!items?.length) return res.status(400).json({ message: "No items in order" });

      // Use pre-split stripeLineItems if provided (avoids fractional-cent rounding for deal prices).
      // Falls back to items if not present (backwards-compatible).
      const billingLines: any[] = stripeLineItems?.length ? stripeLineItems : items;

      const stripe = await getUncachableStripeClient();
      const host = req.get("x-forwarded-host") || req.get("host") || process.env.REPLIT_DOMAINS?.split(",")[0];
      const baseUrl = `https://${host}`;

      console.log("[Stripe] line items:", JSON.stringify(billingLines.map((i: any) => ({ name: i.menuItemName, qty: i.quantity, price: i.priceEach }))));

      const session = await stripe.checkout.sessions.create({
        line_items: billingLines.map((item: any) => ({
          price_data: {
            currency: "aud",
            unit_amount: Math.round(Number(item.priceEach) * 100),
            product_data: { name: item.menuItemName || item.name || "Menu Item" },
          },
          quantity: item.quantity,
        })),
        mode: "payment",
        success_url: `${baseUrl}/order/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/checkout`,
        customer_email: customer.email || undefined,
        metadata: {
          customer_first_name: customer.firstName,
          customer_last_name: customer.lastName,
          customer_phone: customer.mobileRaw,
          customer_email: customer.email || "",
          order_for_date: orderForDate,
          order_type: orderType,
          delivery_postcode: deliveryPostcode || "",
          delivery_address: deliveryAddress || "",
          delivery_suburb: deliverySuburb || "",
          delivery_fee: String(deliveryFee || 0),
          spice_level: spiceLevel || "",
          notes: notes || "",
          items: JSON.stringify(items),
        },
      });

      res.json({ url: session.url });
    } catch (err: any) {
      console.error("Stripe checkout session error:", err?.message);
      res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  // Order status by Stripe session ID (public — used by success page)
  app.get("/api/order/by-session/:sessionId", async (req, res) => {
    // Prevent 304 responses — browser caches the first null orderNumber response
    // and keeps re-using it. Strip conditional headers so Express always sends 200.
    delete req.headers["if-none-match"];
    delete req.headers["if-modified-since"];
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    try {
      const { sessionId } = req.params;

      const order = await storage.findOrderBySessionId(sessionId);
      if (order) {
        return res.json({
          pending: false,
          paid: true,
          order: {
            id: order.id,
            orderNumber: order.orderNumber,
            orderForDate: order.orderForDate,
            orderType: order.orderType,
            status: order.status,
            total: order.total,
            items: order.items,
            customer: order.customer ? { name: order.customer.name } : null,
          },
        });
      }

      const stripe = await getUncachableStripeClient();
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      res.json({ pending: true, paid: session.payment_status === "paid" });
    } catch (err: any) {
      console.error("Order by session error:", err?.message);
      res.status(500).json({ message: "Failed to fetch order status" });
    }
  });

  // ─── ADMIN ROUTES (require a valid Supabase session) ──────────────────────────

  app.get(api.menuItems.list.path, requireAdminAuth, async (_req, res) => {
    try {
      const items = await storage.getMenuItems();
      res.json(items);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch menu items" });
    }
  });

  app.post(api.menuItems.create.path, requireAdminAuth, async (req, res) => {
    try {
      const item = await storage.createMenuItem(req.body);
      res.status(201).json(item);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to create menu item" });
    }
  });

  app.put(api.menuItems.update.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const item = await storage.updateMenuItem(id, req.body);
      res.json(item);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to update menu item" });
    }
  });

  app.delete(api.menuItems.delete.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await storage.deleteMenuItem(id);
      res.status(204).end();
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to delete menu item" });
    }
  });

  app.get(api.dailyMenu.all.path, requireAdminAuth, async (_req, res) => {
    try {
      const entries = await storage.getAllDailyMenuEntries();
      res.json(entries);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch daily menu entries" });
    }
  });

  app.post(api.dailyMenu.create.path, requireAdminAuth, async (req, res) => {
    try {
      const entry = await storage.createDailyMenuItem(req.body);
      res.status(201).json(entry);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to create daily menu entry" });
    }
  });

  app.put(api.dailyMenu.update.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const entry = await storage.updateDailyMenuItem(id, req.body);
      res.json(entry);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to update daily menu entry" });
    }
  });

  app.delete(api.dailyMenu.delete.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await storage.deleteDailyMenuItem(id);
      res.status(204).end();
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to delete daily menu entry" });
    }
  });

  app.get(api.customers.list.path, requireAdminAuth, async (_req, res) => {
    try {
      const customers = await storage.getCustomers();
      res.json(customers);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch customers" });
    }
  });

  app.get(api.orders.list.path, requireAdminAuth, async (req, res) => {
    try {
      const date = typeof req.query.date === "string" ? req.query.date : undefined;
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const orders = await storage.getOrders({ date, status });
      res.json(orders);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch orders" });
    }
  });

  app.get(api.orders.get.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const order = await storage.getOrder(id);
      if (!order) return res.status(404).json({ message: "Order not found" });
      res.json(order);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch order" });
    }
  });

  app.put(api.orders.update.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const order = await storage.updateOrderStatus(id, req.body.status);
      res.json(order);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to update order" });
    }
  });

  return httpServer;
}
