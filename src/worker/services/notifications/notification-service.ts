import { createDb } from "../../db/client";
import { notificationLog } from "../../db/schema";
import type { NotificationChannel, OrderForNotification } from "./types";

export class NotificationService {
  constructor(
    private readonly db: ReturnType<typeof createDb>,
    private readonly channels: NotificationChannel[],
  ) {}

  async notifyNewOrder(order: OrderForNotification): Promise<void> {
    await Promise.all(
      this.channels.map(async (channel) => {
        const result = await channel.notifyNewOrder(order);
        await this.db.insert(notificationLog).values({
          id: crypto.randomUUID(),
          orderId: order.id,
          channel: result.channel,
          status: result.status,
          providerResponse: result.providerResponse,
        });
      }),
    );
  }
}
