// Bootstraps a fresh database with default settings and a small sample menu,
// so `npm run dev` has something to show without hand-entering data first.
// Idempotent: safe to re-run — skips rows that already exist.

import { db } from "../server/db";
import { settings, categories, menuItems, dailyMenuItems } from "../shared/db-schema";

async function seedSettings() {
  const existing = await db.select().from(settings).limit(1);
  if (existing.length > 0) {
    console.log("settings: already seeded, skipping");
    return;
  }
  await db.insert(settings).values({
    timezone: "Australia/Sydney",
    dailyCutoffTime: "12:00 PM",
    afterCutoffMessage: "Ordering is closed for today. Message us on WhatsApp to arrange a late order.",
    whatsappLink: null,
    deliveryMinimumSubtotal: "30.00",
    pickupAddress: "123 Example St, Sydney NSW",
    pickupWindowText: "5:00 PM - 7:00 PM",
    orderableWeekStartDate: null,
    orderableWeekEndDate: null,
  });
  console.log("settings: seeded 1 row");
}

async function seedCategories() {
  const rows = [
    { name: "Curries", sortOrder: 0 },
    { name: "Rice & Biryani", sortOrder: 1 },
    { name: "Sides", sortOrder: 2 },
  ];
  for (const row of rows) {
    await db.insert(categories).values(row).onConflictDoNothing({ target: categories.name });
  }
  console.log(`categories: seeded ${rows.length} rows (skipping any that exist)`);
}

async function seedMenuItems() {
  const rows = [
    { name: "Butter Chicken", defaultPrice: "18.00", category: "Curries", hasSideChoice: true, rotiCount: 2, riceCount: 1 },
    { name: "Chana Masala", defaultPrice: "15.00", category: "Curries", hasSideChoice: true, rotiCount: 2, riceCount: 1 },
    { name: "Chicken Biryani", defaultPrice: "17.00", category: "Rice & Biryani" },
    { name: "Garlic Naan", defaultPrice: "4.00", category: "Sides" },
  ];
  const ids: Record<string, string> = {};
  for (const row of rows) {
    const [inserted] = await db
      .insert(menuItems)
      .values(row)
      .onConflictDoNothing({ target: menuItems.name })
      .returning({ id: menuItems.id, name: menuItems.name });
    if (inserted) ids[inserted.name] = inserted.id;
  }
  console.log(`menu_items: seeded up to ${rows.length} rows (skipping any that exist)`);
  return ids;
}

async function seedDailyMenu(menuItemIdsByName: Record<string, string>) {
  const today = new Date().toISOString().split("T")[0];
  const names = Object.keys(menuItemIdsByName);
  if (names.length === 0) {
    console.log("daily_menu_items: no newly-seeded menu items, skipping");
    return;
  }
  for (const name of names) {
    await db
      .insert(dailyMenuItems)
      .values({ menuDate: today, menuItemId: menuItemIdsByName[name], available: true, orderingEnabled: true })
      .onConflictDoNothing();
  }
  console.log(`daily_menu_items: seeded ${names.length} rows for ${today}`);
}

async function main() {
  await seedSettings();
  await seedCategories();
  const newMenuItemIds = await seedMenuItems();
  await seedDailyMenu(newMenuItemIds);
  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
