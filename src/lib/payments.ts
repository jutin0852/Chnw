import { getSiteUrl } from "@/lib/site-url";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "./db";
import { transactionDb } from "./transaction-db";
import { orders } from "./schema";
import { matchesPaystackPayment, verifyPaystackPayment } from "./paystack";
import { bachsPaymentOutcome, getBachsCheckoutSession, matchesBachsPayment, type PaymentOutcome } from "./bachs";
import { sendEmail } from "./email";
import { orderConfirmationEmail } from "./order-emails";
import { sendNewOrderAlert } from "./push";
import { isReservationActive, releaseInventoryReservation } from "./inventory-reservations";
import { formatNairaDecimal, parseNairaToKobo } from "./money";

export type PaymentVerificationResult =
  | { state: "paid"; orderNumber: string }
  | { state: "pending"; message: string }
  | { state: "failed"; message: string }
  | { state: "review"; orderNumber: string };

/** One payment as a provider reports it, reduced to what finalising an order needs. */
type ProviderPayment = { outcome: PaymentOutcome; matches: (reference: string, expectedAmountKobo: bigint) => boolean };

export type PaymentProvider = "paystack" | "bachs";

/** Which provider new checkouts use. Set PAYMENT_PROVIDER, or it follows whichever key is configured. */
export function activePaymentProvider(): PaymentProvider {
  const configured = process.env.PAYMENT_PROVIDER?.trim().toLowerCase();
  if (configured === "bachs" || configured === "paystack") return configured;
  return process.env.BACHS_SECRET_KEY && !process.env.PAYSTACK_SECRET_KEY ? "bachs" : "paystack";
}

export async function verifyAndFinalizePaystackPayment(reference: string): Promise<PaymentVerificationResult> {
  return finalizeOrderPayment(reference, async () => {
    const payment = await verifyPaystackPayment(reference);
    return {
      outcome: payment.status === "success" ? "success" : ["failed", "abandoned", "reversed"].includes(payment.status) ? "failed" : "pending",
      matches: (expectedReference, expectedAmountKobo) => matchesPaystackPayment(payment, expectedReference, expectedAmountKobo),
    };
  });
}

/**
 * Bachs returns the customer with our order reference (we put it in success_url) plus a short
 * checkout code its API cannot look up, so the real checkout id saved on the order is used instead.
 */
export async function verifyBachsPaymentForReference(reference: string): Promise<PaymentVerificationResult> {
  const order = await db.query.orders.findFirst({ where: eq(orders.paymentIntentId, reference) });
  if (!order) return { state: "failed", message: "We could not find this payment." };
  if (order.paymentStatus === "paid") return { state: "paid", orderNumber: order.orderNumber };
  if (!order.paymentCheckoutId) return { state: "pending", message: "We are still checking your payment. Please refresh this page in a moment." };
  return verifyAndFinalizeBachsPayment(order.paymentCheckoutId);
}

/** Bachs identifies a payment by its checkout id; the order is found through the reference set on it. */
export async function verifyAndFinalizeBachsPayment(checkoutId: string): Promise<PaymentVerificationResult> {
  let session;
  try {
    session = await getBachsCheckoutSession(checkoutId);
  } catch (error) {
    return { state: "pending", message: error instanceof Error ? error.message : "We are still checking your payment." };
  }
  if (!session.reference) return { state: "failed", message: "We could not find this payment." };
  return finalizeOrderPayment(session.reference, async () => ({
    outcome: bachsPaymentOutcome(session),
    matches: (expectedReference, expectedAmountKobo) => matchesBachsPayment(session, expectedReference, expectedAmountKobo),
  }));
}

