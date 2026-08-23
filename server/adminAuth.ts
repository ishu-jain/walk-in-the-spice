import type { Request, Response, NextFunction } from "express";
import { supabaseAdmin } from "./supabaseAdmin";

declare module "express-serve-static-core" {
  interface Request {
    adminUser?: { id: string; email: string };
  }
}

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;

export async function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Unauthorized" });

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user?.email) return res.status(401).json({ message: "Unauthorized" });

  if (ADMIN_EMAIL && data.user.email !== ADMIN_EMAIL) {
    return res.status(403).json({ message: "Forbidden" });
  }

  req.adminUser = { id: data.user.id, email: data.user.email };
  next();
}
