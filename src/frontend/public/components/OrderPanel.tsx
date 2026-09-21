import { useState } from "react";
import { SidePanel, CloseButton } from "./Overlay";
import { useCart } from "../../lib/cart-context";
import { formatPrice } from "../../lib/format";
import { createOrder } from "../../lib/api-client";

export function OrderPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { items, updateQuantity, totalCents, clear } = useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [orderId, setOrderId] = useState<string | null>(null);

  const handleClose = () => {
    onClose();
    // El panel tarda en salir; se limpia después para que no se vea el
    // cambio de pantalla mientras se desliza.
    if (status === "success") {
      window.setTimeout(() => {
        setStatus("idle");
        setOrderId(null);
        setName("");
        setPhone("");
        setNote("");
      }, 600);
    }
  };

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
    <SidePanel open={open} onClose={handleClose} side="right" label="Mi pedido">
      <div className="panel__top">
        <p className="panel__title">Mi pedido</p>
        <CloseButton onClick={handleClose} />
      </div>

      {status === "success" ? (
        <div style={{ marginTop: "64px", textAlign: "center" }}>
          <p style={{ fontFamily: "var(--mono)", fontSize: "22px", margin: 0 }}>✓</p>
          <p className="panel__title" style={{ marginTop: "18px" }}>
            Pedido recibido
          </p>
          <p className="copy" style={{ margin: "14px auto 0" }}>
            Referencia <span className="num" style={{ fontFamily: "var(--mono)" }}>#{orderId?.slice(0, 8)}</span>. Pepy
            se va a poner en contacto por WhatsApp para coordinar el pago y la entrega.
          </p>
          <button type="button" className="btn btn--ghost" style={{ marginTop: "28px" }} onClick={handleClose}>
            Cerrar
          </button>
        </div>
      ) : (
        <>
          {items.length === 0 && <p className="copy">Todavía no agregaste productos.</p>}

          {items.map((item) => (
            <div className="row" key={item.key}>
              <div>
                <h3 className="row__name">{item.name}</h3>
                <p className="row__meta">
                  Talle {item.size} · {formatPrice(item.unitPriceCents)}
                </p>
              </div>
              <div className="stepper">
                <button
                  type="button"
                  onClick={() => updateQuantity(item.key, item.quantity - 1)}
                  aria-label={`Quitar una unidad de ${item.name}`}
                >
                  −
                </button>
                <span className="num">{item.quantity}</span>
                <button
                  type="button"
                  onClick={() => updateQuantity(item.key, item.quantity + 1)}
                  aria-label={`Agregar una unidad de ${item.name}`}
                >
                  +
                </button>
              </div>
            </div>
          ))}

          {items.length > 0 && (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  paddingTop: "18px",
                  marginTop: "18px",
                  borderTop: "1px solid var(--line)",
                }}
              >
                <span className="kicker">Total</span>
                <span className="num" style={{ fontFamily: "var(--mono)", fontSize: "15px" }}>
                  {formatPrice(totalCents)}
                </span>
              </div>

              <form onSubmit={handleSubmit} style={{ marginTop: "26px", display: "grid", gap: "18px" }}>
                <div className="field">
                  <label htmlFor="customerName">Nombre</label>
                  <input
                    id="customerName"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="customerPhone">WhatsApp / Teléfono</label>
                  <input
                    id="customerPhone"
                    type="tel"
                    required
                    minLength={6}
                    maxLength={30}
                    autoComplete="tel"
                    placeholder="09X XXX XXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="customerNote">Nota (opcional)</label>
                  <textarea
                    id="customerNote"
                    rows={2}
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>

                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  hidden
                />

                {status === "error" && (
                  <p className="copy" style={{ color: "#b3261e", textAlign: "center" }}>
                    {errorMessage}
                  </p>
                )}

                <button type="submit" className="btn btn--block" disabled={status === "submitting"}>
                  {status === "submitting" ? "Enviando…" : "Confirmar pedido"}
                </button>

                <p
                  className="copy"
                  style={{
                    textAlign: "center",
                    fontFamily: "var(--mono)",
                    fontSize: "9.5px",
                    letterSpacing: "0.08em",
                    lineHeight: 1.9,
                  }}
                >
                  No se cobra nada ahora. Pepy te contacta por WhatsApp para coordinar el pago y la entrega.
                </p>
              </form>
            </>
          )}
        </>
      )}
    </SidePanel>
  );
}
