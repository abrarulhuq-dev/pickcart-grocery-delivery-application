import type { RequestHandler } from "express";

import {
  createAddress,
  deleteAddress,
  getAddresses,
  getAddressById,
  setDefaultAddress,
  updateAddress,
} from "./address.service.js";

export const createAddressController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const auth = res.locals.auth.userId;

    const address = await createAddress(auth, req.body);

    return res.status(201).json({
      success: true,
      message: "Address created successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
};

export const getAddressesController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const auth = res.locals.auth.userId;

    const addresses = await getAddresses(auth);

    return res.status(200).json({
      success: true,
      message: "Addresses fetched successfully",
      data: addresses,
    });
  } catch (error) {
    next(error);
  }
};

export const getAddressByIdController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const auth = res.locals.auth.userId;

    const address = await getAddressById(auth, req.params.id as string);

    return res.status(200).json({
      success: true,
      message: "Address fetched successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAddressController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const auth = res.locals.auth.userId;

    const address = await updateAddress(
      auth,
      req.params.id as string,
      req.body,
    );

    return res.status(200).json({
      success: true,
      message: "Address updated successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAddressController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const auth = res.locals.auth.userId;

    const result = await deleteAddress(auth, req.params.id as string);

    res.status(200).json({
      success: true,
      message: "Address deleted successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const setDefaultAddressController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const auth = res.locals.auth.userId;
    const address = await setDefaultAddress(auth, req.params.id as string);

    res.status(200).json({
      success: true,
      message: "Default address updated successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
};
