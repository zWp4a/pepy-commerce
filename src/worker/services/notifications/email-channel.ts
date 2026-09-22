import type { NotificationChannel, NotificationResult, OrderForNotification } from "./types";
import { formatPrice } from "../../../shared/format";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export class EmailNotificationChannel implements NotificationChannel {
  readonly name = "email" as const;

  constructor(
    private readonly apiKey: string | undefined,
    private readonly fromEmail: string,
    private readonly toEmail: string,
  ) {}

  async notifyNewOrder(order: OrderForNotification): Promise<NotificationResult> {
    if (!this.apiKey) {
      return { channel: "email", status: "failed", providerResponse: "RESEND_API_KEY no configurada" };
    }

    const itemsHtml = order.items
      .map(
        (i) =>
          `<li>${i.quantity}x ${escapeHtml(i.productNameSnapshot)} (talle ${escapeHtml(i.size)}) — ${formatPrice(i.subtotalCents)}</li>`,
      )
      .join("");

    const html = `
      <h2>Nueva venta en Pepy</h2>
      <p><strong>${escapeHtml(order.customerName)}</strong> · ${escapeHtml(order.customerPhone)}</p>
      <ul>${itemsHtml}</ul>
      <p><strong>Total: ${formatPrice(order.totalCents)}</strong></p>
      ${order.customerNote ? `<p>Nota: ${escapeHtml(order.customerNote)}</p>` : ""}
      <p>Referencia #${order.id.slice(0, 8)}</p>
    `;

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: this.fromEmail,
          to: this.toEmail,
          subject: `Nueva venta de ${order.customerName} — ${formatPrice(order.totalCents)}`,
          html,
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        return { channel: "email", status: "failed", providerResponse: `HTTP ${res.status}: ${body.slice(0, 300)}` };
      }

      const body = (await res.json()) as { id?: string };
      return { channel: "email", status: "sent", providerResponse: body.id ?? "ok" };
    } catch (err) {
      return {
        channel: "email",
        status: "failed",
        providerResponse: err instanceof Error ? err.message : "Error desconocido",
      };
    }
  }
}
