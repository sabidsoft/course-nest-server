import { randomBytes } from 'node:crypto';
import prisma from '../../config/prisma.js';
import {
  sslConfig,
  startSSLSession,
  validateSSLPayment,
  querySSLPayment,
} from '../../config/sslcommerz.js';
import type { CheckoutInput } from './payment.validation.js';

type Customer = {
  id: string;
  name: string;
  email: string;
};

export async function createCheckout(
  input: CheckoutInput,
  student: Customer
) {
  const { serverUrl } = sslConfig();

  const enrollment = await prisma.enrollment.findFirst({
    where: {
      id: input.enrollmentId,
      studentId: student.id,
    },
    include: { course: true },
  });

  if (!enrollment) {
    return { status: 404, message: 'Enrollment not found' };
  }

  if (enrollment.status === 'CHECKOUT') {
    const payment = await prisma.payment.findFirst({
      where: {
        enrollmentId: enrollment.id,
        status: 'PENDING',
      },
      orderBy: { createdAt: 'desc' },
    });

    if (payment?.checkoutUrl) {
      return {
        status: 200,
        message: 'Checkout available',
        data: {
          paymentId: payment.id,
          checkoutUrl: payment.checkoutUrl,
        },
      };
    }

    return {
      status: 409,
      message: 'Payment is being processed; verify before retrying',
    };
  }

  if (enrollment.status !== 'PENDING') {
    return { status: 409, message: 'Enrollment is not payable' };
  }

  if (enrollment.amount < 10 || enrollment.amount > 500000) {
    return {
      status: 400,
      message: 'Payment amount must be between 10 and 500000 BDT',
    };
  }

  if (student.email.length > 50) {
    return {
      status: 400,
      message: 'Payment email is too long',
    };
  }

  const payment = await prisma.$transaction(async (tx) => {
    const locked = await tx.enrollment.updateMany({
      where: {
        id: enrollment.id,
        studentId: student.id,
        status: 'PENDING',
      },
      data: { status: 'CHECKOUT' },
    });

    if (!locked.count) return null;

    return tx.payment.create({
      data: {
        enrollmentId: enrollment.id,
        amount: enrollment.amount,
        transactionId: randomBytes(12).toString('hex'),
      },
    });
  });

  if (!payment) {
    return {
      status: 409,
      message: 'Checkout already started',
    };
  }

  const result = await startSSLSession({
    total_amount: String(payment.amount),
    currency: payment.currency,
    tran_id: payment.transactionId,
    success_url: serverUrl + '/api/payments/success',
    fail_url: serverUrl + '/api/payments/fail',
    cancel_url: serverUrl + '/api/payments/cancel',
    ipn_url: serverUrl + '/api/payments/ipn',
    cus_name: student.name.slice(0, 50),
    cus_email: student.email,
    cus_phone: input.phone,
    cus_add1: input.address,
    cus_city: input.city,
    cus_postcode: input.postcode,
    cus_country: 'Bangladesh',
    shipping_method: 'NO',
    product_name: enrollment.course.title.slice(0, 100),
    product_category: 'Education',
    product_profile: 'non-physical-goods',
    num_of_item: '1',
  });

  if (
    result.status === 'FAILED' &&
    !result.sessionkey &&
    !result.GatewayPageURL
  ) {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });

      await tx.enrollment.updateMany({
        where: {
          id: enrollment.id,
          status: 'CHECKOUT',
        },
        data: { status: 'PENDING' },
      });
    });

    return {
      status: 502,
      message: 'Payment gateway rejected the session',
    };
  }

  if (
    result.status !== 'SUCCESS' ||
    typeof result.GatewayPageURL !== 'string' ||
    typeof result.sessionkey !== 'string'
  ) {
    throw new Error('Unexpected gateway response');
  }

  const url = new URL(result.GatewayPageURL);

  if (
    url.protocol !== 'https:' ||
    url.hostname !== 'sandbox.sslcommerz.com'
  ) {
    throw new Error('Invalid gateway URL');
  }

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      checkoutUrl: url.href,
      sessionKey: result.sessionkey,
    },
  });

  return {
    status: 201,
    message: 'Checkout created',
    data: {
      paymentId: payment.id,
      checkoutUrl: url.href,
    },
  };
}

export async function confirmPayment(
  transactionId: string,
  valId: string
) {
  const payment = await prisma.payment.findUnique({
    where: { transactionId },
  });

  if (!payment) return null;

  const result = await validateSSLPayment(valId);

  if (
    !['VALID', 'VALIDATED'].includes(result.status) ||
    result.tran_id !== payment.transactionId ||
    result.val_id !== valId ||
    Number(result.amount) !== payment.amount ||
    result.currency !== payment.currency ||
    result.currency_type !== payment.currency
  ) {
    return null;
  }

  if (String(result.risk_level) !== '0') {
    await prisma.payment.updateMany({
      where: {
        id: payment.id,
        status: 'PENDING',
      },
      data: {
        status: 'REVIEW',
        validationId: valId,
      },
    });

    return 'REVIEW';
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: {
        id: payment.id,
        status: { in: ['PENDING', 'REVIEW'] },
      },
      data: {
        status: 'PAID',
        validationId: valId,
      },
    });

    if (updated.count) {
      const enrollment = await tx.enrollment.updateMany({
        where: {
          id: payment.enrollmentId,
          status: 'CHECKOUT',
        },
        data: { status: 'PAID' },
      });

      if (!enrollment.count) {
        throw new Error('Enrollment state mismatch');
      }

      return 'PAID';
    }

    const current = await tx.payment.findUnique({
      where: { id: payment.id },
    });

    return current?.status === 'PAID' ? 'PAID' : null;
  });
}

export async function verifyMyPayment(
  paymentId: string,
  studentId: string
) {
  const payment = await prisma.payment.findFirst({
    where: {
      id: paymentId,
      enrollment: { studentId },
    },
  });

  if (!payment) return null;

  if (
    payment.status === 'PAID' ||
    payment.status === 'FAILED'
  ) {
    return payment.status;
  }

  const response = await querySSLPayment(
    payment.transactionId
  );

  if (response.APIConnect !== 'DONE') {
    throw new Error('Gateway query failed');
  }

  const transactions = Array.isArray(response.element)
    ? response.element
    : [];

  const valid = transactions.find(
    (item) =>
      ['VALID', 'VALIDATED'].includes(item.status) &&
      item.tran_id === payment.transactionId &&
      typeof item.val_id === 'string' &&
      item.val_id.length > 0 &&
      item.val_id.length <= 50
  );

  if (valid?.val_id) {
    return (
      await confirmPayment(
        payment.transactionId,
        valid.val_id
      )
    ) ?? 'PENDING';
  }

  return payment.status;
}

export function listPayments() {
  return prisma.payment.findMany({
    select: {
      id: true,
      transactionId: true,
      amount: true,
      currency: true,
      status: true,
      createdAt: true,
      enrollment: {
        select: {
          id: true,
          course: {
            select: { id: true, title: true },
          },
          student: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}