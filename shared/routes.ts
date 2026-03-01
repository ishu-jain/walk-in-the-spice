import { z } from 'zod';
import { 
  insertCustomerSchema, 
  insertMenuItemSchema, 
  insertOrderSchema, 
  createOrderRequestSchema, 
  customers, 
  menuItems, 
  orders, 
  orderItems 
} from './schema';

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
  internal: z.object({ message: z.string() }),
};

export const api = {
  menuItems: {
    list: {
      method: 'GET' as const,
      path: '/api/menu-items' as const,
      responses: { 200: z.array(z.custom<typeof menuItems.$inferSelect>()) },
    },
    create: {
      method: 'POST' as const,
      path: '/api/menu-items' as const,
      input: insertMenuItemSchema,
      responses: { 201: z.custom<typeof menuItems.$inferSelect>(), 400: errorSchemas.validation },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/menu-items/:id' as const,
      input: insertMenuItemSchema.partial(),
      responses: { 200: z.custom<typeof menuItems.$inferSelect>(), 404: errorSchemas.notFound },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/menu-items/:id' as const,
      responses: { 204: z.void(), 404: errorSchemas.notFound },
    },
  },
  customers: {
    list: {
      method: 'GET' as const,
      path: '/api/customers' as const,
      responses: { 200: z.array(z.custom<typeof customers.$inferSelect>()) },
    },
    create: {
      method: 'POST' as const,
      path: '/api/customers' as const,
      input: insertCustomerSchema,
      responses: { 201: z.custom<typeof customers.$inferSelect>(), 400: errorSchemas.validation },
    },
  },
  orders: {
    list: {
      method: 'GET' as const,
      path: '/api/orders' as const,
      input: z.object({
        date: z.string().optional(), // 'YYYY-MM-DD'
        status: z.string().optional()
      }).optional(),
      responses: { 200: z.array(z.any()) }, // Contains nested customer and items
    },
    get: {
      method: 'GET' as const,
      path: '/api/orders/:id' as const,
      responses: { 200: z.any(), 404: errorSchemas.notFound },
    },
    create: {
      method: 'POST' as const,
      path: '/api/orders' as const,
      input: createOrderRequestSchema,
      responses: { 201: z.any(), 400: errorSchemas.validation },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/orders/:id' as const,
      input: insertOrderSchema.partial(),
      responses: { 200: z.any(), 404: errorSchemas.notFound },
    },
  }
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
