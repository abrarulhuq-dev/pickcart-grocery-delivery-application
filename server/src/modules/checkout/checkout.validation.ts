
import { z } from "zod";

export const checkoutQuoteSchema = z.object({
  addressId: z.uuid("Invalid address ID"),
});

export type CheckoutQuoteInput = z.infer<
  typeof checkoutQuoteSchema
>;
