import Airtable from "airtable";

const BASE_ID = "apphKByhOldQioQJT";

const T = {
  SETTINGS: "tblcNyR4NE2JwrkA9",
  DELIVERY_ZONES: "tblrew7fAEq9BAt57",
  CUSTOMERS: "tblqi76IqvFtHoGTs",
  MENU_ITEMS: "tblgVyJYiAkKMROnN",
  DAILY_MENU: "tblPJUY56d49dHQQn",
  ORDERS: "tblzjHHiYF4tnuOb4",
  ORDER_ITEMS: "tbl9tUGXF13CyOHWS",
  CURRY_SELECTIONS: "Curry Selections",
};

function parseCurryOptions(val: unknown): string[] | null {
  if (typeof val !== "string" || !val.trim()) return null;
  const opts = val.split(",").map((s) => s.trim()).filter(Boolean);
  return opts.length > 0 ? opts : null;
}

function getBase() {
  if (!process.env.AIRTABLE_API_TOKEN) throw new Error("AIRTABLE_API_TOKEN not set");
  return new Airtable({ apiKey: process.env.AIRTABLE_API_TOKEN }).base(BASE_ID);
}

function base() { return getBase(); }

// ─── SETTINGS ────────────────────────────────────────────────────────────────

export async function getSettings() {
  const records = await base()(T.SETTINGS).select({ maxRecords: 1 }).all();
  if (!records.length) return null;
  const f = records[0].fields as any;
  const rawEnd = f["Orderable Week End Date"];
  const orderableWeekEndDate = rawEnd ? (rawEnd as string).split("T")[0] : null;
  return {
    id: records[0].id,
    timezone: f["Timezone"] || "UTC",
    dailyCutoffTime: f["Daily cutoff time"] || "12:00 PM",
    afterCutoffMessage: f["After cutoff message"] || "Ordering is closed for today.",
    whatsappLink: f["WhatsApp link"] || null,
    deliveryMinimumSubtotal: f["Delivery minimum subtotal"] || 0,
    pickupAddress: f["Pickup address"] || "",
    pickupWindowText: f["Pickup window text"] || "",
    orderableWeekStartDate: (f["Orderable Week Start Date"] as string) || null,
    orderableWeekEndDate,
  };
}

// ─── DELIVERY ZONES ───────────────────────────────────────────────────────────

