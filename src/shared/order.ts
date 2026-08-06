import { z } from "zod";

export const orderItemSchema = z.object({
  productId: z.string().uuid(),
  size: z.string().min(1).max(20),
  quantity: z.number().int().min(1).max(20),
});

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Ingresá tu nombre").max(100),
  customerPhone: z
    .string()
    .trim()
    .min(6, "Ingresá un teléfono válido")
    .max(30)
    .regex(/^[0-9+\s()-]+$/, "Ingresá un teléfono válido"),
  customerNote: z.string().trim().max(500).optional().or(z.literal("")),
  items: z.array(orderItemSchema).min(1, "Agregá al menos un producto").max(20),
  // Honeypot: real users never fill this hidden field; bots often do.
  // Deliberately unconstrained here — rejecting it in validation would give bots
  // a signal; instead the server accepts the shape and silently no-ops later.
  website: z.string().max(200).optional().or(z.literal("")),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
