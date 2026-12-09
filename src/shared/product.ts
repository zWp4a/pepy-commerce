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
});

export type ProductInput = z.infer<typeof productInputSchema>;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
