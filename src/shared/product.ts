import { z } from "zod";
import { COLLECTION_SLUGS } from "./collections";

export const PRODUCT_CATEGORIES = ["conjuntos", "bodies", "corpinos", "pijamas", "accesorios", "regalos"] as const;

export const productInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.enum(PRODUCT_CATEGORIES),
  collection: z.enum(COLLECTION_SLUGS).nullable().optional(),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  priceCents: z.number().int().min(0).max(100_000_00),
  sizes: z.array(z.string().trim().min(1).max(20)).min(1).max(15),
  active: z.boolean().optional(),
  /** Si lleva control de stock: las entregas lo descuentan. */
  trackStock: z.boolean().optional(),
  costCents: z.number().int().min(0).max(100_000_00).nullable().optional(),
  minStock: z.number().int().min(0).max(100_000).optional(),
});

export const stockOperationSchema = z.object({
  kind: z.enum(["ingreso", "ajuste", "devolucion"]),
  /** ingreso/devolución: cantidad que entra. ajuste: cantidad contada. */
  lines: z
    .array(z.object({ size: z.string().trim().min(1).max(20), quantity: z.number().int().min(0).max(100_000) }))
    .min(1)
    .max(30),
  note: z.string().trim().max(300).optional(),
});
export type StockOperation = z.infer<typeof stockOperationSchema>;

export type ProductInput = z.infer<typeof productInputSchema>;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
