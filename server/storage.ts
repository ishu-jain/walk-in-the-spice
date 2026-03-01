import { db } from "./db";
import {
  customers, menuItems, orders, orderItems,
  type InsertCustomer, type InsertMenuItem, type InsertOrder, type InsertOrderItem,
  type CreateOrderRequest, type Customer, type MenuItem, type Order, type OrderItem
} from "@shared/schema";
import { eq, desc } from "drizzle-orm";

export interface IStorage {
  // Menu Items
  getMenuItems(): Promise<MenuItem[]>;
  getMenuItem(id: number): Promise<MenuItem | undefined>;
  createMenuItem(item: InsertMenuItem): Promise<MenuItem>;
  updateMenuItem(id: number, item: Partial<InsertMenuItem>): Promise<MenuItem>;
  deleteMenuItem(id: number): Promise<void>;

  // Customers
  getCustomers(): Promise<Customer[]>;
  getCustomer(id: number): Promise<Customer | undefined>;
  getCustomerByPhone(phone: string): Promise<Customer | undefined>;
  createCustomer(customer: InsertCustomer): Promise<Customer>;

  // Orders
  getOrders(): Promise<any[]>;
  getOrder(id: number): Promise<any | undefined>;
  createOrder(orderReq: CreateOrderRequest): Promise<any>;
  updateOrderStatus(id: number, status: string): Promise<any>;
}

export class DatabaseStorage implements IStorage {
  // Menu Items
  async getMenuItems(): Promise<MenuItem[]> {
    return await db.select().from(menuItems);
  }

  async getMenuItem(id: number): Promise<MenuItem | undefined> {
    const [item] = await db.select().from(menuItems).where(eq(menuItems.id, id));
    return item;
  }

  async createMenuItem(item: InsertMenuItem): Promise<MenuItem> {
    const [newItem] = await db.insert(menuItems).values(item).returning();
    return newItem;
  }

  async updateMenuItem(id: number, item: Partial<InsertMenuItem>): Promise<MenuItem> {
    const [updatedItem] = await db.update(menuItems)
      .set(item)
      .where(eq(menuItems.id, id))
      .returning();
    return updatedItem;
  }

  async deleteMenuItem(id: number): Promise<void> {
    await db.delete(menuItems).where(eq(menuItems.id, id));
  }

  // Customers
  async getCustomers(): Promise<Customer[]> {
    return await db.select().from(customers);
  }

  async getCustomer(id: number): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(eq(customers.id, id));
    return customer;
  }

  async getCustomerByPhone(phone: string): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(eq(customers.phone, phone));
    return customer;
  }

  async createCustomer(customer: InsertCustomer): Promise<Customer> {
    const [newCustomer] = await db.insert(customers).values(customer).returning();
    return newCustomer;
  }

  // Orders
  async getOrders(): Promise<any[]> {
    const allOrders = await db.query.orders.findMany({
      with: {
        customer: true,
        items: {
          with: {
            menuItem: true
          }
        }
      },
      orderBy: [desc(orders.createdAt)]
    });
    return allOrders;
  }

  async getOrder(id: number): Promise<any | undefined> {
    const order = await db.query.orders.findFirst({
      where: eq(orders.id, id),
      with: {
        customer: true,
        items: {
          with: {
            menuItem: true
          }
        }
      }
    });
    return order;
  }

  async createOrder(orderReq: CreateOrderRequest): Promise<any> {
    // 1. Get or create customer
    let customerId: number;
    if (orderReq.customer.id) {
      customerId = orderReq.customer.id;
    } else {
      // Try to find by phone first
      const existingCustomer = await this.getCustomerByPhone(orderReq.customer.phone);
      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        const [newCustomer] = await db.insert(customers).values({
          name: orderReq.customer.name,
          phone: orderReq.customer.phone,
          email: orderReq.customer.email,
          address: orderReq.customer.address,
          postcode: orderReq.customer.postcode,
        }).returning();
        customerId = newCustomer.id;
      }
    }

    // 2. Calculate totals
    const deliveryCharge = orderReq.orderType === 'delivery' ? 5.00 : 0;
    
    let subtotal = 0;
    for (const item of orderReq.items) {
      subtotal += parseFloat(item.priceAtTime) * item.quantity;
    }
    
    const totalAmount = subtotal + deliveryCharge;

    // 3. Create Order
    const [newOrder] = await db.insert(orders).values({
      customerId,
      orderType: orderReq.orderType,
      status: 'pending',
      subtotal: subtotal.toFixed(2),
      deliveryCharge: deliveryCharge.toFixed(2),
      totalAmount: totalAmount.toFixed(2),
      paymentStatus: 'pending'
    }).returning();

    // 4. Create Order Items
    for (const item of orderReq.items) {
      await db.insert(orderItems).values({
        orderId: newOrder.id,
        menuItemId: item.menuItemId,
        quantity: item.quantity,
        priceAtTime: item.priceAtTime,
      });
    }

    return await this.getOrder(newOrder.id);
  }

  async updateOrderStatus(id: number, status: string): Promise<any> {
    await db.update(orders)
      .set({ status })
      .where(eq(orders.id, id));
    
    return await this.getOrder(id);
  }
}

export const storage = new DatabaseStorage();