export async function getDeliveryZones() {
  const records = await base()(T.DELIVERY_ZONES).select({
    filterByFormula: "{Active} = 1",
  }).all();
  return records.map((r) => {
    const f = r.fields as any;
    return {
      id: r.id,
      postcode: (f["Postcode"] || "").toString().toUpperCase().replace(/\s+/g, ""),
      name: (f["Name"] || "").toString().trim(),
      deliveryFee: f["Delivery Fee"] || 0,
      notes: f["Notes"] || null,
    };
  });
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

export async function getMenuItems() {
  const records = await base()(T.MENU_ITEMS).select().all();
  return records.map((r) => {
    const f = r.fields as any;
    return {
      id: r.id,
      name: f["Item Name"] || "",
      defaultPrice: f["Default Price"] || 0,
      active: f["Active"] !== false,
      isRegular: f["Regular"] === true,
      category: (f["Category"] as string) || null,
      hasSideChoice: f["Has Side Choice"] === true,
      curryOptions: parseCurryOptions(f["Curry Options"]),
      curryChoiceCount: (f["Curry Choice Count"] as number) || null,
      curryServingSize: (f["Curry Serving Size"] as number) || 1,
    };
  });
}

export async function createMenuItem(data: { name: string; defaultPrice: number; active?: boolean }) {
  const [record] = await base()(T.MENU_ITEMS).create([{
    fields: {
      "Item Name": data.name,
      "Default Price": data.defaultPrice,
      "Active": data.active !== false,
    } as any,
  }]);
  const f = record.fields as any;
  return { id: record.id, name: f["Item Name"], defaultPrice: f["Default Price"] || 0, active: f["Active"] !== false };
}

export async function updateMenuItem(id: string, data: Partial<{ name: string; defaultPrice: number; active: boolean }>) {
  const fields: any = {};
  if (data.name !== undefined) fields["Item Name"] = data.name;
  if (data.defaultPrice !== undefined) fields["Default Price"] = data.defaultPrice;
  if (data.active !== undefined) fields["Active"] = data.active;
  const record = await base()(T.MENU_ITEMS).update(id, fields);
  const f = record.fields as any;
  return { id: record.id, name: f["Item Name"], defaultPrice: f["Default Price"] || 0, active: f["Active"] !== false };
}

export async function deleteMenuItem(id: string) {
  await base()(T.MENU_ITEMS).destroy(id);
}

// ─── CATEGORY ORDER ───────────────────────────────────────────────────────────

let _categoryOrderCache: string[] | null = null;

export async function getCategoryOrder(): Promise<string[]> {
  if (_categoryOrderCache) return _categoryOrderCache;
  const token = process.env.AIRTABLE_API_TOKEN;
  if (!token) return [];
  try {
    const res = await fetch(`https://api.airtable.com/v0/meta/bases/${BASE_ID}/tables`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const data = await res.json() as any;
    const table = data.tables?.find((t: any) => t.id === T.MENU_ITEMS);
    const field = table?.fields?.find((f: any) => f.name === "Category" && f.type === "singleSelect");
    const choices: string[] = (field?.options?.choices ?? []).map((c: any) => c.name as string);
    _categoryOrderCache = choices;
    return choices;
  } catch {
    return [];
  }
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

// ─── DAILY MENU ───────────────────────────────────────────────────────────────

export async function getDailyMenu(date?: string) {
  const targetDate = date || new Date().toISOString().split("T")[0];
  const records = await base()(T.DAILY_MENU).select({
    filterByFormula: `AND(IS_SAME({Menu Date}, '${targetDate}', 'day'), {Available} = 1, {Ordering Enabled} = 1)`,
  }).all();

  // Fetch menu item details for each daily menu entry
  const menuItemIds = records
    .map((r) => (r.fields as any)["Menu Item"]?.[0])
    .filter(Boolean);

  const menuItemMap: Record<string, any> = {};
  if (menuItemIds.length > 0) {
    const itemRecords = await base()(T.MENU_ITEMS).select({
      filterByFormula: `OR(${menuItemIds.map((id: string) => `RECORD_ID()='${id}'`).join(",")})`,
    }).all();
    itemRecords.forEach((r) => {
      menuItemMap[r.id] = r.fields;
    });
  }

  const entries = records.map((r) => {
    const f = r.fields as any;
    const menuItemId = f["Menu Item"]?.[0];
    const menuItemFields = menuItemMap[menuItemId] || {};
    return {
      id: r.id,
      menuDate: f["Menu Date"],
      menuItemId: menuItemId || null,
      menuItemName: (menuItemFields["Item Name"] as string) || "Unknown Item",
      description: (Array.isArray(f["Description"]) ? f["Description"][0] : f["Description"]) || null,
      priceToday: f["Price Today"] || menuItemFields["Default Price"] || 0,
      available: f["Available"] !== false,
      orderingEnabled: f["Ordering Enabled"] !== false,
      maxQty: f["Max Qty"] || null,
      category: (menuItemFields["Category"] as string) || null,
      sideItems: (f["Includes"] as string) || null,
      dealQty: (f["Deal Qty"] as number) || null,
      dealPrice: (f["Deal Price"] as number) || null,
      hasSideChoice: menuItemFields["Has Side Choice"] === true,
      curryOptions: parseCurryOptions(menuItemFields["Curry Options"]),
      curryChoiceCount: (menuItemFields["Curry Choice Count"] as number) || null,
      curryServingSize: (menuItemFields["Curry Serving Size"] as number) || 1,
    };
  });

  // Inject regular items not already scheduled for this date
  const allItems = await getMenuItems();
  const regularItems = allItems.filter((i) => i.isRegular && i.active);
  if (regularItems.length > 0) {
    const scheduledIds = new Set(entries.map((e) => e.menuItemId));
    for (const ri of regularItems) {
      if (!scheduledIds.has(ri.id)) {
        entries.push({
          id: `regular-${ri.id}-${targetDate}`,
          menuDate: targetDate,
          menuItemId: ri.id,
          menuItemName: ri.name,
          description: null,
          priceToday: ri.defaultPrice,
          available: true,
          orderingEnabled: true,
          maxQty: null,
          category: ri.category,
          sideItems: null,
          dealQty: null,
          dealPrice: null,
          hasSideChoice: ri.hasSideChoice,
          curryOptions: ri.curryOptions,
          curryChoiceCount: ri.curryChoiceCount,
          curryServingSize: ri.curryServingSize,
        });
      }
    }
  }

  return entries;
}

export async function getAllDailyMenuEntries() {
  const records = await base()(T.DAILY_MENU).select({
    sort: [{ field: "Menu Date", direction: "desc" }],
    maxRecords: 200,
  }).all();

  const menuItemIds = records
    .map((r) => (r.fields as any)["Menu Item"]?.[0])
    .filter(Boolean);

  const menuItemMap: Record<string, any> = {};
  if (menuItemIds.length > 0) {
    const itemRecords = await base()(T.MENU_ITEMS).select({
      filterByFormula: `OR(${menuItemIds.map((id: string) => `RECORD_ID()='${id}'`).join(",")})`,
    }).all();
    itemRecords.forEach((r) => {
      menuItemMap[r.id] = r.fields;
    });
  }

  return records.map((r) => {
    const f = r.fields as any;
    const menuItemId = f["Menu Item"]?.[0];
    const menuItemFields = menuItemMap[menuItemId] || {};
    return {
      id: r.id,
      menuDate: f["Menu Date"],
      menuItemId: menuItemId || null,
      menuItemName: (menuItemFields["Item Name"] as string) || "Unknown Item",
      description: (Array.isArray(f["Description"]) ? f["Description"][0] : f["Description"]) || null,
      priceToday: f["Price Today"] || menuItemFields["Default Price"] || 0,
      available: f["Available"] !== false,
      orderingEnabled: f["Ordering Enabled"] !== false,
      maxQty: f["Max Qty"] || null,
      category: (menuItemFields["Category"] as string) || null,
      sideItems: (f["Includes"] as string) || null,
      dealQty: (f["Deal Qty"] as number) || null,
      dealPrice: (f["Deal Price"] as number) || null,
      hasSideChoice: menuItemFields["Has Side Choice"] === true,
      curryOptions: parseCurryOptions(menuItemFields["Curry Options"]),
      curryChoiceCount: (menuItemFields["Curry Choice Count"] as number) || null,
      curryServingSize: (menuItemFields["Curry Serving Size"] as number) || 1,
    };
  });
}

export async function getDailyMenuForWeek(startDate: string, endDate: string) {
  const records = await base()(T.DAILY_MENU).select({
    filterByFormula: `AND({Available} = 1, {Ordering Enabled} = 1, DATESTR({Menu Date}) >= '${startDate}', DATESTR({Menu Date}) <= '${endDate}')`,
  }).all();

  const menuItemIds = records
    .map((r) => (r.fields as any)["Menu Item"]?.[0])
    .filter(Boolean);

  const menuItemMap: Record<string, any> = {};
  if (menuItemIds.length > 0) {
    const itemRecords = await base()(T.MENU_ITEMS).select({
      filterByFormula: `OR(${menuItemIds.map((id: string) => `RECORD_ID()='${id}'`).join(",")})`,
    }).all();
    itemRecords.forEach((r) => { menuItemMap[r.id] = r.fields; });
  }

  const entries = records.map((r) => {
    const f = r.fields as any;
    const menuItemId = f["Menu Item"]?.[0];
    const menuItemFields = menuItemMap[menuItemId] || {};
    return {
      id: r.id,
      menuDate: f["Menu Date"],
      menuItemId: menuItemId || null,
      menuItemName: (menuItemFields["Item Name"] as string) || "Unknown Item",
      description: (Array.isArray(f["Description"]) ? f["Description"][0] : f["Description"]) || null,
      priceToday: f["Price Today"] || menuItemFields["Default Price"] || 0,
      available: f["Available"] !== false,
      orderingEnabled: f["Ordering Enabled"] !== false,
      maxQty: f["Max Qty"] || null,
      category: (menuItemFields["Category"] as string) || null,
      sideItems: (f["Includes"] as string) || null,
      dealQty: (f["Deal Qty"] as number) || null,
      dealPrice: (f["Deal Price"] as number) || null,
      hasSideChoice: menuItemFields["Has Side Choice"] === true,
      curryOptions: parseCurryOptions(menuItemFields["Curry Options"]),
      curryChoiceCount: (menuItemFields["Curry Choice Count"] as number) || null,
      curryServingSize: (menuItemFields["Curry Serving Size"] as number) || 1,
    };
  });

  // Inject regular items for every date in the week range
  const allItems = await getMenuItems();
  const regularItems = allItems.filter((i) => i.isRegular && i.active);
  if (regularItems.length > 0) {
    // All dates in the range, not just those with manual entries
    const allDates = generateDateRange(startDate, endDate);
    for (const date of allDates) {
      const scheduledIds = new Set(
        entries.filter((e) => (e.menuDate as string).split("T")[0] === date).map((e) => e.menuItemId)
      );
      for (const ri of regularItems) {
        if (!scheduledIds.has(ri.id)) {
          entries.push({
            id: `regular-${ri.id}-${date}`,
            menuDate: date,
            menuItemId: ri.id,
            menuItemName: ri.name,
            description: null,
            priceToday: ri.defaultPrice,
            available: true,
            orderingEnabled: true,
            maxQty: null,
            category: ri.category,
            sideItems: null,
            dealQty: null,
            dealPrice: null,
            hasSideChoice: ri.hasSideChoice,
            curryOptions: ri.curryOptions,
            curryChoiceCount: ri.curryChoiceCount,
            curryServingSize: ri.curryServingSize,
          });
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
  const [record] = await base()(T.DAILY_MENU).create([{
    fields: {
      "Menu Date": data.menuDate,
      "Menu Item": [data.menuItemId],
      "Price Today": data.priceToday,
      "Available": data.available !== false,
      "Ordering Enabled": data.orderingEnabled !== false,
      ...(data.maxQty != null ? { "Max Qty": data.maxQty } : {}),
    } as any,
  }]);
  const f = record.fields as any;
  return { id: record.id, menuDate: f["Menu Date"], menuItemId: (f["Menu Item"] as string[])?.[0] || null, priceToday: f["Price Today"] || 0, available: f["Available"] !== false, orderingEnabled: f["Ordering Enabled"] !== false, maxQty: f["Max Qty"] || null };
}

export async function updateDailyMenuItem(id: string, data: Partial<{
  priceToday: number;
  available: boolean;
  orderingEnabled: boolean;
  maxQty: number | null;
}>) {
  const fields: any = {};
  if (data.priceToday !== undefined) fields["Price Today"] = data.priceToday;
  if (data.available !== undefined) fields["Available"] = data.available;
  if (data.orderingEnabled !== undefined) fields["Ordering Enabled"] = data.orderingEnabled;
  if (data.maxQty !== undefined) fields["Max Qty"] = data.maxQty;
  const record = await base()(T.DAILY_MENU).update(id, fields);
  const f = record.fields as any;
  return { id: record.id, menuDate: f["Menu Date"], priceToday: f["Price Today"] || 0, available: f["Available"] !== false, orderingEnabled: f["Ordering Enabled"] !== false, maxQty: f["Max Qty"] || null };
}

export async function deleteDailyMenuItem(id: string) {
  await base()(T.DAILY_MENU).destroy(id);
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

export async function getCustomers() {
  const records = await base()(T.CUSTOMERS).select({
    sort: [{ field: "Customer Name", direction: "asc" }],
  }).all();
  return records.map((r) => {
    const f = r.fields as any;
    return {
      id: r.id,
      name: f["Customer Name"] || "",
      mobileRaw: f["Mobile Raw"] || "",
      email: f["Email"] || null,
      totalOrders: f["Total Orders"] || 0,
    };
  });
}

export async function findCustomerByPhone(phone: string) {
  const normalized = normalizePhone(phone);
  const records = await base()(T.CUSTOMERS).select({
    filterByFormula: `OR({Mobile Raw} = '${phone}', {Mobile Normalized} = '${normalized}')`,
    maxRecords: 1,
  }).all();
  if (!records.length) return null;
  const f = records[0].fields as any;
  return { id: records[0].id, name: f["Customer Name"] || "", mobileRaw: f["Mobile Raw"] || "", email: f["Email"] || null };
}

export async function createCustomer(data: { firstName: string; lastName: string; mobileRaw: string; email?: string }) {
  const fullName = `${data.firstName} ${data.lastName}`.trim();
  const [record] = await base()(T.CUSTOMERS).create([{
    fields: {
      "First Name": data.firstName,
      "Last Name": data.lastName,
      "Customer Name": fullName,
      "Mobile Raw": data.mobileRaw,
      "Mobile Normalized": normalizePhone(data.mobileRaw),
      ...(data.email ? { "Email": data.email } : {}),
    } as any,
  }]);
  const f = record.fields as any;
  return { id: record.id, name: f["Customer Name"] || fullName, mobileRaw: f["Mobile Raw"] || "", email: f["Email"] || null };
}

// ─── ORDERS ───────────────────────────────────────────────────────────────────

async function enrichOrder(orderRecord: any) {
  const f = orderRecord.fields as any;
  const customerId = f["Customer"]?.[0];
  const orderItemIds: string[] = f["Order Items"] || [];

  const [customerRecord, orderItemRecords] = await Promise.all([
    customerId
      ? base()(T.CUSTOMERS).find(customerId).catch(() => null)
      : Promise.resolve(null),
    orderItemIds.length > 0
      ? base()(T.ORDER_ITEMS).select({
          filterByFormula: `OR(${orderItemIds.map((id) => `RECORD_ID()='${id}'`).join(",")})`,
        }).all()
      : Promise.resolve([]),
  ]);

  const customer = customerRecord
    ? {
        id: customerRecord.id,
        name: (customerRecord.fields as any)["Customer Name"] || "",
        mobileRaw: (customerRecord.fields as any)["Mobile Raw"] || "",
        email: (customerRecord.fields as any)["Email"] || null,
      }
    : null;

  // Collect linked menu item IDs so we can batch-fetch their names
  const linkedMenuItemIds = orderItemRecords
    .map((ir) => (ir.fields as any)["Menu Item (Linked)"]?.[0])
    .filter((id): id is string => !!id && id.startsWith("rec"));

  const menuItemNameMap: Record<string, string> = {};
  if (linkedMenuItemIds.length > 0) {
    const menuItemRecords = await base()(T.MENU_ITEMS).select({
      filterByFormula: `OR(${linkedMenuItemIds.map((id) => `RECORD_ID()='${id}'`).join(",")})`,
      fields: ["Item Name"],
    }).all();
    menuItemRecords.forEach((r) => {
      menuItemNameMap[r.id] = (r.fields as any)["Item Name"] || "";
    });
  }

  const items = orderItemRecords.map((ir) => {
    const fi = ir.fields as any;
    const linkedId = fi["Menu Item (Linked)"]?.[0];
    const menuItemName = (linkedId && menuItemNameMap[linkedId])
      || fi["Menu Item"]
      || "";
    return {
      id: ir.id,
      menuItemName,
      quantity: fi["Quantity"] || 1,
      specialInstructions: fi["Special Instructions"] || null,
      lineItemTotal: fi["Line Item Total"] || 0,
    };
  });

  return {
    id: orderRecord.id,
    orderNumber: f["Order # (Day-Month-Number)"] || null,
    createdAt: f["Created"] || null,
    orderForDate: f["Order Date"] || null,
    customer,
    orderType: f["Order Type"] || "pickup",
    deliveryPostcode: f["Delivery Postcode"] || null,
    deliveryAddress: f["Delivery Address"] || null,
    deliveryFee: f["Delivery Fee"] || 0,
    subtotal: f["Subtotal"] || 0,
    total: f["Total"] || 0,
    paymentStatus: f["Payment Status"] || null,
    status: f["Status"] || "New",
    notes: f["Notes"] || null,
    items,
  };
}

export async function getOrders(filters?: { date?: string; status?: string }) {
  let formula = "";
  const conditions: string[] = [];
  if (filters?.date) conditions.push(`{Order Date} = '${filters.date}'`);
  if (filters?.status) conditions.push(`{Status} = '${filters.status}'`);
  if (conditions.length === 1) formula = conditions[0];
  else if (conditions.length > 1) formula = `AND(${conditions.join(",")})`;

  const records = await base()(T.ORDERS).select({
    ...(formula ? { filterByFormula: formula } : {}),
    sort: [{ field: "Created", direction: "desc" }],
    maxRecords: 200,
  }).all();

  return Promise.all(records.map(enrichOrder));
}

export async function getOrder(id: string) {
  const record = await base()(T.ORDERS).find(id).catch(() => null);
  if (!record) return null;
  return enrichOrder(record);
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
  const records = await base()(T.ORDERS).select({
    filterByFormula: `{Stripe Payment Intent ID} = '${paymentIntentId}'`,
    maxRecords: 1,
  }).all();
  if (!records.length) return null;
  return enrichOrder(records[0]);
}

export async function findOrderBySessionId(sessionId: string) {
  const records = await base()(T.ORDERS).select({
    filterByFormula: `{Stripe Checkout Session ID} = '${sessionId}'`,
    maxRecords: 1,
  }).all();
  if (!records.length) return null;
  return enrichOrder(records[0]);
}

export async function createOrder(input: CreateOrderInput) {
  // 1. Find or create customer
  let customer = await findCustomerByPhone(input.customer.mobileRaw);
  if (!customer) {
    customer = await createCustomer(input.customer);
  } else {
    const newFullName = `${input.customer.firstName} ${input.customer.lastName}`.trim();
    if (newFullName && newFullName !== customer.name) {
      // Update First Name + Last Name first (always writable fields)
      await base()(T.CUSTOMERS).update(customer.id, {
        "First Name": input.customer.firstName,
        "Last Name": input.customer.lastName,
      } as any).catch((err: any) => {
        console.error("Failed to update customer first/last name:", err?.message);
      });
      // Update Customer Name separately — it may be a formula field in Airtable,
      // in which case Airtable will reject it (and auto-compute from First/Last Name instead)
      await base()(T.CUSTOMERS).update(customer.id, {
        "Customer Name": newFullName,
      } as any).catch(() => {
        // Silently ignore — formula fields can't be set via API; Airtable computes the value
      });
      customer = { ...customer, name: newFullName };
    }
  }

  // 1b. For delivery orders, update customer with latest address details
  if (input.orderType === "Delivery" && (input.deliveryAddress || input.deliveryPostcode || input.deliverySuburb)) {
    const customerUpdateFields: any = {};
    if (input.deliveryAddress) customerUpdateFields["Delivery Address"] = input.deliveryAddress;
    if (input.deliveryPostcode) customerUpdateFields["Postcode"] = Number(input.deliveryPostcode);
    if (input.deliverySuburb) customerUpdateFields["Suburb"] = input.deliverySuburb;
    await base()(T.CUSTOMERS).update(customer.id, customerUpdateFields).catch((err: any) => {
      console.error("Failed to update customer delivery fields:", err?.message);
    });
  }

  // 2. Fetch roti/paratha counts for all linked menu items in this order
  const linkedMenuItemIds = input.items
    .map(i => i.menuItemRecordId)
    .filter((id): id is string => !!id && id.startsWith("rec"));

  const rotiParathaMap: Record<string, { rotiCount: number; parathaCount: number; riceCount: number }> = {};
  if (linkedMenuItemIds.length > 0) {
    const menuItemRecords = await base()(T.MENU_ITEMS).select({
      filterByFormula: `OR(${linkedMenuItemIds.map(id => `RECORD_ID()='${id}'`).join(",")})`,
      fields: ["Roti Count", "Paratha Count", "Rice Count"],
    }).all();
    menuItemRecords.forEach(r => {
      const f = r.fields as any;
      rotiParathaMap[r.id] = {
        rotiCount: Number(f["Roti Count"] || 0),
        parathaCount: Number(f["Paratha Count"] || 0),
        riceCount: Number(f["Rice Count"] || 0),
      };
    });
  }

  // Calculate order-level totals, respecting sideChoice for non-veg combos
  let totalRotis = 0;
  let totalParathas = 0;
  let totalRice = 0;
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
  }

  // 3. Create the order record (with production totals)
  const [orderRecord] = await base()(T.ORDERS).create([{
    fields: {
      "Customer": [customer.id],
      "Order Date": input.orderForDate,
      "Order Type": input.orderType,
      ...(input.deliveryPostcode ? { "Delivery Postcode": input.deliveryPostcode } : {}),
      ...(input.deliveryAddress ? { "Delivery Address": input.deliveryAddress } : {}),
      "Delivery Fee": input.deliveryFee,
      "Status": "New",
      ...(totalRotis > 0 ? { "Total Rotis": totalRotis } : {}),
      ...(totalParathas > 0 ? { "Total Parathas": totalParathas } : {}),
      ...(totalRice > 0 ? { "Total Rice": totalRice } : {}),
      ...(input.spiceLevel ? { "Spice Level": input.spiceLevel } : {}),
      ...(input.stripePaymentIntentId ? { "Payment Status": "Paid" } : {}),
      ...(input.stripePaymentIntentId ? { "Stripe Payment Intent ID": input.stripePaymentIntentId } : {}),
      ...(input.stripeCheckoutSessionId ? { "Stripe Checkout Session ID": input.stripeCheckoutSessionId } : {}),
      ...(input.notes ? { "Notes": input.notes } : {}),
    } as any,
  }]);

  // 4. Create order items (with per-line roti/paratha counts and side choice)
  if (input.items.length > 0) {
    await base()(T.ORDER_ITEMS).create(
      input.items.map((item) => {
        const hasLinkedRecord = item.menuItemRecordId?.startsWith("rec");
        const counts = rotiParathaMap[item.menuItemRecordId || ""] || { rotiCount: 0, parathaCount: 0, riceCount: 0 };
        let effectiveRotiCount = counts.rotiCount;
        let effectiveRiceCount = counts.riceCount;
        if (item.sideChoice === "Rice") {
          effectiveRotiCount = 0;
        } else if (item.sideChoice === "Rotis") {
          effectiveRiceCount = 0;
        }
        const rotis = item.quantity * effectiveRotiCount;
        const parathas = item.quantity * counts.parathaCount;
        const rice = item.quantity * effectiveRiceCount;
        return {
          fields: {
            "Order": [orderRecord.id],
            ...(hasLinkedRecord
              ? { "Menu Item (Linked)": [item.menuItemRecordId] }
              : { "Menu Item": item.menuItemName }),
            "Quantity": item.quantity,
            "Line Item Total": item.priceEach * item.quantity,
            ...(rotis > 0 ? { "Rotis": rotis } : {}),
            ...(parathas > 0 ? { "Parathas": parathas } : {}),
            ...(rice > 0 ? { "Rice": rice } : {}),
            ...(item.sideChoice ? { "Side Choice": item.sideChoice } : {}),
            ...(item.specialInstructions ? { "Special Instructions": item.specialInstructions } : {}),
          } as any,
        };
      })
    );
  }

  // 5. Upsert Curry Selections — one record per curry per day for kitchen summary
  const curryTotals = new Map<string, number>();
  for (const item of input.items) {
    if (!item.curryChoices?.length) continue;
    const servingSize = item.curryServingSize ?? 1;
    for (const curryName of item.curryChoices) {
      curryTotals.set(curryName, (curryTotals.get(curryName) ?? 0) + servingSize * item.quantity);
    }
  }
  for (const [curryName, qty] of curryTotals) {
    try {
      const existing = await base()(T.CURRY_SELECTIONS).select({
        filterByFormula: `AND({Curry Name} = '${curryName.replace(/'/g, "\\'")}', {Order Date} = '${input.orderForDate}')`,
        maxRecords: 1,
      }).firstPage();
      if (existing.length > 0) {
        const currentQty = (existing[0].fields as any)["Quantity"] || 0;
        await base()(T.CURRY_SELECTIONS).update(existing[0].id, { "Quantity": currentQty + qty } as any);
      } else {
        await base()(T.CURRY_SELECTIONS).create([{
          fields: {
            "Curry Name": curryName,
            "Quantity": qty,
            "Order Date": input.orderForDate,
          } as any,
        }]);
      }
    } catch (err: any) {
      console.error(`Failed to upsert Curry Selection for ${curryName}:`, err?.message);
    }
  }

  // 6. Return the full order
  return getOrder(orderRecord.id);
}

export async function updateOrderStatus(id: string, status: string) {
  await base()(T.ORDERS).update(id, { "Status": status } as any);
  return getOrder(id);
}
