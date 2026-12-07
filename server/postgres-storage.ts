import { db } from "./db";
import {
  settings,
  deliveryZones,
  categories,
  menuItems,
  dailyMenuItems,
  customers,
  orders,
  orderItems,
  currySelections,
} from "@shared/db-schema";
import { and, asc, desc, eq, gte, inArray, lte, or, sql } from "drizzle-orm";

// Drizzle's `numeric` columns round-trip as strings (to avoid float precision
// surprises at the driver level), but this app treats every price as a plain
// JS number end-to-end — so every numeric column is converted at this boundary.

// ─── SETTINGS ────────────────────────────────────────────────────────────────

export async function getSettings() {
  const [row] = await db.select().from(settings).limit(1);
  if (!row) return null;
  return { ...row, deliveryMinimumSubtotal: Number(row.deliveryMinimumSubtotal) };
}

// ─── DELIVERY ZONES ───────────────────────────────────────────────────────────

export async function getDeliveryZones() {
  const rows = await db.select().from(deliveryZones).where(eq(deliveryZones.active, true));
  return rows.map((r) => ({
    id: r.id,
    postcode: r.postcode.toUpperCase().replace(/\s+/g, ""),
    name: r.name.trim(),
    deliveryFee: Number(r.deliveryFee),
    notes: r.notes,
  }));
}

export async function getDeliveryFeeForPostcode(postcode: string, suburb?: string): Promise<number | null> {
  const cleanPostcode = postcode.toUpperCase().replace(/\s+/g, "");
  const cleanSuburb = (suburb || "").trim().toLowerCase();
  const zones = await getDeliveryZones();
  const postcodeZones = zones.filter((z) => z.postcode === cleanPostcode);
  if (postcodeZones.length === 0) return null;

  // If suburb is known, try an exact match first
  if (cleanSuburb) {
    const suburbMatch = postcodeZones.find((z) => z.name.toLowerCase() === cleanSuburb);
    if (suburbMatch) return suburbMatch.deliveryFee;

    // Suburb known but no zone covers it — not deliverable
    return null;
  }

  // No suburb yet (address not typed) — confirm the postcode is serviced at all.
  // Use a postcode-wide zone (no Name) if one exists, otherwise the lowest fee as a placeholder.
  const fallback = postcodeZones.find((z) => !z.name);
  if (fallback) return fallback.deliveryFee;
  return Math.min(...postcodeZones.map((z) => z.deliveryFee));
}

// ─── MENU ITEMS ───────────────────────────────────────────────────────────────

type MenuItemRow = typeof menuItems.$inferSelect;

function mapMenuItem(row: MenuItemRow) {
  return { ...row, defaultPrice: Number(row.defaultPrice) };
}

type PublicMenuItem = ReturnType<typeof mapMenuItem>;

export async function getMenuItems() {
  const rows = await db.select().from(menuItems);
  return rows.map(mapMenuItem);
}

export async function createMenuItem(data: { name: string; defaultPrice: number; active?: boolean }) {
  const [row] = await db.insert(menuItems).values({
    name: data.name,
    defaultPrice: String(data.defaultPrice),
    active: data.active !== false,
  }).returning();
  return mapMenuItem(row);
}

export async function updateMenuItem(id: string, data: Partial<{ name: string; defaultPrice: number; active: boolean }>) {
  const updates: Partial<typeof menuItems.$inferInsert> = {};
  if (data.name !== undefined) updates.name = data.name;
  if (data.defaultPrice !== undefined) updates.defaultPrice = String(data.defaultPrice);
  if (data.active !== undefined) updates.active = data.active;
  const [row] = await db.update(menuItems).set(updates).where(eq(menuItems.id, id)).returning();
  return mapMenuItem(row);
}

export async function deleteMenuItem(id: string) {
  await db.delete(menuItems).where(eq(menuItems.id, id));
}

// ─── CATEGORY ORDER ───────────────────────────────────────────────────────────

