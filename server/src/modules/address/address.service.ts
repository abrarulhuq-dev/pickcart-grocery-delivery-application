import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import {
  CreateAddressInput,
  UpdateAddressInput,
} from "./address.validation.js";

export class AddressServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
    this.name = "AddressServiceError";
  }
}

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

export async function createAddress(userId: string, input: CreateAddressInput) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // 1. Check whether the user already has an address.
        const existingAddress = await tx.address.findFirst({
          where: { userId },
          select: { id: true },
        });

        // 2. The first address automatically becomes the default.
        const shouldBeDefault = input.isDefault || !existingAddress;

        // 3. If this address will be the default,
        // unset the user's previous default address.
        if (shouldBeDefault) {
          await tx.address.updateMany({
            where: {
              userId,
              isDefault: true,
            },
            data: {
              isDefault: false,
            },
          });
        }

        // 4. Create the address.
        return tx.address.create({
          data: {
            ...input,
            userId,
            isDefault: shouldBeDefault,
          },
        });
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    if (error instanceof AddressServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new AddressServiceError(
        "Addresses were modified concurrently. Please try again",
        409,
      );
    }

    throw error;
  }
}

export async function getAddresses(userId: string) {
  const addresses = await prisma.address.findMany({
    where: {
      userId,
    },
    orderBy: [
      {
        isDefault: "desc",
      },
      {
        createdAt: "desc",
      },
    ],
  });

  // if(!addresses) {
  //   throw new AddressServiceError("Addresses not found", 404);
  // }

  return addresses;
}

export async function getAddressById(userId: string, addressId: string) {
  const address = await prisma.address.findFirst({
    where: {
      id: addressId,
      userId,
    },
  });

  if (!address) {
    throw new AddressServiceError("Address not found", 404);
  }

  return address;
}

export async function updateAddress(
  userId: string,
  addressId: string,
  input: UpdateAddressInput,
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // 1. Find the address belonging to this user.
        const existingAddress = await tx.address.findFirst({
          where: {
            id: addressId,
            userId,
          },
        });

        if (!existingAddress) {
          throw new AddressServiceError("Address not found", 404);
        }

        // 2. If the customer wants this address as default,
        // unset their previous default address.
        if (input.isDefault === true) {
          await tx.address.updateMany({
            where: {
              userId,
              isDefault: true,
              id: {
                not: addressId,
              },
            },
            data: {
              isDefault: false,
            },
          });
        }

        // 3. Update the address.
        return tx.address.update({
          where: {
            id: addressId,
          },
          data: input,
        });
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    if (error instanceof AddressServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new AddressServiceError(
        "Addresses were modified concurrently. Please try again",
        409,
      );
    }

    throw error;
  }
}

export async function deleteAddress(userId: string, addressId: string) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // 1. Find the address and verify ownership.
        const address = await tx.address.findFirst({
          where: {
            id: addressId,
            userId,
          },
        });

        if (!address) {
          throw new AddressServiceError("Address not found", 404);
        }

        // 2. Delete the address.
        await tx.address.delete({
          where: {
            id: addressId,
          },
        });

        // 3. If it wasn't the default, no further action is needed.
        if (!address.isDefault) {
          return {
            message: "Address deleted successfully",
          };
        }

        // 4. Find another address belonging to this user.
        const nextDefaultAddress = await tx.address.findFirst({
          where: {
            userId,
          },
          orderBy: {
            createdAt: "asc",
          },
        });

        // 5. Promote the next address if one exists.
        if (nextDefaultAddress) {
          await tx.address.update({
            where: {
              id: nextDefaultAddress.id,
            },
            data: {
              isDefault: true,
            },
          });
        }

        return {
          message: "Address deleted successfully",
        };
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    if (error instanceof AddressServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new AddressServiceError(
        "Addresses were modified concurrently. Please try again",
        409,
      );
    }

    throw error;
  }
}

export async function setDefaultAddress(
  userId: string,
  addressId: string,
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // 1. Find the address and verify ownership.
        const address = await tx.address.findFirst({
          where: {
            id: addressId,
            userId,
          },
        });

        if (!address) {
          throw new AddressServiceError("Address not found", 404);
        }

        // 2. Unset the current default address.
        await tx.address.updateMany({
          where: {
            userId,
            isDefault: true,
            id: {
              not: addressId,
            },
          },
          data: {
            isDefault: false,
          },
        });

        // 3. Set the selected address as default.
        return tx.address.update({
          where: {
            id: addressId,
          },
          data: {
            isDefault: true,
          },
        });
      },
      {
        isolationLevel: "Serializable",
      },
    );
  } catch (error) {
    if (error instanceof AddressServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new AddressServiceError(
        "Addresses were modified concurrently. Please try again",
        409,
      );
    }

    throw error;
  }
}
