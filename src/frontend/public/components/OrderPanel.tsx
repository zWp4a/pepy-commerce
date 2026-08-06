import { useState } from "react";
import { motion } from "framer-motion";
import { useCart } from "../../lib/cart-context";
import { formatPrice } from "../../lib/format";
import { createOrder } from "../../lib/api-client";
import { EASE_PREMIUM } from "../../lib/motion";

export function OrderPanel({ onClose }: { onClose: () => void }) {
  const { items, updateQuantity, removeItem, totalCents, clear } = useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [orderId, setOrderId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("submitting");
    setErrorMessage("");
    try {
      const result = await createOrder({
        customerName: name,
        customerPhone: phone,
        customerNote: note,
        website,
        items: items.map((i) => ({ productId: i.productId, size: i.size, quantity: i.quantity })),
      });
      setOrderId(result.id);
      setStatus("success");
      clear();
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "No se pudo enviar el pedido");
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex justify-end bg-ink/40"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <motion.div
        className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-cream p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ duration: 0.4, ease: EASE_PREMIUM }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl text-ink">Tu pedido</h2>
          <button type="button" onClick={onClose} className="text-ink/50 hover:text-ink" aria-label="Cerrar">
            ✕
          </button>
        </div>

        {status === "success" ? (
          <div className="mt-8 flex flex-1 flex-col items-center justify-center text-center">
            <motion.p
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: EASE_PREMIUM }}
              className="text-4xl"
            >
              ✓
            </motion.p>
            <h3 className="mt-4 font-serif text-2xl text-ink">¡Pedido recibido!</h3>
            <p className="mt-2 text-sm text-ink/70">
              Referencia #{orderId?.slice(0, 8)}. Pepy se va a poner en contacto por WhatsApp para coordinar el pago
              y la entrega.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-white"
            >
              Cerrar
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 space-y-4">
              {items.length === 0 && <p className="text-sm text-ink/60">Todavía no agregaste productos.</p>}
              {items.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 border-b border-ink/10 pb-3">
                  <div>
                    <p className="text-sm font-medium text-ink">{item.name}</p>
                    <p className="text-xs text-ink/60">Talle {item.size}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <motion.button
                      type="button"
                      onClick={() => updateQuantity(item.key, item.quantity - 1)}
                      whileTap={{ scale: 0.85 }}
                      className="h-7 w-7 rounded-full border border-ink/15 text-ink"
                      aria-label="Restar"
                    >
                      −
                    </motion.button>
                    <span className="w-4 text-center text-sm">{item.quantity}</span>
                    <motion.button
                      type="button"
                      onClick={() => updateQuantity(item.key, item.quantity + 1)}
                      whileTap={{ scale: 0.85 }}
                      className="h-7 w-7 rounded-full border border-ink/15 text-ink"
                      aria-label="Sumar"
                    >
                      +
                    </motion.button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      className="ml-1 text-xs text-ink/40 hover:text-red-600"
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {items.length > 0 && (
              <>
                <div className="mt-4 flex items-center justify-between text-base font-medium text-ink">
                  <span>Total</span>
                  <span>{formatPrice(totalCents)}</span>
                </div>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="text-sm text-ink/70" htmlFor="customerName">
                      Nombre
                    </label>
                    <input
                      id="customerName"
                      required
                      minLength={2}
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-ink/70" htmlFor="customerPhone">
                      WhatsApp / Teléfono
                    </label>
                    <input
                      id="customerPhone"
                      required
                      minLength={6}
                      maxLength={30}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="09X XXX XXX"
                      className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-ink/70" htmlFor="customerNote">
                      Nota (opcional)
                    </label>
                    <textarea
                      id="customerNote"
                      maxLength={500}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={2}
                      className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm text-ink"
                    />
                  </div>
                  <input
                    type="text"
                    name="website"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    className="hidden"
                    aria-hidden="true"
                  />

                  {status === "error" && <p className="text-sm text-red-600">{errorMessage}</p>}

                  <motion.button
                    type="submit"
                    disabled={status === "submitting"}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ duration: 0.2, ease: EASE_PREMIUM }}
                    className="w-full rounded-full bg-pepy px-6 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
                  >
                    {status === "submitting" ? "Enviando…" : "Confirmar pedido"}
                  </motion.button>
                  <p className="text-center text-xs text-ink/50">
                    No se cobra nada ahora. Pepy te contacta por WhatsApp para coordinar el pago y la entrega.
                  </p>
                </form>
              </>
            )}
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
