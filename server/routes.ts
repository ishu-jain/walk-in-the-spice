import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

async function seedDatabase() {
  const existingItems = await storage.getMenuItems();
  if (existingItems.length === 0) {
    console.log("Seeding initial menu items...");
    await storage.createMenuItem({
      name: "Classic Cheeseburger",
      description: "Juicy beef patty with cheddar cheese, lettuce, tomato, and our special sauce.",
      price: "12.99",
      isAvailable: true,
    });
    await storage.createMenuItem({
      name: "Spicy Chicken Sandwich",
      description: "Crispy fried chicken breast with spicy mayo and pickles on a brioche bun.",
      price: "11.50",
      isAvailable: true,
    });
    await storage.createMenuItem({
      name: "Vegetarian Wrap",
      description: "Grilled portobello mushroom, roasted peppers, and fresh greens in a spinach wrap.",
      price: "10.00",
      isAvailable: true,
    });
    await storage.createMenuItem({
      name: "Truffle Fries",
      description: "Crispy fries tossed in truffle oil and parmesan cheese.",
      price: "6.50",
      isAvailable: true,
    });
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Call seed function on startup
  seedDatabase().catch(console.error);

  // --- Menu Items ---
  app.get(api.menuItems.list.path, async (req, res) => {
    const items = await storage.getMenuItems();
    res.json(items);
  });

  app.post(api.menuItems.create.path, async (req, res) => {
    try {
      const input = api.menuItems.create.input.parse(req.body);
      const item = await storage.createMenuItem(input);
      res.status(201).json(item);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.put(api.menuItems.update.path, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.menuItems.update.input.parse(req.body);
      const item = await storage.updateMenuItem(id, input);
      res.json(item);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.delete(api.menuItems.delete.path, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteMenuItem(id);
    res.status(204).end();
  });

  // --- Customers ---
  app.get(api.customers.list.path, async (req, res) => {
    const customersList = await storage.getCustomers();
    res.json(customersList);
  });

  // --- Orders ---
  app.get(api.orders.list.path, async (req, res) => {
    const ordersList = await storage.getOrders();
    res.json(ordersList);
  });

  app.get(api.orders.get.path, async (req, res) => {
    const id = parseInt(req.params.id);
    const order = await storage.getOrder(id);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
    res.json(order);
  });

  app.post(api.orders.create.path, async (req, res) => {
    try {
      const input = api.orders.create.input.parse(req.body);
      const order = await storage.createOrder(input);
      res.status(201).json(order);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error(err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put(api.orders.update.path, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.orders.update.input.parse(req.body);
      if (input.status) {
        const order = await storage.updateOrderStatus(id, input.status);
        res.json(order);
      } else {
        res.status(400).json({ message: "Only status update is supported" });
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  return httpServer;
}
