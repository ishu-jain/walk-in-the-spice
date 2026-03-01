import { z } from "zod";

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
};

export const api = {
  settings: {
    get: { method: "GET" as const, path: "/api/settings" as const },
  },
  deliveryZones: {
    list: { method: "GET" as const, path: "/api/delivery-zones" as const },
    checkPostcode: { method: "GET" as const, path: "/api/delivery-zones/check/:postcode" as const },
  },
  menuItems: {
    list: { method: "GET" as const, path: "/api/menu-items" as const },
    create: { method: "POST" as const, path: "/api/menu-items" as const },
    update: { method: "PUT" as const, path: "/api/menu-items/:id" as const },
    delete: { method: "DELETE" as const, path: "/api/menu-items/:id" as const },
  },
  dailyMenu: {
    list: { method: "GET" as const, path: "/api/daily-menu" as const },
    all: { method: "GET" as const, path: "/api/daily-menu/all" as const },
    create: { method: "POST" as const, path: "/api/daily-menu" as const },
    update: { method: "PUT" as const, path: "/api/daily-menu/:id" as const },
    delete: { method: "DELETE" as const, path: "/api/daily-menu/:id" as const },
  },
  customers: {
    list: { method: "GET" as const, path: "/api/customers" as const },
  },
  orders: {
    list: { method: "GET" as const, path: "/api/orders" as const },
    get: { method: "GET" as const, path: "/api/orders/:id" as const },
    create: { method: "POST" as const, path: "/api/orders" as const },
    update: { method: "PUT" as const, path: "/api/orders/:id" as const },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
