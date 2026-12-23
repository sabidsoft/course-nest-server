import type { Request, Response } from 'express';
import * as z from 'zod';
import { sslConfig } from '../../config/sslcommerz.js';
import { sendResponse } from '../../utils/sendResponse.js';
import {
  checkoutSchema,
  callbackSchema,
} from './payment.validation.js';

import {
  createCheckout,
  confirmPayment,
  verifyMyPayment,
  listPayments,
} from './payment.service.js';

export async function checkout(req: Request, res: Response) {
  try {
    const result = checkoutSchema.safeParse(req.body);

    if (!result.success) {
      return sendResponse(res, 400, 'Invalid checkout data');
    }

    const response = await createCheckout(
      result.data,
      res.locals.user
    );

    return sendResponse(
      res,
      response.status,
      response.message,
      response.data
    );
  } catch {
    return sendResponse(res, 502, 'Checkout unavailable; verify before retrying');
  }
}

export async function verify(req: Request, res: Response) {
  try {
    const result = z.uuid().safeParse(req.params.id);

    if (!result.success) {
      return sendResponse(res, 400, 'Invalid payment ID');
    }

    const status = await verifyMyPayment(
      result.data,
      res.locals.user.id
    );

    if (!status) {
      return sendResponse(res, 404, 'Payment not found');
    }

    return sendResponse(res, 200, 'Payment status retrieved', {
      status,
    });
  } catch {
    return sendResponse(res, 502, 'Payment verification unavailable');
  }
}

export async function success(req: Request, res: Response) {
  try {
    const result = callbackSchema.safeParse(req.body);

    if (!result.success) {
      return sendResponse(res, 400, 'Invalid callback');
    }

    const status = await confirmPayment(
      result.data.tran_id,
      result.data.val_id
    );

    if (!status) {
      return sendResponse(res, 400, 'Payment not verified');
    }

    return res.redirect(
      303,
      sslConfig().clientUrl + '/payment/result?status=' + status
    );
  } catch {
    return sendResponse(res, 502, 'Payment verification unavailable');
  }
}

export async function ipn(req: Request, res: Response) {
  try {
    const result = callbackSchema.safeParse(req.body);

    if (!result.success) {
      return sendResponse(res, 400, 'Invalid notification');
    }

    const status = await confirmPayment(
      result.data.tran_id,
      result.data.val_id
    );

    if (!status) {
      return sendResponse(res, 400, 'Payment not verified');
    }

    return sendResponse(res, 200, 'Notification processed');
  } catch {
    return sendResponse(res, 502, 'Payment verification unavailable');
  }
}

export function unsuccessful(_req: Request, res: Response) {
  return res.redirect(
    303,
    sslConfig().clientUrl + '/payment/result?status=PENDING'
  );
}

export async function getAll(_req: Request, res: Response) {
  try {
    const payments = await listPayments();

    return sendResponse(res, 200, 'Payments retrieved', payments);
  } catch {
    return sendResponse(res, 500, 'Internal server error');
  }
}