import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreateAddressInput } from "./address.validation.js";
import {
  AddressServiceError,
  createAddress,
  deleteAddress,
  getAddresses,
  setDefaultAddress,
  updateAddress,
} from "./address.service.js";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),

  addressFindFirst: vi.fn(),
  addressUpdateMany: vi.fn(),
  addressCreate: vi.fn(),
  addressFindMany: vi.fn(),
  addressUpdate: vi.fn(),
  addressDelete: vi.fn(),
}));

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    address: {
      findFirst: mocks.addressFindFirst,
      updateMany: mocks.addressUpdateMany,
      create: mocks.addressCreate,
      findMany: mocks.addressFindMany,
      update: mocks.addressUpdate,
      delete: mocks.addressDelete,
    },
    $transaction: mocks.transaction,
  },
}));

describe("Address service", () => {
  const userId = "550e8400-e29b-41d4-a716-446655440000";

  const addressId = "650e8400-e29b-41d4-a716-446655440000";

  const addressInput: CreateAddressInput = {
    label: "Home",
    recipientName: "Abrar",
    phone: "+919876543210",
    addressLine1: "123 Main Street",
    addressLine2: "Near City Center",
    city: "Thiruvananthapuram",
    state: "Kerala",
    postalCode: "695001",
    country: "India",
    isDefault: false,
  };

  const mockAddress = {
    id: addressId,
    userId,
    ...addressInput,
    isDefault: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const transactionClient = {
    address: {
      findFirst: mocks.addressFindFirst,
      updateMany: mocks.addressUpdateMany,
      create: mocks.addressCreate,
      update: mocks.addressUpdate,
      delete: mocks.addressDelete,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mocks.transaction.mockImplementation(async (callback) =>
      callback(transactionClient),
    );
  });

  describe("createAddress", () => {
    it("should create the first address as the default address", async () => {
      mocks.addressFindFirst.mockResolvedValue(null);
      mocks.addressCreate.mockResolvedValue(mockAddress);

      const result = await createAddress(userId, addressInput);

      expect(result).toEqual(mockAddress);

      expect(mocks.addressFindFirst).toHaveBeenCalledWith({
        where: { userId },
        select: { id: true },
      });

      expect(mocks.addressUpdateMany).toHaveBeenCalledWith({
        where: {
          userId,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });

      expect(mocks.addressCreate).toHaveBeenCalledWith({
        data: {
          ...addressInput,
          userId,
          isDefault: true,
        },
      });

      expect(mocks.transaction).toHaveBeenCalledOnce();
    });

    it("should create a non-default address when another address already exists", async () => {
      mocks.addressFindFirst.mockResolvedValue({
        id: "750e8400-e29b-41d4-a716-446655440000",
      });

      mocks.addressCreate.mockResolvedValue({
        ...mockAddress,
        isDefault: false,
      });

      const result = await createAddress(userId, addressInput);

      expect(result.isDefault).toBe(false);

      expect(mocks.addressUpdateMany).not.toHaveBeenCalled();

      expect(mocks.addressCreate).toHaveBeenCalledWith({
        data: {
          ...addressInput,
          userId,
          isDefault: false,
        },
      });
    });

    it("should unset the previous default when creating a new default address", async () => {
      mocks.addressFindFirst.mockResolvedValue({
        id: "750e8400-e29b-41d4-a716-446655440000",
      });

      mocks.addressUpdateMany.mockResolvedValue({ count: 1 });
      mocks.addressCreate.mockResolvedValue(mockAddress);

      const input = {
        ...addressInput,
        isDefault: true,
      };

      await createAddress(userId, input);

      expect(mocks.addressUpdateMany).toHaveBeenCalledWith({
        where: {
          userId,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });

      expect(mocks.addressCreate).toHaveBeenCalledWith({
        data: {
          ...input,
          userId,
          isDefault: true,
        },
      });
    });

    it("should translate Prisma transaction conflicts into a 409 error", async () => {
      mocks.transaction.mockRejectedValue({
        code: "P2034",
      });

      await expect(createAddress(userId, addressInput)).rejects.toMatchObject({
        message: "Addresses were modified concurrently. Please try again",
        statusCode: 409,
      });
    });

    it("should propagate unexpected database errors", async () => {
      mocks.transaction.mockRejectedValue(
        new Error("Database connection failed"),
      );

      await expect(createAddress(userId, addressInput)).rejects.toThrow(
        "Database connection failed",
      );
    });

    it("should preserve AddressServiceError instances", async () => {
      const error = new AddressServiceError("Custom error", 422);

      mocks.transaction.mockRejectedValue(error);

      await expect(createAddress(userId, addressInput)).rejects.toBe(error);
    });
  });

  describe("getAddresses", () => {
    it("should return all addresses belonging to the user", async () => {
      const addresses = [
        mockAddress,
        {
          ...mockAddress,
          id: "750e8400-e29b-41d4-a716-446655440000",
          isDefault: false,
        },
      ];

      mocks.addressFindMany.mockResolvedValue(addresses);

      const result = await getAddresses(userId);

      expect(result).toEqual(addresses);

      expect(mocks.addressFindMany).toHaveBeenCalledWith({
        where: { userId },
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      });
    });

    it("should return an empty array when the user has no addresses", async () => {
      mocks.addressFindMany.mockResolvedValue([]);

      const result = await getAddresses(userId);

      expect(result).toEqual([]);
    });

    it("should propagate unexpected database errors", async () => {
      mocks.addressFindMany.mockRejectedValue(
        new Error("Database connection failed"),
      );

      await expect(getAddresses(userId)).rejects.toThrow(
        "Database connection failed",
      );
    });
  });

  describe("updateAddress", () => {
    it("should update an address belonging to the user", async () => {
      const input = {
        recipientName: "Updated Recipient",
        city: "Kochi",
      };

      const updatedAddress = {
        ...mockAddress,
        ...input,
      };

      mocks.addressFindFirst.mockResolvedValue(mockAddress);
      mocks.addressUpdate.mockResolvedValue(updatedAddress);

      const result = await updateAddress(userId, addressId, input);

      expect(result).toEqual(updatedAddress);

      expect(mocks.addressFindFirst).toHaveBeenCalledWith({
        where: {
          id: addressId,
          userId,
        },
      });

      expect(mocks.addressUpdate).toHaveBeenCalledWith({
        where: { id: addressId },
        data: input,
      });

      expect(mocks.addressUpdateMany).not.toHaveBeenCalled();
    });

    it("should unset the previous default when setting another address as default", async () => {
      const input = {
        isDefault: true,
      };

      const updatedAddress = {
        ...mockAddress,
        isDefault: true,
      };

      mocks.addressFindFirst.mockResolvedValue(mockAddress);
      mocks.addressUpdateMany.mockResolvedValue({ count: 1 });
      mocks.addressUpdate.mockResolvedValue(updatedAddress);

      const result = await updateAddress(userId, addressId, input);

      expect(result).toEqual(updatedAddress);

      expect(mocks.addressUpdateMany).toHaveBeenCalledWith({
        where: {
          userId,
          isDefault: true,
          id: { not: addressId },
        },
        data: {
          isDefault: false,
        },
      });

      expect(mocks.addressUpdate).toHaveBeenCalledWith({
        where: { id: addressId },
        data: input,
      });
    });

    it("should throw a 404 error when the address does not belong to the user", async () => {
      mocks.addressFindFirst.mockResolvedValue(null);

      await expect(
        updateAddress(userId, addressId, { city: "Kochi" }),
      ).rejects.toMatchObject({
        message: "Address not found",
        statusCode: 404,
      });

      expect(mocks.addressUpdate).not.toHaveBeenCalled();
    });

    it("should translate Prisma transaction conflicts into a 409 error", async () => {
      mocks.transaction.mockRejectedValue({
        code: "P2034",
      });

      await expect(
        updateAddress(userId, addressId, { city: "Kochi" }),
      ).rejects.toMatchObject({
        message: "Addresses were modified concurrently. Please try again",
        statusCode: 409,
      });
    });

    it("should propagate unexpected database errors", async () => {
      mocks.transaction.mockRejectedValue(
        new Error("Database connection failed"),
      );

      await expect(
        updateAddress(userId, addressId, { city: "Kochi" }),
      ).rejects.toThrow("Database connection failed");
    });

    it("should preserve AddressServiceError instances", async () => {
      const error = new AddressServiceError("Custom error", 422);

      mocks.transaction.mockRejectedValue(error);

      await expect(
        updateAddress(userId, addressId, { city: "Kochi" }),
      ).rejects.toBe(error);
    });
  });

  describe("deleteAddress", () => {
    it("should delete a non-default address without changing other addresses", async () => {
      mocks.addressFindFirst.mockResolvedValue({
        ...mockAddress,
        isDefault: false,
      });

      mocks.addressDelete.mockResolvedValue(mockAddress);

      const result = await deleteAddress(userId, addressId);

      expect(result).toEqual({
        message: "Address deleted successfully",
      });

      expect(mocks.addressDelete).toHaveBeenCalledWith({
        where: { id: addressId },
      });

      expect(mocks.addressFindFirst).toHaveBeenCalledOnce();

      expect(mocks.addressUpdate).not.toHaveBeenCalled();
    });

    it("should promote the oldest remaining address when deleting the default address", async () => {
      const nextAddress = {
        ...mockAddress,
        id: "750e8400-e29b-41d4-a716-446655440000",
        isDefault: false,
      };

      mocks.addressFindFirst
        .mockResolvedValueOnce(mockAddress)
        .mockResolvedValueOnce(nextAddress);

      mocks.addressDelete.mockResolvedValue(mockAddress);
      mocks.addressUpdate.mockResolvedValue({
        ...nextAddress,
        isDefault: true,
      });

      const result = await deleteAddress(userId, addressId);

      expect(result).toEqual({
        message: "Address deleted successfully",
      });

      expect(mocks.addressFindFirst).toHaveBeenNthCalledWith(2, {
        where: { userId },
        orderBy: { createdAt: "asc" },
      });

      expect(mocks.addressUpdate).toHaveBeenCalledWith({
        where: { id: nextAddress.id },
        data: { isDefault: true },
      });
    });

    it("should not promote another address when no addresses remain", async () => {
      mocks.addressFindFirst
        .mockResolvedValueOnce(mockAddress)
        .mockResolvedValueOnce(null);

      mocks.addressDelete.mockResolvedValue(mockAddress);

      const result = await deleteAddress(userId, addressId);

      expect(result).toEqual({
        message: "Address deleted successfully",
      });

      expect(mocks.addressUpdate).not.toHaveBeenCalled();
    });

    it("should throw a 404 error when the address does not belong to the user", async () => {
      mocks.addressFindFirst.mockResolvedValue(null);

      await expect(deleteAddress(userId, addressId)).rejects.toMatchObject({
        message: "Address not found",
        statusCode: 404,
      });

      expect(mocks.addressDelete).not.toHaveBeenCalled();
    });

    it("should translate Prisma transaction conflicts into a 409 error", async () => {
      mocks.transaction.mockRejectedValue({
        code: "P2034",
      });

      await expect(deleteAddress(userId, addressId)).rejects.toMatchObject({
        message: "Addresses were modified concurrently. Please try again",
        statusCode: 409,
      });
    });

    it("should propagate unexpected database errors", async () => {
      mocks.transaction.mockRejectedValue(
        new Error("Database connection failed"),
      );

      await expect(deleteAddress(userId, addressId)).rejects.toThrow(
        "Database connection failed",
      );
    });

    it("should preserve AddressServiceError instances", async () => {
      const error = new AddressServiceError("Custom error", 422);

      mocks.transaction.mockRejectedValue(error);

      await expect(deleteAddress(userId, addressId)).rejects.toBe(error);
    });
  });

  describe("setDefaultAddress", () => {
    it("should set the selected address as default", async () => {
      const updatedAddress = {
        ...mockAddress,
        isDefault: true,
      };

      mocks.addressFindFirst.mockResolvedValue({
        ...mockAddress,
        isDefault: false,
      });

      mocks.addressUpdateMany.mockResolvedValue({ count: 1 });
      mocks.addressUpdate.mockResolvedValue(updatedAddress);

      const result = await setDefaultAddress(userId, addressId);

      expect(result).toEqual(updatedAddress);

      expect(mocks.addressFindFirst).toHaveBeenCalledWith({
        where: {
          id: addressId,
          userId,
        },
      });

      expect(mocks.addressUpdateMany).toHaveBeenCalledWith({
        where: {
          userId,
          isDefault: true,
          id: { not: addressId },
        },
        data: {
          isDefault: false,
        },
      });

      expect(mocks.addressUpdate).toHaveBeenCalledWith({
        where: { id: addressId },
        data: { isDefault: true },
      });
    });

    it("should throw a 404 error when the address does not belong to the user", async () => {
      mocks.addressFindFirst.mockResolvedValue(null);

      await expect(setDefaultAddress(userId, addressId)).rejects.toMatchObject({
        message: "Address not found",
        statusCode: 404,
      });

      expect(mocks.addressUpdateMany).not.toHaveBeenCalled();
      expect(mocks.addressUpdate).not.toHaveBeenCalled();
    });

    it("should translate Prisma transaction conflicts into a 409 error", async () => {
      mocks.transaction.mockRejectedValue({
        code: "P2034",
      });

      await expect(setDefaultAddress(userId, addressId)).rejects.toMatchObject({
        message: "Addresses were modified concurrently. Please try again",
        statusCode: 409,
      });
    });

    it("should propagate unexpected database errors", async () => {
      mocks.transaction.mockRejectedValue(
        new Error("Database connection failed"),
      );

      await expect(setDefaultAddress(userId, addressId)).rejects.toThrow(
        "Database connection failed",
      );
    });

    it("should preserve AddressServiceError instances", async () => {
      const error = new AddressServiceError("Custom error", 422);

      mocks.transaction.mockRejectedValue(error);

      await expect(setDefaultAddress(userId, addressId)).rejects.toBe(error);
    });
  });
});
