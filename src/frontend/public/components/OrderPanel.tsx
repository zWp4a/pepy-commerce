import { useState, type CSSProperties } from "react";
import { SidePanel, CloseButton } from "./Overlay";
import { useCart } from "../../lib/cart-context";
import { formatPrice } from "../../lib/format";
import { createOrder } from "../../lib/api-client";
import { collectionVars, getCollection } from "../../../shared/collections";
import { imageSrcSet } from "../../../shared/image";

export function OrderPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { items, updateQuantity, removeItem, totalCents, count, clear } = useCart();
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
    <SidePanel open={open} onClose={handleClose} label="Mi pedido">
      <div className="panel__top order-top">
        <h2 className="order-title">
          <span className="display">Tu pedido</span>
          {status !== "success" && items.length > 0 && (
            <span className="order-title__count">{count === 1 ? "1 pieza" : `${count} piezas`}</span>
          )}
        </h2>
        <CloseButton onClick={handleClose} />
      </div>

      {status === "success" ? (
        <div className="order-done">
          <p className="order-done__mark" aria-hidden="true">
            ✓
          </p>
          <p className="script order-done__title">¡Gracias!</p>
          <p className="order-done__text">
            Recibimos tu pedido <span className="num">#{orderId?.slice(0, 8)}</span>. Te escribimos por WhatsApp para
            coordinar el pago y la entrega.
          </p>
          <button type="button" className="btn btn--solid" onClick={handleClose}>
            Seguir mirando
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="order-empty">
          <p className="script order-empty__title">Tu pedido está vacío</p>
          <p className="order-done__text">Tocá el + de cualquier prenda para sumarla.</p>
          <button type="button" className="btn" onClick={handleClose}>
            Ver el catálogo
          </button>
        </div>
      ) : (
        <>
          <ul className="order-items">
            {items.map((item) => {
              const coll = getCollection(item.collection);
              return (
                <li className="order-item" key={item.key} style={collectionVars(coll) as CSSProperties}>
                  <div className="order-item__img">
                    {item.image ? (
                      <img src={item.image} srcSet={imageSrcSet(item.image)} sizes="76px" alt="" />
                    ) : (
                      <span className="script" aria-hidden="true">
                        P
                      </span>
                    )}
                  </div>
                  <div className="order-item__info">
                    {coll && <p className="order-item__coll">{coll.name}</p>}
                    <h3 className="coll-name order-item__name">{item.name}</h3>
                    <p className="order-item__meta">
                      <span className="order-item__size">Talle {item.size}</span>
                      <span className="num">{formatPrice(item.unitPriceCents * item.quantity)}</span>
                    </p>
                    <div className="order-item__actions">
                      <div className="stepper stepper--pill">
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
                      <button type="button" className="order-item__remove" onClick={() => removeItem(item.key)}>
                        Quitar
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="order-total">
            <div className="order-total__row">
              <span>Total</span>
              <span className="num order-total__amount">{formatPrice(totalCents)}</span>
            </div>
            <p className="order-total__note">Envío a coordinar · Pagás al recibir</p>
          </div>

          <form onSubmit={handleSubmit} className="order-form">
            <p className="order-form__title">Tus datos</p>

            <div className="field field--strong">
              <label htmlFor="customerName">Nombre</label>
              <input
                id="customerName"
                type="text"
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
                placeholder="Cómo te llamás"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="field field--strong">
              <label htmlFor="customerPhone">WhatsApp</label>
              <input
                id="customerPhone"
                type="tel"
                required
                minLength={6}
                maxLength={30}
                autoComplete="tel"
                inputMode="tel"
                placeholder="09X XXX XXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <p className="field__hint">Te escribimos a este número para confirmar.</p>
            </div>

            <div className="field field--strong">
              <label htmlFor="customerNote">Nota (opcional)</label>
              <textarea
                id="customerNote"
                rows={2}
                maxLength={500}
                placeholder="Barrio, horario, si es para regalo…"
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
              <p className="order-form__error" role="alert">
                {errorMessage}
              </p>
            )}

            <button type="submit" className="btn btn--solid btn--block order-cta" disabled={status === "submitting"}>
              {status === "submitting" ? (
                "Enviando…"
              ) : (
                <>
                  <span>Confirmar pedido</span>
                  <span className="num">{formatPrice(totalCents)}</span>
                </>
              )}
            </button>

            <ul className="order-trust">
              <li>No se cobra nada ahora</li>
              <li>Te contactamos por WhatsApp</li>
              <li>Envíos a todo Uruguay</li>
            </ul>
          </form>
        </>
      )}
    </SidePanel>
  );
}
