import type { Express } from "express";
import type { Server } from "http";
import { requireAdminAuth } from "./auth";
import * as storage from "./airtable-storage";
import { api } from "@shared/routes";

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
      const fee = await storage.getDeliveryFeeForPostcode(postcode);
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

  // Order tracking (public — by Airtable record ID)
  app.get("/api/order/:id", async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const order = await storage.getOrder(id);
      if (!order) return res.status(404).json({ message: "Order not found" });
      // Return limited info only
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

  // Place order (public)
  app.post(api.orders.create.path, async (req, res) => {
    try {
      const order = await storage.createOrder(req.body);
      res.status(201).json(order);
    } catch (err: any) {
      console.error("Order creation error:", err);
      res.status(500).json({ message: err.message || "Failed to create order" });
    }
  });

  // ─── ADMIN ROUTES ──────────────────────────────────────────────────────────

  // Menu items
  app.get(api.menuItems.list.path, requireAdminAuth, async (_req, res) => {
    try {
      res.json(await storage.getMenuItems());
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch menu items" });
    }
  });

  app.post(api.menuItems.create.path, requireAdminAuth, async (req, res) => {
    try {
      const item = await storage.createMenuItem(req.body);
      res.status(201).json(item);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.put(api.menuItems.update.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const item = await storage.updateMenuItem(id, req.body);
      res.json(item);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.delete(api.menuItems.delete.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await storage.deleteMenuItem(id);
      res.status(204).end();
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // Daily menu (admin: all entries)
  app.get(api.dailyMenu.all.path, requireAdminAuth, async (_req, res) => {
    try {
      res.json(await storage.getAllDailyMenuEntries());
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch daily menu entries" });
    }
  });

  app.post(api.dailyMenu.create.path, requireAdminAuth, async (req, res) => {
    try {
      const entry = await storage.createDailyMenuItem(req.body);
      res.status(201).json(entry);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.put(api.dailyMenu.update.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const entry = await storage.updateDailyMenuItem(id, req.body);
      res.json(entry);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.delete(api.dailyMenu.delete.path, requireAdminAuth, async (req, res) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      await storage.deleteDailyMenuItem(id);
      res.status(204).end();
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // Customers
  app.get(api.customers.list.path, requireAdminAuth, async (_req, res) => {
    try {
      res.json(await storage.getCustomers());
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch customers" });
    }
  });

  // Orders
  app.get(api.orders.list.path, requireAdminAuth, async (req, res) => {
    try {
      const filters: { date?: string; status?: string } = {};
      if (req.query.date) filters.date = req.query.date as string;
      if (req.query.status) filters.status = req.query.status as string;
      res.json(await storage.getOrders(filters));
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
      res.status(500).json({ message: err.message });
    }
  });

  return httpServer;
}
