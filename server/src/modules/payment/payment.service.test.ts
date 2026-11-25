import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "../../../generated/prisma/client.js";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  queryRaw: vi.fn(),
  orderFindFirst: vi.fn(),
  paymentFindFirst: vi.fn(),
  paymentCount: vi.fn(),
  paymentCreate: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    $transaction: mocks.transaction,
  },
}));

import {
  PaymentServiceError,
  reservePaymentAttempt,
} from "./payment.service.js";

const tx = {
  $queryRaw: mocks.queryRaw,
  order: {
    findFirst: mocks.orderFindFirst,
  },
  payment: {
    findFirst: mocks.paymentFindFirst,
    count: mocks.paymentCount,
    create: mocks.paymentCreate,
  },
};

const customerId = "11111111-1111-4111-8111-111111111111";
const orderId = "22222222-2222-4222-8222-222222222222";

const onlineOrder = {
  id: orderId,
  total: new Prisma.Decimal("125.50"),
  status: "PLACED",
  paymentMethod: "ONLINE",
  paymentStatus: "PENDING",
};

describe("reservePaymentAttempt", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.transaction.mockImplementation(async (callback) => {
      return callback(tx);
    });

    mocks.orderFindFirst.mockResolvedValue(onlineOrder);
    mocks.paymentFindFirst.mockResolvedValue(null);
    mocks.paymentCount.mockResolvedValue(0);
    mocks.paymentCreate.mockResolvedValue({
      id: "33333333-3333-4333-8333-333333333333",
      orderId,
      attemptNumber: 1,
      amountPaise: 12550,
      currency: "INR",
      gateway: "RAZORPAY",
      status: "CREATING",
    });
  });

  it("should reserve a new payment attempt", async () => {
    const result = await reservePaymentAttempt({
      orderId,
      userId: customerId,
    });

    expect(mocks.queryRaw).toHaveBeenCalledOnce();

    expect(mocks.paymentCreate).toHaveBeenCalledWith({
      data: {
        orderId,
        attemptNumber: 1,
        amountPaise: 12550,
        receipt: expect.any(String),
        currency: "INR",
        gateway: "RAZORPAY",
        status: "CREATING",
      },
    });

    expect(result.isNewAttempt).toBe(true);
    expect(result.payment.amountPaise).toBe(12550);
  });

  it("should reuse an existing active attempt", async () => {
    const activeAttempt = {
      id: "44444444-4444-4444-8444-444444444444",
      orderId,
      attemptNumber: 1,
      status: "CREATED",
    };

    mocks.paymentFindFirst.mockResolvedValue(activeAttempt);

    const result = await reservePaymentAttempt({
      orderId,
      userId: customerId,
    });

    expect(result.payment).toBe(activeAttempt);
    expect(result.isNewAttempt).toBe(false);
    expect(mocks.paymentCreate).not.toHaveBeenCalled();
    expect(mocks.paymentCount).not.toHaveBeenCalled();
  });

  it("should reject when the order does not exist", async () => {
    mocks.orderFindFirst.mockResolvedValue(null);

    await expect(
      reservePaymentAttempt({ orderId, userId: customerId }),
    ).rejects.toMatchObject({
      message: "Order not found",
      statusCode: 404,
    });

    expect(mocks.paymentCreate).not.toHaveBeenCalled();
  });

  it("should reject COD orders", async () => {
    mocks.orderFindFirst.mockResolvedValue({
      ...onlineOrder,
      paymentMethod: "COD",
    });

    await expect(
      reservePaymentAttempt({ orderId, userId: customerId }),
    ).rejects.toMatchObject({
      message: "This order does not use online payment",
      statusCode: 400,
    });
  });

  it("should reject cancelled orders", async () => {
    mocks.orderFindFirst.mockResolvedValue({
      ...onlineOrder,
      status: "CANCELLED",
    });

    await expect(
      reservePaymentAttempt({ orderId, userId: customerId }),
    ).rejects.toBeInstanceOf(PaymentServiceError);
  });

  it("should reject orders that are already paid", async () => {
    mocks.orderFindFirst.mockResolvedValue({
      ...onlineOrder,
      paymentStatus: "PAID",
    });

    await expect(
      reservePaymentAttempt({ orderId, userId: customerId }),
    ).rejects.toMatchObject({
      message: "This order has already been paid",
      statusCode: 409,
    });
  });

  it("should reject when the maximum number of attempts is reached", async () => {
    mocks.paymentCount.mockResolvedValue(3);

    await expect(
      reservePaymentAttempt({ orderId, userId: customerId }),
    ).rejects.toMatchObject({
      message: "Maximum payment attempts reached for this order",
      statusCode: 409,
    });

    expect(mocks.paymentCreate).not.toHaveBeenCalled();
  });
});
