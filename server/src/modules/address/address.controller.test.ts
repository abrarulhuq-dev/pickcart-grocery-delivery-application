import { beforeEach, describe, expect, it, vi } from "vitest";
import { Request, Response, NextFunction } from "express";

const mocks = vi.hoisted(() => ({
  createAddress: vi.fn(),
  getAddresses: vi.fn(),
  getAddressById: vi.fn(),
  updateAddress: vi.fn(),
  deleteAddress: vi.fn(),
  setDefaultAddress: vi.fn(),
}));

vi.mock("./address.service.js", () => ({
  createAddress: mocks.createAddress,
  getAddresses: mocks.getAddresses,
  getAddressById: mocks.getAddressById,
  updateAddress: mocks.updateAddress,
  deleteAddress: mocks.deleteAddress,
  setDefaultAddress: mocks.setDefaultAddress,
}));

import {
  createAddressController,
  getAddressesController,
  getAddressByIdController,
  updateAddressController,
  deleteAddressController,
  setDefaultAddressController,
} from "./address.controller.js";

describe("Address Controller", () => {
  const auth = "550e8400-e29b-41d4-a716-446655440000";
  const addressId = "650e8400-e29b-41d4-a716-446655440000";

  const mockAddress = {
    id: addressId,
    userId: auth,
    label: "Home",
    recipientName: "Abrar",
    phone: "+919876543210",
    addressLine1: "123 Main Street",
    addressLine2: null,
    city: "Thiruvananthapuram",
    state: "Kerala",
    postalCode: "695001",
    country: "India",
    isDefault: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const req = {
    body: {},
    params: { id: addressId },
  } as unknown as Request;

  const res = {
    locals: {
      auth: {
        userId: auth,
        role: "CUSTOMER",
      },
    },
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;

  const next = vi.fn() as unknown as NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();

    res.locals.auth = {
      userId: auth,
      role: "CUSTOMER",
    };
  });

  describe("createAddressController", () => {
    it("should create an address and return 201", async () => {
      mocks.createAddress.mockResolvedValue(mockAddress);

      req.body = {
        label: "Home",
        recipientName: "Abrar",
        phone: "+919876543210",
        addressLine1: "123 Main Street",
        city: "Thiruvananthapuram",
        state: "Kerala",
        postalCode: "695001",
        country: "India",
        isDefault: false,
      };

      await createAddressController(req, res, next);

      expect(mocks.createAddress).toHaveBeenCalledWith(auth, req.body);

      expect(res.status).toHaveBeenCalledWith(201);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Address created successfully",
        data: mockAddress,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const error = new Error("Database connection failed");

      mocks.createAddress.mockRejectedValue(error);

      await createAddressController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getAddressesController", () => {
    it("should return all user addresses with 200", async () => {
      const addresses = [mockAddress];

      mocks.getAddresses.mockResolvedValue(addresses);

      await getAddressesController(req, res, next);

      expect(mocks.getAddresses).toHaveBeenCalledWith(auth);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Addresses fetched successfully",
        data: addresses,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should return an empty array when the user has no addresses", async () => {
      mocks.getAddresses.mockResolvedValue([]);

      await getAddressesController(req, res, next);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Addresses fetched successfully",
        data: [],
      });
    });

    it("should forward service errors to the error handler", async () => {
      const error = new Error("Database connection failed");

      mocks.getAddresses.mockRejectedValue(error);

      await getAddressesController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getAddressByIdController", () => {
    it("should return the requested address with 200", async () => {
      mocks.getAddressById.mockResolvedValue(mockAddress);

      await getAddressByIdController(req, res, next);

      expect(mocks.getAddressById).toHaveBeenCalledWith(auth, addressId);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Address fetched successfully",
        data: mockAddress,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const error = new Error("Address not found");

      mocks.getAddressById.mockRejectedValue(error);

      await getAddressByIdController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("updateAddressController", () => {
    it("should update an address and return 200", async () => {
      const input = {
        recipientName: "Updated Recipient",
        city: "Kochi",
      };

      const updatedAddress = {
        ...mockAddress,
        ...input,
      };

      req.body = input;

      mocks.updateAddress.mockResolvedValue(updatedAddress);

      await updateAddressController(req, res, next);

      expect(mocks.updateAddress).toHaveBeenCalledWith(auth, addressId, input);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: "Address updated successfully",
        data: updatedAddress,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const error = new Error("Address not found");

      mocks.updateAddress.mockRejectedValue(error);

      await updateAddressController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("deleteAddressController", () => {
    it("should delete an address and return 200", async () => {
      const result = {
        message: "Address deleted successfully",
      };

      mocks.deleteAddress.mockResolvedValue(result);

      await deleteAddressController(req, res, next);

      expect(mocks.deleteAddress).toHaveBeenCalledWith(auth, addressId);

      expect(res.status).toHaveBeenCalledWith(200);

      expect(res.json).toHaveBeenCalledWith({
        success: true,
        result,
      });

      expect(next).not.toHaveBeenCalled();
    });

    it("should forward service errors to the error handler", async () => {
      const error = new Error("Address not found");

      mocks.deleteAddress.mockRejectedValue(error);

      await deleteAddressController(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
