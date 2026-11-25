import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  addressFindFirst: vi.fn(),
  cartFindUnique: vi.fn(),
  orderCreate: vi.fn(),
  queryRaw: vi.fn(),
  inventoryMovementCreate: vi.fn(),
  cartItemDeleteMany: vi.fn(),
  transaction: vi.fn(),
  orderFindMany: vi.fn(),
  orderCount: vi.fn(),
  orderFindFirst: vi.fn(),
  orderUpdate: vi.fn(),
  inventoryUpdateMany: vi.fn(),
  orderFindUnique: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    $transaction: mocks.transaction,

    order: {
      findMany: mocks.orderFindMany,
      count: mocks.orderCount,
      findFirst: mocks.orderFindFirst,
    },
  },
}));

import {
  cancelCustomerOrder,
  createOrder,
  getAdminOrders,
  getCustomerOrderDetails,
  getCustomerOrders,
  OrderServiceError,
  updateOrderStatus,
} from "./order.service.js";
import { Prisma } from "../../../generated/prisma/client.js";

describe("Order service", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";
  const addressId = "650e8400-e29b-41d4-a716-446655440000";
  const productId = "850e8400-e29b-41d4-a716-446655440000";
  const inventoryId = "950e8400-e29b-41d4-a716-446655440000";
  const cartId = "a50e8400-e29b-41d4-a716-446655440000";
  const cartItemId = "b50e8400-e29b-41d4-a716-446655440000";
  const orderId = "c50e8400-e29b-41d4-a716-446655440000";

  const address = {
    id: addressId,
    userId,
    label: "Home",
    recipientName: "Test Customer",
    phone: "9876543210",
    addressLine1: "Street 1",
    addressLine2: null,
    city: "Kochi",
    state: "Kerala",
    postalCode: "682001",
    country: "India",
  };

  const createCartItem = (overrides = {}) => ({
    id: cartItemId,
    quantity: 2,
    product: {
      id: productId,
      name: "Organic Apples",
      sku: "APPLE-001",
      price: new Prisma.Decimal("100.00"),
      unitValue: new Prisma.Decimal("1.000"),
      unit: "KG",
      status: "ACTIVE",
      inventory: {
        id: inventoryId,
        quantity: 20,
        reservedQuantity: 5,
      },
    },
    ...overrides,
  });

  const createdOrder = {
    id: orderId,
    orderNumber: "PC-TEST-ORDER",
    userId,
    status: "PLACED",
    paymentMethod: "COD",
    paymentStatus: "PENDING",
    subtotal: new Prisma.Decimal("200.00"),
    discountAmount: new Prisma.Decimal("0.00"),
    deliveryFee: new Prisma.Decimal("0.00"),
    taxAmount: new Prisma.Decimal("0.00"),
    total: new Prisma.Decimal("200.00"),
    currency: "INR",
  };

  const transactionClient = {
    address: {
      findFirst: mocks.addressFindFirst,
    },
    cart: {
      findUnique: mocks.cartFindUnique,
    },
    order: {
      create: mocks.orderCreate,
      findMany: mocks.orderFindMany,
      count: mocks.orderCount,
      findFirst: mocks.orderFindFirst,
      findUnique: mocks.orderFindUnique,
      update: mocks.orderUpdate,
    },

    inventory: {
      updateMany: mocks.inventoryUpdateMany,
    },
    $queryRaw: mocks.queryRaw,
    inventoryMovement: {
      create: mocks.inventoryMovementCreate,
    },
    cartItem: {
      deleteMany: mocks.cartItemDeleteMany,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mocks.transaction.mockImplementation(async (arg) => {
      if (typeof arg === "function") {
        return arg(transactionClient);
      }

      return Promise.all(arg);
    });

    mocks.addressFindFirst.mockResolvedValue(address);

    mocks.cartFindUnique.mockResolvedValue({
      id: cartId,
      items: [createCartItem()],
    });

    mocks.orderCreate.mockResolvedValue(createdOrder);

    mocks.queryRaw.mockResolvedValue([{ id: inventoryId }]);

    mocks.inventoryMovementCreate.mockResolvedValue({
      id: "d50e8400-e29b-41d4-a716-446655440000",
    });

    mocks.cartItemDeleteMany.mockResolvedValue({ count: 1 });

    mocks.orderFindFirst.mockReset();
  });

  describe("createOrder", () => {
    it("should create a COD order successfully", async () => {
      const result = await createOrder(userId, {
        addressId,
        paymentMethod: "COD",
      });

      expect(result).toEqual(createdOrder);

      expect(mocks.addressFindFirst).toHaveBeenCalledWith({
        where: {
          id: addressId,
          userId,
        },
      });

      expect(mocks.cartFindUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId },
        }),
      );

      expect(mocks.orderCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId,
            status: "PLACED",
            paymentMethod: "COD",
            paymentStatus: "PENDING",
            subtotal: expect.any(Prisma.Decimal),
            total: expect.any(Prisma.Decimal),
            currency: "INR",
            addressId,
          }),
        }),
      );

      expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
      expect(mocks.inventoryMovementCreate).toHaveBeenCalledTimes(1);
      expect(mocks.cartItemDeleteMany).toHaveBeenCalledTimes(1);
    });

    it("should create an ONLINE order with pending payment status", async () => {
      await createOrder(userId, {
        addressId,
        paymentMethod: "ONLINE",
      });

      expect(mocks.orderCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            paymentMethod: "ONLINE",
            paymentStatus: "PENDING",
          }),
        }),
      );
    });

    it("should calculate the order subtotal from database prices", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: cartId,
        items: [
          createCartItem(),
          createCartItem({
            id: "b50e8400-e29b-41d4-a716-446655440001",
            quantity: 3,
            product: {
              id: "850e8400-e29b-41d4-a716-446655440001",
              name: "Fresh Milk",
              sku: "MILK-001",
              price: new Prisma.Decimal("50.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "L",
              status: "ACTIVE",
              inventory: {
                id: "950e8400-e29b-41d4-a716-446655440001",
                quantity: 30,
                reservedQuantity: 10,
              },
            },
          }),
        ],
      });

      mocks.orderCreate.mockImplementation(async ({ data }) => ({
        ...createdOrder,
        ...data,
      }));

      await createOrder(userId, {
        addressId,
        paymentMethod: "COD",
      });

      const orderData = mocks.orderCreate.mock.calls[0][0].data;

      expect(orderData.subtotal.toFixed(2)).toBe("350.00");
      expect(orderData.total.toFixed(2)).toBe("350.00");

      expect(orderData.items.create).toHaveLength(2);
    });

    it("should save product snapshots in order items", async () => {
      mocks.orderCreate.mockImplementation(async ({ data }) => ({
        ...createdOrder,
        ...data,
      }));

      await createOrder(userId, {
        addressId,
        paymentMethod: "COD",
      });

      const orderData = mocks.orderCreate.mock.calls[0][0].data;
      const orderItem = orderData.items.create[0];

      expect(orderItem).toMatchObject({
        productId,
        productName: "Organic Apples",
        productSku: "APPLE-001",
        quantity: 2,
        unit: "KG",
      });

      expect(orderItem.unitPrice.toFixed(2)).toBe("100.00");
      expect(orderItem.lineTotal.toFixed(2)).toBe("200.00");
    });

    it("should create initial order status history", async () => {
      mocks.orderCreate.mockImplementation(async ({ data }) => ({
        ...createdOrder,
        ...data,
      }));

      await createOrder(userId, {
        addressId,
        paymentMethod: "COD",
      });

      const orderData = mocks.orderCreate.mock.calls[0][0].data;

      expect(orderData.statusHistory.create).toEqual({
        fromStatus: null,
        toStatus: "PLACED",
        reason: "Order placed",
        changedByUserId: userId,
      });
    });

    it("should copy the delivery address into the order snapshot", async () => {
      mocks.orderCreate.mockImplementation(async ({ data }) => ({
        ...createdOrder,
        ...data,
      }));

      await createOrder(userId, {
        addressId,
        paymentMethod: "COD",
      });

      const orderData = mocks.orderCreate.mock.calls[0][0].data;

      expect(orderData).toMatchObject({
        recipientName: address.recipientName,
        phone: address.phone,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country,
      });
    });

    it("should reject when the delivery address does not exist", async () => {
      mocks.addressFindFirst.mockResolvedValue(null);

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        message: "Delivery address not found",
        statusCode: 404,
      });

      expect(mocks.cartFindUnique).not.toHaveBeenCalled();
      expect(mocks.orderCreate).not.toHaveBeenCalled();
    });

    it("should reject when the customer does not have a cart", async () => {
      mocks.cartFindUnique.mockResolvedValue(null);

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        message: "Your cart is empty",
        statusCode: 400,
      });

      expect(mocks.orderCreate).not.toHaveBeenCalled();
    });

    it("should reject when the cart is empty", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: cartId,
        items: [],
      });

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        message: "Your cart is empty",
        statusCode: 400,
      });
    });

    it("should reject when a product is inactive", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: cartId,
        items: [
          createCartItem({
            product: {
              id: productId,
              name: "Organic Apples",
              sku: "APPLE-001",
              price: new Prisma.Decimal("100.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "KG",
              status: "ARCHIVED",
              inventory: {
                id: inventoryId,
                quantity: 20,
                reservedQuantity: 5,
              },
            },
          }),
        ],
      });

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        message: "Organic Apples is no longer available",
        statusCode: 409,
      });

      expect(mocks.orderCreate).not.toHaveBeenCalled();
    });

    it("should reject an invalid cart quantity", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: cartId,
        items: [
          createCartItem({
            quantity: 0,
          }),
        ],
      });

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        message: "Invalid quantity for Organic Apples",
        statusCode: 400,
      });

      expect(mocks.orderCreate).not.toHaveBeenCalled();
    });

    it("should reject when the initial stock check fails", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: cartId,
        items: [
          createCartItem({
            quantity: 10,
            product: {
              id: productId,
              name: "Organic Apples",
              sku: "APPLE-001",
              price: new Prisma.Decimal("100.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "KG",
              status: "ACTIVE",
              inventory: {
                id: inventoryId,
                quantity: 12,
                reservedQuantity: 5,
              },
            },
          }),
        ],
      });

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        message: "Organic Apples has only 7 units available",
        statusCode: 409,
      });

      expect(mocks.orderCreate).not.toHaveBeenCalled();
    });

    it("should reject when inventory is missing", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: cartId,
        items: [
          createCartItem({
            product: {
              id: productId,
              name: "Organic Apples",
              sku: "APPLE-001",
              price: new Prisma.Decimal("100.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "KG",
              status: "ACTIVE",
              inventory: null,
            },
          }),
        ],
      });

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        message: "Organic Apples has only 0 units available",
        statusCode: 409,
      });
    });

    it("should reject when the atomic stock reservation fails", async () => {
      mocks.queryRaw.mockResolvedValue([]);

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        message: "Stock changed for Organic Apples. Please review your cart",
        statusCode: 409,
      });

      expect(mocks.orderCreate).toHaveBeenCalled();
      expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
      expect(mocks.cartItemDeleteMany).not.toHaveBeenCalled();
    });

    it("should create an inventory movement for each reserved item", async () => {
      mocks.cartFindUnique.mockResolvedValue({
        id: cartId,
        items: [
          createCartItem(),
          createCartItem({
            id: "b50e8400-e29b-41d4-a716-446655440001",
            product: {
              id: "850e8400-e29b-41d4-a716-446655440001",
              name: "Fresh Milk",
              sku: "MILK-001",
              price: new Prisma.Decimal("50.00"),
              unitValue: new Prisma.Decimal("1.000"),
              unit: "L",
              status: "ACTIVE",
              inventory: {
                id: "950e8400-e29b-41d4-a716-446655440001",
                quantity: 30,
                reservedQuantity: 10,
              },
            },
          }),
        ],
      });

      await createOrder(userId, {
        addressId,
        paymentMethod: "COD",
      });

      expect(mocks.queryRaw).toHaveBeenCalledTimes(2);
      expect(mocks.inventoryMovementCreate).toHaveBeenCalledTimes(2);
    });

    it("should record the correct inventory reservation movement", async () => {
      await createOrder(userId, {
        addressId,
        paymentMethod: "COD",
      });

      expect(mocks.inventoryMovementCreate).toHaveBeenCalledWith({
        data: {
          inventoryId,
          type: "RESERVATION",
          quantityChange: 0,
          reservedChange: 2,
          note: expect.stringContaining("PC-"),
          orderId,
        },
      });
    });

    it("should clear only the purchased cart items", async () => {
      await createOrder(userId, {
        addressId,
        paymentMethod: "COD",
      });

      expect(mocks.cartItemDeleteMany).toHaveBeenCalledWith({
        where: {
          cartId,
          id: {
            in: [cartItemId],
          },
        },
      });
    });

    it("should translate Prisma transaction conflicts into a 409 error", async () => {
      const prismaError = Object.assign(new Error("Transaction conflict"), {
        code: "P2034",
      });

      mocks.transaction.mockRejectedValue(prismaError);

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        message: "Order information changed. Please try again",
        statusCode: 409,
      });
    });

    it("should rethrow unexpected database errors", async () => {
      const databaseError = new Error("Database connection failed");

      mocks.transaction.mockRejectedValue(databaseError);

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toThrow("Database connection failed");
    });

    it("should use a Serializable transaction", async () => {
      await createOrder(userId, {
        addressId,
        paymentMethod: "COD",
      });

      expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: "Serializable",
      });
    });

    it("should propagate OrderServiceError without changing it", async () => {
      const serviceError = new OrderServiceError("Custom order error", 422);

      mocks.transaction.mockRejectedValue(serviceError);

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toBe(serviceError);
    });

    it("should translate Neon serialization conflicts into a 409 error", async () => {
      const serializationError = Object.assign(
        new Error(
          "Raw query failed. Code: 40001. Message: could not serialize access",
        ),
        {
          code: "P2010",
          meta: {
            driverAdapterError: new Error("TransactionWriteConflict"),
          },
        },
      );

      mocks.transaction.mockRejectedValueOnce(serializationError);

      await expect(
        createOrder(userId, {
          addressId,
          paymentMethod: "COD",
        }),
      ).rejects.toMatchObject({
        name: "OrderServiceError",
        message: "Order information changed. Please try again",
        statusCode: 409,
      });
    });
  });

  describe("getCustomerOrders", () => {
    const userId = "customer-uuid";

    const mockOrders = [
      {
        id: "order-1",
        orderNumber: "PC-ORDER-001",
        status: "PLACED",
        paymentMethod: "COD",
        paymentStatus: "PENDING",
        subtotal: new Prisma.Decimal("251.00"),
        discountAmount: new Prisma.Decimal("0.00"),
        deliveryFee: new Prisma.Decimal("0.00"),
        taxAmount: new Prisma.Decimal("0.00"),
        total: new Prisma.Decimal("251.00"),
        currency: "INR",
        placedAt: new Date(),
        deliveredAt: null,
        cancelledAt: null,
        items: [
          {
            id: "item-1",
            productName: "Organic Rice",
            productSku: "RICE-001",
            quantity: 2,
            unitPrice: new Prisma.Decimal("125.50"),
            lineTotal: new Prisma.Decimal("251.00"),
          },
        ],
      },
    ];

    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("should retrieve the customer's orders", async () => {
      mocks.orderFindMany.mockResolvedValue(mockOrders);
      mocks.orderCount.mockResolvedValue(1);

      const result = await getCustomerOrders(userId, {
        page: 1,
        limit: 10,
      });

      expect(result.orders).toEqual(mockOrders);

      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        totalOrders: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it("should filter orders by status", async () => {
      mocks.orderFindMany.mockResolvedValue(mockOrders);
      mocks.orderCount.mockResolvedValue(1);

      await getCustomerOrders(userId, {
        page: 1,
        limit: 10,
        status: "PLACED",
      });

      expect(mocks.orderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId,
            status: "PLACED",
          },
        }),
      );

      expect(mocks.orderCount).toHaveBeenCalledWith({
        where: {
          userId,
          status: "PLACED",
        },
      });
    });

    it("should only retrieve orders belonging to the requested customer", async () => {
      mocks.orderFindMany.mockResolvedValue(mockOrders);
      mocks.orderCount.mockResolvedValue(1);

      await getCustomerOrders(userId, {
        page: 1,
        limit: 10,
      });

      expect(mocks.orderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId },
        }),
      );
    });

    it("should apply the correct skip and take values", async () => {
      mocks.orderFindMany.mockResolvedValue(mockOrders);
      mocks.orderCount.mockResolvedValue(25);

      await getCustomerOrders(userId, {
        page: 3,
        limit: 10,
      });

      expect(mocks.orderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        }),
      );
    });

    it("should calculate pagination metadata correctly", async () => {
      mocks.orderFindMany.mockResolvedValue(mockOrders);
      mocks.orderCount.mockResolvedValue(25);

      const result = await getCustomerOrders(userId, {
        page: 2,
        limit: 10,
      });

      expect(result.pagination).toEqual({
        page: 2,
        limit: 10,
        totalOrders: 25,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it("should return empty results when the customer has no orders", async () => {
      mocks.orderFindMany.mockResolvedValue([]);
      mocks.orderCount.mockResolvedValue(0);

      const result = await getCustomerOrders(userId, {
        page: 1,
        limit: 10,
      });

      expect(result.orders).toEqual([]);

      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        totalOrders: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it("should sort orders by newest first", async () => {
      mocks.orderFindMany.mockResolvedValue(mockOrders);
      mocks.orderCount.mockResolvedValue(1);

      await getCustomerOrders(userId, {
        page: 1,
        limit: 10,
      });

      expect(mocks.orderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: {
            createdAt: "desc",
          },
        }),
      );
    });
    it("should propagate database errors", async () => {
      const error = new Error("Database connection failed");

      mocks.orderFindMany.mockRejectedValue(error);

      await expect(
        getCustomerOrders(userId, {
          page: 1,
          limit: 10,
        }),
      ).rejects.toThrow(error);
    });
  });

  describe("getCustomerOrderDetails", () => {
    const userId = "customer-uuid";
    const orderId = "order-uuid";

    const mockOrder = {
      id: orderId,
      orderNumber: "PC-001",
      status: "PLACED",
      paymentMethod: "COD",
      paymentStatus: "PENDING",
      subtotal: new Prisma.Decimal("500.00"),
      discountAmount: new Prisma.Decimal("0.00"),
      deliveryFee: new Prisma.Decimal("0.00"),
      taxAmount: new Prisma.Decimal("0.00"),
      total: new Prisma.Decimal("500.00"),
      currency: "INR",

      items: [
        {
          id: "item-1",
          productId: "product-1",
          productName: "Fresh Apples",
          productSku: "APL-001",
          unitValue: new Prisma.Decimal("1.000"),
          unit: "KILOGRAM",
          quantity: 2,
          unitPrice: new Prisma.Decimal("250.00"),
          lineTotal: new Prisma.Decimal("500.00"),
          product: {
            images: [
              {
                url: "https://example.com/apple.jpg",
                altText: "Fresh apples",
              },
            ],
          },
        },
      ],

      statusHistory: [
        {
          id: "history-1",
          fromStatus: null,
          toStatus: "PLACED",
          reason: null,
          createdAt: new Date("2026-11-20T10:00:00Z"),
          changedByUserId: null,
        },
      ],
    };

    it("should return order details for the customer", async () => {
      mocks.orderFindFirst.mockResolvedValue(mockOrder);

      const result = await getCustomerOrderDetails(userId, orderId);

      expect(mocks.orderFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: orderId, userId },
        }),
      );

      expect(result).toEqual(mockOrder);
    });

    it("should request only one product image ordered by position", async () => {
      mocks.orderFindFirst.mockResolvedValue(mockOrder);

      await getCustomerOrderDetails(userId, orderId);

      expect(mocks.orderFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({
            items: {
              select: expect.objectContaining({
                product: {
                  select: {
                    images: {
                      take: 1,
                      orderBy: { position: "asc" },
                      select: {
                        url: true,
                        altText: true,
                      },
                    },
                  },
                },
              }),
            },
          }),
        }),
      );
    });

    it("should return 404 when the order does not exist", async () => {
      mocks.orderFindFirst.mockResolvedValue(null);

      await expect(
        getCustomerOrderDetails(userId, orderId),
      ).rejects.toMatchObject({
        message: "Order not found",
        statusCode: 404,
      });
    });

    it("should return 404 when the order belongs to another customer", async () => {
      mocks.orderFindFirst.mockResolvedValue(null);

      await expect(
        getCustomerOrderDetails("another-customer", orderId),
      ).rejects.toMatchObject({
        message: "Order not found",
        statusCode: 404,
      });

      expect(mocks.orderFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: orderId,
            userId: "another-customer",
          },
        }),
      );
    });

    it("should propagate unexpected database errors", async () => {
      const error = new Error("Database connection failed");

      mocks.orderFindFirst.mockRejectedValue(error);

      await expect(getCustomerOrderDetails(userId, orderId)).rejects.toThrow(
        error,
      );
    });
  });

  describe("getAdminOrders", () => {
    const mockOrders = [
      {
        id: "order-1",
        orderNumber: "PC-001",
        status: "PLACED",
        paymentMethod: "COD",
        paymentStatus: "PENDING",
        total: new Prisma.Decimal("500.00"),
        user: {
          id: "customer-1",
          name: "Customer One",
          email: "customer1@example.com",
        },
        _count: {
          items: 2,
        },
      },
      {
        id: "order-2",
        orderNumber: "PC-002",
        status: "DELIVERED",
        paymentMethod: "ONLINE",
        paymentStatus: "PAID",
        total: new Prisma.Decimal("750.00"),
        user: {
          id: "customer-2",
          name: "Customer Two",
          email: "customer2@example.com",
        },
        _count: {
          items: 3,
        },
      },
    ];

    const query = {
      page: 1,
      limit: 10,
    };

    it("should return orders from all customers", async () => {
      mocks.orderFindMany.mockResolvedValue(mockOrders);
      mocks.orderCount.mockResolvedValue(2);

      const result = await getAdminOrders(query);

      expect(mocks.orderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
          orderBy: { createdAt: "desc" },
        }),
      );

      expect(result.orders).toEqual(mockOrders);
      expect(result.pagination.totalOrders).toBe(2);
    });

    it("should filter orders by status", async () => {
      mocks.orderFindMany.mockResolvedValue([mockOrders[0]]);
      mocks.orderCount.mockResolvedValue(1);

      await getAdminOrders({
        ...query,
        status: "PLACED",
      });

      expect(mocks.orderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: "PLACED" },
        }),
      );

      expect(mocks.orderCount).toHaveBeenCalledWith({
        where: { status: "PLACED" },
      });
    });

    it("should apply pagination", async () => {
      mocks.orderFindMany.mockResolvedValue([]);
      mocks.orderCount.mockResolvedValue(25);

      const result = await getAdminOrders({
        page: 2,
        limit: 10,
      });

      expect(mocks.orderFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        }),
      );

      expect(result.pagination).toEqual({
        page: 2,
        limit: 10,
        totalOrders: 25,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it("should return empty results when no orders exist", async () => {
      mocks.orderFindMany.mockResolvedValue([]);
      mocks.orderCount.mockResolvedValue(0);

      const result = await getAdminOrders(query);

      expect(result.orders).toEqual([]);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        totalOrders: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it("should propagate database errors", async () => {
      const error = new Error("Database connection failed");

      mocks.orderFindMany.mockRejectedValue(error);

      await expect(getAdminOrders(query)).rejects.toThrow(error);
    });
  });

  describe("cancelCustomerOrder", () => {
    const cancellationReason = "Ordered by mistake";

    const mockOrder = {
      id: orderId,
      status: "PLACED",
      items: [
        {
          productId,
          quantity: 2,
          product: {
            inventory: {
              id: inventoryId,
            },
          },
        },
      ],
    };

    const cancelledOrder = {
      id: orderId,
      orderNumber: "PC-TEST-ORDER",
      status: "CANCELLED",
      cancellationReason,
      cancelledAt: new Date(),
    };

    beforeEach(() => {
      vi.clearAllMocks();

      mocks.orderFindFirst.mockResolvedValue(mockOrder);

      mocks.inventoryUpdateMany.mockResolvedValue({
        count: 1,
      });

      mocks.inventoryMovementCreate.mockResolvedValue({
        id: "d50e8400-e29b-41d4-a716-446655440000",
      });

      mocks.orderUpdate.mockResolvedValue(cancelledOrder);
    });

    it("should cancel a PLACED order successfully", async () => {
      const result = await cancelCustomerOrder(
        userId,
        orderId,
        cancellationReason,
      );

      expect(result).toEqual(cancelledOrder);

      expect(mocks.orderFindFirst).toHaveBeenCalledWith({
        where: {
          id: orderId,
          userId,
        },
        select: expect.objectContaining({
          id: true,
          status: true,
          items: expect.any(Object),
        }),
      });

      expect(mocks.inventoryUpdateMany).toHaveBeenCalledWith({
        where: {
          id: inventoryId,
          reservedQuantity: {
            gte: 2,
          },
        },
        data: {
          reservedQuantity: {
            decrement: 2,
          },
        },
      });

      expect(mocks.inventoryMovementCreate).toHaveBeenCalledWith({
        data: {
          inventoryId,
          type: "RELEASE",
          quantityChange: 0,
          reservedChange: -2,
          note: expect.stringContaining(orderId),
          orderId,
        },
      });

      expect(mocks.orderUpdate).toHaveBeenCalledWith({
        where: {
          id: orderId,
        },
        data: expect.objectContaining({
          status: "CANCELLED",
          cancellationReason,
          cancelledAt: expect.any(Date),
          statusHistory: {
            create: {
              fromStatus: "PLACED",
              toStatus: "CANCELLED",
              reason: cancellationReason,
              changedByUserId: userId,
            },
          },
        }),
        select: {
          id: true,
          orderNumber: true,
          status: true,
          cancellationReason: true,
          cancelledAt: true,
        },
      });
    });

    it("should use a Serializable transaction", async () => {
      await cancelCustomerOrder(userId, orderId, cancellationReason);

      expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: "Serializable",
      });
    });

    it("should throw 404 when the order does not exist or does not belong to the customer", async () => {
      mocks.orderFindFirst.mockResolvedValue(null);

      await expect(
        cancelCustomerOrder(userId, orderId, "Ordered by mistake"),
      ).rejects.toThrow("Order not found");

      expect(mocks.inventoryUpdateMany).not.toHaveBeenCalled();
      expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should allow cancellation when the order status is CONFIRMED", async () => {
      mocks.orderFindFirst.mockResolvedValue({
        ...mockOrder,
        status: "CONFIRMED",
      });

      await cancelCustomerOrder(userId, orderId, "Changed my mind");

      expect(mocks.orderUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: "CANCELLED",
            statusHistory: {
              create: expect.objectContaining({
                fromStatus: "CONFIRMED",
                toStatus: "CANCELLED",
              }),
            },
          }),
        }),
      );
    });

    it.each([
      "PACKED",
      "ASSIGNED",
      "DELIVERED",
      "CANCELLED",
      "FAILED",
    ] as const)(
      "should reject cancellation when order status is %s",
      async (status) => {
        mocks.orderFindFirst.mockResolvedValue({
          ...mockOrder,
          status,
        });

        await expect(
          cancelCustomerOrder(userId, orderId, "Changed my mind"),
        ).rejects.toThrow("This order can no longer be cancelled");

        expect(mocks.inventoryUpdateMany).not.toHaveBeenCalled();
        expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
        expect(mocks.orderUpdate).not.toHaveBeenCalled();
      },
    );

    it("should reject cancellation when an order item has no inventory record", async () => {
      mocks.orderFindFirst.mockResolvedValue({
        ...mockOrder,
        items: [
          {
            ...mockOrder.items[0],
            product: {
              inventory: null,
            },
          },
        ],
      });

      await expect(
        cancelCustomerOrder(userId, orderId, "Changed my mind"),
      ).rejects.toThrow("Inventory record not found for an order item");

      expect(mocks.inventoryUpdateMany).not.toHaveBeenCalled();
      expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should reject cancellation when reserved inventory is insufficient", async () => {
      mocks.inventoryUpdateMany.mockResolvedValue({ count: 0 });

      await expect(
        cancelCustomerOrder(userId, orderId, "Changed my mind"),
      ).rejects.toThrow("Unable to release reserved inventory");

      expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should not update the order when creating an inventory movement fails", async () => {
      mocks.inventoryMovementCreate.mockRejectedValue(
        new Error("Database error"),
      );

      await expect(
        cancelCustomerOrder(userId, orderId, "Changed my mind"),
      ).rejects.toThrow("Database error");

      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should propagate unexpected database errors", async () => {
      mocks.orderFindFirst.mockRejectedValue(
        new Error("Unexpected database error"),
      );

      await expect(
        cancelCustomerOrder(userId, orderId, "Changed my mind"),
      ).rejects.toThrow("Unexpected database error");

      expect(mocks.inventoryUpdateMany).not.toHaveBeenCalled();
      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });
  });

  describe("updateOrderStatus", () => {
    const adminId = "admin-123";
    const orderId = "order-123";

    beforeEach(() => {
      mocks.orderFindUnique.mockResolvedValue({
        id: orderId,
        status: "PLACED",
        items: [
          {
            id: "item-123",
            quantity: 2,
            product: {
              inventory: {
                id: "inventory-123",
              },
            },
          },
        ],
      });

      mocks.orderUpdate.mockResolvedValue({
        id: orderId,
        orderNumber: "PC-123",
        status: "CONFIRMED",
        confirmedAt: new Date(),
        packedAt: null,
        assignedAt: null,
        deliveredAt: null,
        failedAt: null,
        failureReason: null,
      });

      mocks.inventoryUpdateMany.mockResolvedValue({ count: 1 });
      mocks.inventoryMovementCreate.mockResolvedValue({});
    });

    it("should confirm a PLACED order successfully", async () => {
      const result = await updateOrderStatus(adminId, orderId, "CONFIRMED");

      expect(result.status).toBe("CONFIRMED");

      expect(mocks.orderFindUnique).toHaveBeenCalledWith({
        where: { id: orderId },
        select: {
          id: true,
          status: true,
          items: {
            select: {
              id: true,
              quantity: true,
              product: {
                select: {
                  inventory: {
                    select: {
                      id: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      expect(mocks.orderUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: orderId },
          data: expect.objectContaining({
            status: "CONFIRMED",
            confirmedAt: expect.any(Date),
            statusHistory: {
              create: {
                fromStatus: "PLACED",
                toStatus: "CONFIRMED",
                reason: null,
                changedByUserId: adminId,
              },
            },
          }),
        }),
      );
    });

    it("should update the PACKED timestamp", async () => {
      mocks.orderFindUnique.mockResolvedValue({
        id: orderId,
        status: "CONFIRMED",
      });

      await updateOrderStatus(adminId, orderId, "PACKED");

      const updateData = mocks.orderUpdate.mock.calls[0][0].data;

      expect(updateData.status).toBe("PACKED");
      expect(updateData.packedAt).toBeInstanceOf(Date);
    });

    it("should update the ASSIGNED timestamp", async () => {
      mocks.orderFindUnique.mockResolvedValue({
        id: orderId,
        status: "PACKED",
      });

      await updateOrderStatus(adminId, orderId, "ASSIGNED");

      const updateData = mocks.orderUpdate.mock.calls[0][0].data;

      expect(updateData.status).toBe("ASSIGNED");
      expect(updateData.assignedAt).toBeInstanceOf(Date);
    });

    it("should update the DELIVERED timestamp", async () => {
      mocks.orderFindUnique.mockResolvedValue({
        id: orderId,
        status: "ASSIGNED",
      });

      await updateOrderStatus(adminId, orderId, "DELIVERED");

      const updateData = mocks.orderUpdate.mock.calls[0][0].data;

      expect(updateData.status).toBe("DELIVERED");
      expect(updateData.deliveredAt).toBeInstanceOf(Date);
    });

    it("should mark an order as FAILED and release reserved inventory", async () => {
      const reason = "Unable to fulfil the order";

      mocks.orderFindUnique.mockResolvedValue({
        id: orderId,
        status: "PLACED",
        items: [
          {
            id: "item-123",
            quantity: 2,
            product: {
              inventory: {
                id: "inventory-123",
              },
            },
          },
        ],
      });

      mocks.orderUpdate.mockResolvedValue({
        id: orderId,
        orderNumber: "PC-123",
        status: "FAILED",
        confirmedAt: null,
        packedAt: null,
        assignedAt: null,
        deliveredAt: null,
        failedAt: new Date(),
        failureReason: reason,
      });

      await updateOrderStatus(adminId, orderId, "FAILED", reason);

      const updateData = mocks.orderUpdate.mock.calls[0][0].data;

      expect(updateData.status).toBe("FAILED");
      expect(updateData.failedAt).toBeInstanceOf(Date);
      expect(updateData.failureReason).toBe(reason);

      expect(updateData.statusHistory.create).toEqual({
        fromStatus: "PLACED",
        toStatus: "FAILED",
        reason,
        changedByUserId: adminId,
      });

      expect(mocks.inventoryUpdateMany).toHaveBeenCalledWith({
        where: {
          id: "inventory-123",
          reservedQuantity: {
            gte: 2,
          },
        },
        data: {
          reservedQuantity: {
            decrement: 2,
          },
        },
      });

      expect(mocks.inventoryMovementCreate).toHaveBeenCalledWith({
        data: {
          inventoryId: "inventory-123",
          type: "RELEASE",
          quantityChange: 0,
          reservedChange: -2,
          note: reason,
          orderId,
        },
      });
    });

    it("should reject when the order does not exist", async () => {
      mocks.orderFindUnique.mockResolvedValue(null);

      await expect(
        updateOrderStatus(adminId, orderId, "CONFIRMED"),
      ).rejects.toMatchObject({
        message: "Order not found",
        statusCode: 404,
      });

      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should reject an invalid status transition", async () => {
      await expect(
        updateOrderStatus(adminId, orderId, "PACKED"),
      ).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should reject changes to a DELIVERED order", async () => {
      mocks.orderFindUnique.mockResolvedValue({
        id: orderId,
        status: "DELIVERED",
      });

      await expect(
        updateOrderStatus(adminId, orderId, "CONFIRMED"),
      ).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should reject changes to a CANCELLED order", async () => {
      mocks.orderFindUnique.mockResolvedValue({
        id: orderId,
        status: "CANCELLED",
      });

      await expect(
        updateOrderStatus(adminId, orderId, "CONFIRMED"),
      ).rejects.toMatchObject({
        statusCode: 409,
      });

      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should use Serializable transaction isolation", async () => {
      await updateOrderStatus(adminId, orderId, "CONFIRMED");

      expect(mocks.transaction).toHaveBeenCalledWith(
        expect.any(Function),
        expect.objectContaining({
          isolationLevel: "Serializable",
        }),
      );
    });
    it("should convert serialization conflicts into HTTP 409", async () => {
      mocks.transaction.mockRejectedValue({
        code: "P2034",
        message: "Transaction failed due to a write conflict",
      });

      await expect(
        updateOrderStatus(adminId, orderId, "CONFIRMED"),
      ).rejects.toMatchObject({
        message:
          "This order was updated by another request. Please refresh and try again.",
        statusCode: 409,
      });
    });

    it("should reject FAILED status when an order item has no inventory", async () => {
      mocks.orderFindUnique.mockResolvedValue({
        id: orderId,
        status: "PLACED",
        items: [
          {
            id: "item-123",
            quantity: 2,
            product: {
              inventory: null,
            },
          },
        ],
      });

      await expect(
        updateOrderStatus(
          adminId,
          orderId,
          "FAILED",
          "Unable to fulfil the order",
        ),
      ).rejects.toMatchObject({
        message: "Inventory not found for an order item",
        statusCode: 409,
      });

      expect(mocks.inventoryUpdateMany).not.toHaveBeenCalled();
      expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should reject FAILED status when reserved inventory is insufficient", async () => {
      mocks.inventoryUpdateMany.mockResolvedValue({ count: 0 });

      await expect(
        updateOrderStatus(
          adminId,
          orderId,
          "FAILED",
          "Unable to fulfil the order",
        ),
      ).rejects.toMatchObject({
        message: "Unable to release reserved inventory for this order",
        statusCode: 409,
      });

      expect(mocks.inventoryMovementCreate).not.toHaveBeenCalled();
      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });

    it("should roll back inventory release when movement creation fails", async () => {
      mocks.inventoryMovementCreate.mockRejectedValue(
        new Error("Database error while creating inventory movement"),
      );

      await expect(
        updateOrderStatus(
          adminId,
          orderId,
          "FAILED",
          "Unable to fulfil the order",
        ),
      ).rejects.toThrow("Database error while creating inventory movement");

      expect(mocks.inventoryUpdateMany).toHaveBeenCalledTimes(1);
      expect(mocks.inventoryMovementCreate).toHaveBeenCalledTimes(1);

      // Order update must never be reached.
      expect(mocks.orderUpdate).not.toHaveBeenCalled();
    });
  });
});
