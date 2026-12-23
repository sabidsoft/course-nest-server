import * as z from 'zod';

export const checkoutSchema = z.strictObject({
  enrollmentId: z.uuid(),
  phone: z.string().trim().regex(/^01[3-9]\d{8}$/),
  address: z.string().trim().min(3).max(50),
  city: z.string().trim().min(2).max(50),
  postcode: z.string().trim().regex(/^\d{4}$/),
});

export const callbackSchema = z.object({
  tran_id: z.string().regex(/^[a-f0-9]{24}$/),
  val_id: z.string().min(1).max(50),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;