async function finalizeOrderPayment(reference: string, fetchPayment: () => Promise<ProviderPayment>): Promise<PaymentVerificationResult> {
  const order = await db.query.orders.findFirst({ where: eq(orders.paymentIntentId, reference) });
  if (!order) return { state: "failed", message: "We could not find this payment." };
  if (order.paymentStatus === "paid") return { state: "paid", orderNumber: order.orderNumber };

  let payment: ProviderPayment;
  try {
    payment = await fetchPayment();
  } catch (error) {
    return { state: "pending", message: error instanceof Error ? error.message : "We are still checking your payment." };
  }

  if (payment.outcome !== "success") {
    if (!isReservationActive(order.reservationStatus, order.reservationExpiresAt)) {
      await transactionDb.transaction(async (tx) => releaseInventoryReservation(tx, order.id, "expired"));
      return { state: "failed", message: "This checkout reservation has expired. Please return to your bag and start again." };
    }
    return { state: "pending", message: payment.outcome === "failed" ? "Your payment was not completed. Your reserved stock is still held for a short time so you can try again." : "Your payment is still being confirmed. Please wait a moment and refresh this page." };
  }

  let expectedAmountKobo: bigint | null = null;
  try {
    expectedAmountKobo = parseNairaToKobo(order.totalAmount);
  } catch {
    expectedAmountKobo = null;
  }
  if (expectedAmountKobo === null || !payment.matches(reference, expectedAmountKobo)) {
    await transactionDb.transaction(async (tx) => {
      await tx.execute(sql`select "id" from "orders" where "payment_intent_id" = ${reference} for update`);
      await releaseInventoryReservation(tx, order.id, "expired");
      await tx.update(orders).set({ paymentStatus: "refund_required", updatedAt: new Date() }).where(and(eq(orders.id, order.id), ne(orders.paymentStatus, "paid")));
    });
    return { state: "review", orderNumber: order.orderNumber };
  }

  try {
    const result = await transactionDb.transaction(async (tx) => {
      await tx.execute(sql`select "id" from "orders" where "payment_intent_id" = ${reference} for update`);
      const lockedOrder = await tx.query.orders.findFirst({
        where: eq(orders.paymentIntentId, reference),
        with: { items: true },
      });
      if (!lockedOrder) throw new Error("Order not found.");
      if (lockedOrder.paymentStatus === "paid") return { state: "paid", orderNumber: lockedOrder.orderNumber } as const;
      if (lockedOrder.paymentStatus === "refund_required") return { state: "review", orderNumber: lockedOrder.orderNumber } as const;
      // Made-to-order pieces hold no stock, so a payment that lands after the hold ran out (a slow
      // bank transfer) is still a good sale. Only orders that held limited stock need a review.
      const heldStock = lockedOrder.items.some((item) => item.stockReserved);
      if (heldStock && !isReservationActive(lockedOrder.reservationStatus, lockedOrder.reservationExpiresAt)) {
        if (lockedOrder.reservationStatus === "active") await releaseInventoryReservation(tx, lockedOrder.id, "expired");
        await tx.update(orders).set({ paymentStatus: "refund_required", updatedAt: new Date() }).where(and(eq(orders.id, lockedOrder.id), ne(orders.paymentStatus, "paid")));
        return { state: "review", orderNumber: lockedOrder.orderNumber } as const;
      }
      await tx.update(orders).set({ paymentStatus: "paid", reservationStatus: "converted", updatedAt: new Date() }).where(and(eq(orders.id, lockedOrder.id), ne(orders.paymentStatus, "paid")));
      return {
        state: "paid",
        orderNumber: lockedOrder.orderNumber,
        confirmation: {
          orderId: lockedOrder.id,
          customerEmail: lockedOrder.customerEmail,
          customerName: lockedOrder.customerName,
          totalAmount: lockedOrder.totalAmount,
          items: lockedOrder.items.map((item) => ({
            name: item.productName,
            quantity: item.quantity,
            size: item.size,
            colour: item.customizations?.color || null,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
          })),
        },
      } as const;
    });
    if ("confirmation" in result && result.confirmation) {
      const confirmation = result.confirmation;
      try {
        await sendEmail(orderConfirmationEmail({ to: confirmation.customerEmail, customerName: confirmation.customerName, orderNumber: result.orderNumber, totalAmount: confirmation.totalAmount, items: confirmation.items, siteUrl: getSiteUrl() }));
      } catch (error) {
        console.error("Order confirmation email failed", error);
      }
      // Team alert: sent once, only on the first transition to paid.
      await sendNewOrderAlert({
        orderId: confirmation.orderId,
        orderNumber: result.orderNumber,
        customerName: confirmation.customerName,
        totalLabel: formatNairaDecimal(confirmation.totalAmount),
        items: confirmation.items.map((item) => ({ name: item.name, size: item.size, colour: item.colour, quantity: item.quantity })),
      });
    }
    return { state: result.state, orderNumber: result.orderNumber } as PaymentVerificationResult;
  } catch {
    await transactionDb.transaction(async (tx) => {
      await releaseInventoryReservation(tx, order.id, "expired");
      await tx.update(orders).set({ paymentStatus: "refund_required", updatedAt: new Date() }).where(and(eq(orders.id, order.id), ne(orders.paymentStatus, "paid")));
    });
    return { state: "review", orderNumber: order.orderNumber };
  }
}
