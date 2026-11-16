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
    const auth = res.locals.auth.userId 

    
    const address = await createAddress(auth, req.body);

    res.status(201).json({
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
   const auth = res.locals.auth.userId 

   

    const addresses = await getAddresses(auth);

    res.status(200).json({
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
   const auth = res.locals.auth.userId 

    const address = await getAddressById(auth, req.params.id as string);

    res.status(200).json({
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
    const auth = res.locals.auth.userId 
   

    const address = await updateAddress(
      auth,
      req.params.id as string,
      req.body,
    );

    res.status(200).json({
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
    const auth = res.locals.auth.userId 

    const result = await deleteAddress(auth, req.params.id as string);

    res.status(200).json(result);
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
    const auth = res.locals.auth.userId 
    const address = await setDefaultAddress(
      auth,
      req.params.id as string,
    );

    res.status(200).json({
      message: "Default address updated successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
};
