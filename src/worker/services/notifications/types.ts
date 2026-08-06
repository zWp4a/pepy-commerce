export type OrderItemForNotification = {
  productNameSnapshot: string;
  size: string;
  quantity: number;
  subtotalCents: number;
};

export type OrderForNotification = {
  id: string;
  customerName: string;
  customerPhone: string;
  customerNote: string | null;
  totalCents: number;
  items: OrderItemForNotification[];
};

export type NotificationResult = {
  channel: "email" | "whatsapp";
  status: "sent" | "failed";
  providerResponse: string;
};

export interface NotificationChannel {
  readonly name: "email" | "whatsapp";
  notifyNewOrder(order: OrderForNotification): Promise<NotificationResult>;
}