export async function getCategoryOrder(): Promise<string[]> {
  const rows = await db.select({ name: categories.name }).from(categories).orderBy(asc(categories.sortOrder));
  return rows.map((r) => r.name);
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function generateDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const current = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T00:00:00Z");
  while (current <= end) {
    dates.push(current.toISOString().split("T")[0]);
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

type DailyMenuRow = typeof dailyMenuItems.$inferSelect;

function toDailyMenuEntry(daily: DailyMenuRow, item: PublicMenuItem) {
  return {
    id: daily.id,
    menuDate: daily.menuDate,
    menuItemId: daily.menuItemId,
    menuItemName: item.name || "Unknown Item",
    description: daily.description || item.description,
    priceToday: daily.priceToday != null ? Number(daily.priceToday) : item.defaultPrice,
    available: daily.available,
    orderingEnabled: daily.orderingEnabled,
    maxQty: daily.maxQty,
    category: item.category,
    sideItems: daily.sideItems,
    dealQty: daily.dealQty,
    dealPrice: daily.dealPrice != null ? Number(daily.dealPrice) : null,
    hasSideChoice: item.hasSideChoice,
    curryOptions: item.curryOptions,
    curryChoiceCount: item.curryChoiceCount,
    curryServingSize: item.curryServingSize,
    includedCurries: item.includedCurries,
  };
}

function toRegularEntry(item: PublicMenuItem, date: string) {
  return {
    id: `regular-${item.id}-${date}`,
    menuDate: date,
    menuItemId: item.id,
    menuItemName: item.name,
    description: item.description,
    priceToday: item.defaultPrice,
    available: true,
    orderingEnabled: true,
    maxQty: null,
    category: item.category,
    sideItems: null,
    dealQty: null,
    dealPrice: null,
    hasSideChoice: item.hasSideChoice,
    curryOptions: item.curryOptions,
    curryChoiceCount: item.curryChoiceCount,
    curryServingSize: item.curryServingSize,
    includedCurries: item.includedCurries,
  };
}

// ─── DAILY MENU ───────────────────────────────────────────────────────────────

export async function getDailyMenu(date?: string) {
  const targetDate = date || new Date().toISOString().split("T")[0];
  const rows = await db
    .select({ daily: dailyMenuItems, item: menuItems })
    .from(dailyMenuItems)
    .innerJoin(menuItems, eq(dailyMenuItems.menuItemId, menuItems.id))
    .where(and(
      eq(dailyMenuItems.menuDate, targetDate),
      eq(dailyMenuItems.available, true),
      eq(dailyMenuItems.orderingEnabled, true),
    ));

  const entries = rows.map((r) => toDailyMenuEntry(r.daily, mapMenuItem(r.item)));

  // Inject regular items not already scheduled for this date
  const allItems = await getMenuItems();
  const regularItems = allItems.filter((i) => i.isRegular && i.active);
  if (regularItems.length > 0) {
    const scheduledIds = new Set(entries.map((e) => e.menuItemId));
    for (const ri of regularItems) {
      if (!scheduledIds.has(ri.id)) {
        entries.push(toRegularEntry(ri, targetDate));
      }
    }
  }

  return entries;
}

export async function getAllDailyMenuEntries() {
  const rows = await db
    .select({ daily: dailyMenuItems, item: menuItems })
    .from(dailyMenuItems)
    .innerJoin(menuItems, eq(dailyMenuItems.menuItemId, menuItems.id))
    .orderBy(desc(dailyMenuItems.menuDate))
    .limit(200);

  return rows.map((r) => toDailyMenuEntry(r.daily, mapMenuItem(r.item)));
}

export async function getDailyMenuForWeek(startDate: string, endDate: string) {
  const rows = await db
    .select({ daily: dailyMenuItems, item: menuItems })
    .from(dailyMenuItems)
    .innerJoin(menuItems, eq(dailyMenuItems.menuItemId, menuItems.id))
    .where(and(
      eq(dailyMenuItems.available, true),
      eq(dailyMenuItems.orderingEnabled, true),
      gte(dailyMenuItems.menuDate, startDate),
      lte(dailyMenuItems.menuDate, endDate),
    ));

  const entries = rows.map((r) => toDailyMenuEntry(r.daily, mapMenuItem(r.item)));

  // Inject regular items for every date in the week range
  const allItems = await getMenuItems();
  const regularItems = allItems.filter((i) => i.isRegular && i.active);
  if (regularItems.length > 0) {
    const allDates = generateDateRange(startDate, endDate);
    for (const date of allDates) {
      const scheduledIds = new Set(
        entries.filter((e) => e.menuDate === date).map((e) => e.menuItemId)
      );
      for (const ri of regularItems) {
        if (!scheduledIds.has(ri.id)) {
          entries.push(toRegularEntry(ri, date));
        }
      }
    }
  }

  return entries;
}

export async function createDailyMenuItem(data: {
  menuDate: string;
  menuItemId: string;
  priceToday: number;
  available?: boolean;
  orderingEnabled?: boolean;
  maxQty?: number | null;
}) {
  const [row] = await db.insert(dailyMenuItems).values({
    menuDate: data.menuDate,
    menuItemId: data.menuItemId,
    priceToday: String(data.priceToday),
    available: data.available !== false,
    orderingEnabled: data.orderingEnabled !== false,
    maxQty: data.maxQty ?? null,
  }).returning();
  return { ...row, priceToday: row.priceToday != null ? Number(row.priceToday) : null };
}

export async function updateDailyMenuItem(id: string, data: Partial<{
  priceToday: number;
  available: boolean;
  orderingEnabled: boolean;
  maxQty: number | null;
}>) {
  const updates: Partial<typeof dailyMenuItems.$inferInsert> = {};
  if (data.priceToday !== undefined) updates.priceToday = String(data.priceToday);
  if (data.available !== undefined) updates.available = data.available;
  if (data.orderingEnabled !== undefined) updates.orderingEnabled = data.orderingEnabled;
  if (data.maxQty !== undefined) updates.maxQty = data.maxQty;
  const [row] = await db.update(dailyMenuItems).set(updates).where(eq(dailyMenuItems.id, id)).returning();
  return { ...row, priceToday: row.priceToday != null ? Number(row.priceToday) : null };
}

export async function deleteDailyMenuItem(id: string) {
  await db.delete(dailyMenuItems).where(eq(dailyMenuItems.id, id));
}

// ─── CUSTOMERS ────────────────────────────────────────────────────────────────

function normalizePhone(phone: string): string {
  // Strip all non-numeric characters except a leading +
  let cleaned = phone.trim().replace(/[^\d+]/g, "");
  // Remove any + not at the start
  cleaned = cleaned.replace(/(?!^)\+/g, "");
  // +61412345678 → already normalized
  if (cleaned.startsWith("+61") && cleaned.length >= 11) return cleaned;
  // 0061412345678 → +61412345678  (international dialling prefix 00)
  if (cleaned.startsWith("0061") && cleaned.length === 13) return "+" + cleaned.slice(2);
  // 0412345678 → +61412345678
  if (cleaned.startsWith("0") && cleaned.length === 10) return "+61" + cleaned.slice(1);
  // 61412345678 (no +) → +61412345678
  if (cleaned.startsWith("61") && cleaned.length === 11) return "+" + cleaned;
  // 412345678 (9 digits, leading zero omitted) → +61412345678
  if (/^\d{9}$/.test(cleaned)) return "+61" + cleaned;
  return cleaned;
}

function customerFullName(row: { firstName: string; lastName: string }): string {
  return `${row.firstName} ${row.lastName}`.trim();
}

export async function getCustomers() {
  const rows = await db
    .select({
      id: customers.id,
      firstName: customers.firstName,
      lastName: customers.lastName,
      mobileRaw: customers.mobileRaw,
      email: customers.email,
      totalOrders: sql<number>`count(${orders.id})`.mapWith(Number),
    })
    .from(customers)
    .leftJoin(orders, eq(orders.customerId, customers.id))
    .groupBy(customers.id)
    .orderBy(sql`${customers.firstName} || ' ' || ${customers.lastName}`);

  return rows.map((r) => ({
    id: r.id,
    name: customerFullName(r),
    mobileRaw: r.mobileRaw,
    email: r.email,
    totalOrders: r.totalOrders,
  }));
}

export async function findCustomerByPhone(phone: string) {
  const normalized = normalizePhone(phone);
  const [row] = await db
    .select()
    .from(customers)
    .where(or(eq(customers.mobileRaw, phone), eq(customers.mobileNormalized, normalized)))
    .limit(1);
  if (!row) return null;
  return { id: row.id, name: customerFullName(row), mobileRaw: row.mobileRaw, email: row.email };
}

export async function createCustomer(data: { firstName: string; lastName: string; mobileRaw: string; email?: string }) {
  const [row] = await db.insert(customers).values({
    firstName: data.firstName,
    lastName: data.lastName,
    mobileRaw: data.mobileRaw,
    mobileNormalized: normalizePhone(data.mobileRaw),
    email: data.email ?? null,
  }).returning();
  return { id: row.id, name: customerFullName(row), mobileRaw: row.mobileRaw, email: row.email };
}

// ─── ORDERS ───────────────────────────────────────────────────────────────────

async function enrichOrder(orderRow: typeof orders.$inferSelect) {
  const [customerRow] = await db.select().from(customers).where(eq(customers.id, orderRow.customerId)).limit(1);
  const itemRows = await db.select().from(orderItems).where(eq(orderItems.orderId, orderRow.id));

  const customer = customerRow
    ? { id: customerRow.id, name: customerFullName(customerRow), mobileRaw: customerRow.mobileRaw, email: customerRow.email }
    : null;

  const items = itemRows.map((it) => ({
    id: it.id,
    menuItemName: it.menuItemName,
    quantity: it.quantity,
    specialInstructions: it.specialInstructions,
    lineItemTotal: Number(it.lineItemTotal),
    sideChoice: it.sideChoice,
    curryChoices: it.curryChoices,
  }));

  return {
    id: orderRow.id,
    orderNumber: orderRow.orderNumber,
    createdAt: orderRow.createdAt,
    orderForDate: orderRow.orderForDate,
    customer,
    orderType: orderRow.orderType,
    deliveryPostcode: orderRow.deliveryPostcode,
    deliveryAddress: orderRow.deliveryAddress,
    deliveryFee: Number(orderRow.deliveryFee),
    subtotal: Number(orderRow.subtotal),
    total: Number(orderRow.total),
    paymentStatus: orderRow.paymentStatus,
    status: orderRow.status,
    notes: orderRow.notes,
    items,
  };
}

export async function getOrders(filters?: { date?: string; status?: string }) {
  const conditions = [];
  if (filters?.date) conditions.push(eq(orders.orderForDate, filters.date));
  if (filters?.status) conditions.push(eq(orders.status, filters.status as (typeof orders.status.enumValues)[number]));

  const rows = await db
    .select()
    .from(orders)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(200);

  return Promise.all(rows.map(enrichOrder));
}

export async function getOrder(id: string) {
  const [row] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!row) return null;
  return enrichOrder(row);
}

export interface CreateOrderInput {
  customer: { firstName: string; lastName: string; mobileRaw: string; email?: string };
  orderForDate: string;
  orderType: "Delivery" | "Pickup";
  deliveryPostcode?: string;
  deliveryAddress?: string;
  deliverySuburb?: string;
  deliveryFee: number;
  spiceLevel?: string;
  notes?: string;
  items: { menuItemRecordId?: string; menuItemName: string; quantity: number; priceEach: number; specialInstructions?: string; sideChoice?: "Rotis" | "Rice"; curryChoices?: string[]; curryServingSize?: number }[];
  stripePaymentIntentId?: string;
  stripeCheckoutSessionId?: string;
}

export async function findOrderByPaymentIntentId(paymentIntentId: string) {
  const [row] = await db.select().from(orders).where(eq(orders.stripePaymentIntentId, paymentIntentId)).limit(1);
  if (!row) return null;
  return enrichOrder(row);
}

export async function findOrderBySessionId(sessionId: string) {
  const [row] = await db.select().from(orders).where(eq(orders.stripeCheckoutSessionId, sessionId)).limit(1);
  if (!row) return null;
  return enrichOrder(row);
}

export async function createOrder(input: CreateOrderInput) {
  // 1. Find or create customer
  let customer = await findCustomerByPhone(input.customer.mobileRaw);
  if (!customer) {
    customer = await createCustomer(input.customer);
  } else {
    const newFullName = `${input.customer.firstName} ${input.customer.lastName}`.trim();
    if (newFullName && newFullName !== customer.name) {
      await db.update(customers)
        .set({ firstName: input.customer.firstName, lastName: input.customer.lastName })
        .where(eq(customers.id, customer.id));
      customer = { ...customer, name: newFullName };
    }
  }

  // 1b. For delivery orders, update customer with latest address details
  if (input.orderType === "Delivery" && (input.deliveryAddress || input.deliveryPostcode || input.deliverySuburb)) {
    const addressUpdates: Partial<typeof customers.$inferInsert> = {};
    if (input.deliveryAddress) addressUpdates.deliveryAddress = input.deliveryAddress;
    if (input.deliveryPostcode) addressUpdates.postcode = input.deliveryPostcode;
    if (input.deliverySuburb) addressUpdates.suburb = input.deliverySuburb;
    await db.update(customers).set(addressUpdates).where(eq(customers.id, customer.id));
  }

  // 2. Fetch roti/paratha/rice counts for all linked menu items in this order
  const linkedMenuItemIds = input.items.map((i) => i.menuItemRecordId).filter((id): id is string => !!id);
  const rotiParathaMap: Record<string, { rotiCount: number; parathaCount: number; riceCount: number }> = {};
  if (linkedMenuItemIds.length > 0) {
    const itemRows = await db
      .select({ id: menuItems.id, rotiCount: menuItems.rotiCount, parathaCount: menuItems.parathaCount, riceCount: menuItems.riceCount })
      .from(menuItems)
      .where(inArray(menuItems.id, linkedMenuItemIds));
    itemRows.forEach((r) => {
      rotiParathaMap[r.id] = { rotiCount: r.rotiCount, parathaCount: r.parathaCount, riceCount: r.riceCount };
    });
  }

  // Calculate order-level totals, respecting sideChoice for non-veg combos
  let totalRotis = 0;
  let totalParathas = 0;
  let totalRice = 0;
  let subtotal = 0;
  for (const item of input.items) {
    const counts = rotiParathaMap[item.menuItemRecordId || ""] || { rotiCount: 0, parathaCount: 0, riceCount: 0 };
    let effectiveRotiCount = counts.rotiCount;
    let effectiveRiceCount = counts.riceCount;
    if (item.sideChoice === "Rice") {
      effectiveRotiCount = 0;
    } else if (item.sideChoice === "Rotis") {
      effectiveRiceCount = 0;
    }
    totalRotis += item.quantity * effectiveRotiCount;
    totalParathas += item.quantity * counts.parathaCount;
    totalRice += item.quantity * effectiveRiceCount;
    subtotal += item.priceEach * item.quantity;
  }
  const total = subtotal + input.deliveryFee;

  // 3. Create the order record
  const [orderRow] = await db.insert(orders).values({
    customerId: customer.id,
    orderForDate: input.orderForDate,
    orderType: input.orderType,
    deliveryPostcode: input.deliveryPostcode || null,
    deliveryAddress: input.deliveryAddress || null,
    deliveryFee: String(input.deliveryFee),
    subtotal: String(subtotal),
    total: String(total),
    status: "New",
    totalRotis,
    totalParathas,
    totalRice,
    spiceLevel: input.spiceLevel || null,
    paymentStatus: input.stripePaymentIntentId ? "Paid" : null,
    stripePaymentIntentId: input.stripePaymentIntentId || null,
    stripeCheckoutSessionId: input.stripeCheckoutSessionId || null,
    notes: input.notes || null,
  }).returning();

  // 4. Create order items (with per-line roti/paratha/rice counts and side choice)
  if (input.items.length > 0) {
    await db.insert(orderItems).values(input.items.map((item) => {
      const counts = rotiParathaMap[item.menuItemRecordId || ""] || { rotiCount: 0, parathaCount: 0, riceCount: 0 };
      let effectiveRotiCount = counts.rotiCount;
      let effectiveRiceCount = counts.riceCount;
      if (item.sideChoice === "Rice") {
        effectiveRotiCount = 0;
      } else if (item.sideChoice === "Rotis") {
        effectiveRiceCount = 0;
      }
      return {
        orderId: orderRow.id,
        menuItemId: item.menuItemRecordId || null,
        menuItemName: item.menuItemName,
        quantity: item.quantity,
        lineItemTotal: String(item.priceEach * item.quantity),
        rotis: item.quantity * effectiveRotiCount,
        parathas: item.quantity * counts.parathaCount,
        rice: item.quantity * effectiveRiceCount,
        sideChoice: item.sideChoice ?? null,
        curryChoices: item.curryChoices?.length ? item.curryChoices : null,
        specialInstructions: item.specialInstructions || null,
      };
    }));
  }

  // 5. Upsert curry selections — one row per curry per day for kitchen summary
  const curryTotals = new Map<string, number>();
  for (const item of input.items) {
    if (!item.curryChoices?.length) continue;
    const servingSize = item.curryServingSize ?? 1;
    for (const curryName of item.curryChoices) {
      curryTotals.set(curryName, (curryTotals.get(curryName) ?? 0) + servingSize * item.quantity);
    }
  }
  for (const [curryName, qty] of Array.from(curryTotals)) {
    try {
      await db.insert(currySelections)
        .values({ orderForDate: input.orderForDate, curryName, quantity: qty })
        .onConflictDoUpdate({
          target: [currySelections.orderForDate, currySelections.curryName],
          set: { quantity: sql`${currySelections.quantity} + ${qty}` },
        });
    } catch (err: any) {
      console.error(`Failed to upsert Curry Selection for ${curryName}:`, err?.message);
    }
  }

  // 6. Return the full order
  return getOrder(orderRow.id);
}

export async function updateOrderStatus(id: string, status: string) {
  await db.update(orders)
    .set({ status: status as (typeof orders.status.enumValues)[number] })
    .where(eq(orders.id, id));
  return getOrder(id);
}
