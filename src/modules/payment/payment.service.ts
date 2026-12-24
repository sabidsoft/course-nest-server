import { randomBytes } from 'node:crypto';
import prisma from '../../config/prisma.js';
import {
  sslConfig,
  startSSLSession,
  validateSSLPayment,
  querySSLPayment,
  querySSLSession,
} from '../../config/sslcommerz.js';
import type {
  CheckoutInput,
} from './payment.validation.js';

type Customer = {
  id: string;
  name: string;
  email: string;
};

// Handle Failed Payment
async function failPayment(
  id: string,
  enrollmentId: string
) {
  return prisma.$transaction(async (tx) => {
    const changed = await tx.payment.updateMany({
      where: {
        id,
        enrollmentId,
        status: 'PENDING',
      },

      data: {
        status: 'FAILED',
        checkoutUrl: null,
      },
    });

    // Allow Student to Retry Payment
    if (changed.count) {
      const reopened = await tx.enrollment.updateMany({
        where: {
          id: enrollmentId,
          status: 'CHECKOUT',
        },

        data: {
          status: 'PENDING',
        },
      });

      if (!reopened.count) {
        throw new Error('Enrollment state mismatch');
      }
    }

    const current = await tx.payment.findUniqueOrThrow({
      where: { id },
    });

    return current.status;
  });
}

// Create Checkout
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

    include: {
      course: true,
    },
  });

  if (!enrollment) {
    return {
      status: 404,
      message: 'Enrollment not found',
    };
  }

  // Handle Existing Checkout
  if (enrollment.status === 'CHECKOUT') {
    const payment = await prisma.payment.findFirst({
      where: {
        enrollmentId: enrollment.id,
        status: 'PENDING',
      },

      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!payment) {
      return {
        status: 409,
        message: 'Check your payment history.',
      };
    }

    // Verify Previous Payment
    const status = await checkPayment(
      payment.id,
      student.id
    );

    if (status === 'PAID') {
      return {
        status: 409,
        message: 'Already paid. Open My Enrollments.',
      };
    }

    if (status === 'FAILED') {
      return {
        status: 409,
        message:
          'Previous attempt failed. You can start checkout again.',
      };
    }

    // Resume Unattempted Checkout
    if (
      status === 'UNATTEMPTED' &&
      payment.checkoutUrl
    ) {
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
      message:
        'Payment is being processed; verify before retrying',
    };
  }

  // Prevent Duplicate Payment
  if (enrollment.status !== 'PENDING') {
    return {
      status: 409,
      message: 'Enrollment is not payable',
    };
  }

  // Validate Amount
  if (
    enrollment.amount < 10 ||
    enrollment.amount > 500000
  ) {
    return {
      status: 400,
      message:
        'Payment amount must be between 10 and 500000 BDT',
    };
  }

  if (student.email.length > 50) {
    return {
      status: 400,
      message: 'Payment email is too long',
    };
  }

  // Create Payment and Lock Enrollment
  const payment = await prisma.$transaction(
    async (tx) => {
      const locked = await tx.enrollment.updateMany({
        where: {
          id: enrollment.id,
          studentId: student.id,
          status: 'PENDING',
        },

        data: {
          status: 'CHECKOUT',
        },
      });

      if (!locked.count) {
        return null;
      }

      return tx.payment.create({
        data: {
          enrollmentId: enrollment.id,
          amount: enrollment.amount,
          transactionId: randomBytes(12).toString('hex'),
        },
      });
    }
  );

  if (!payment) {
    return {
      status: 409,
      message: 'Checkout already started',
    };
  }

  // Create SSLCommerz Session
  const result = await startSSLSession({
    total_amount: String(payment.amount),
    currency: payment.currency,
    tran_id: payment.transactionId,

    success_url:
      serverUrl + '/api/payments/success',

    fail_url:
      serverUrl + '/api/payments/fail',

    cancel_url:
      serverUrl + '/api/payments/cancel',

    ipn_url:
      serverUrl + '/api/payments/ipn',

    cus_name: student.name.slice(0, 50),
    cus_email: student.email,
    cus_phone: input.phone,
    cus_add1: input.address,
    cus_city: input.city,
    cus_postcode: input.postcode,
    cus_country: 'Bangladesh',

    shipping_method: 'NO',

    product_name:
      enrollment.course.title.slice(0, 100),

    product_category: 'Education',
    product_profile: 'non-physical-goods',
    num_of_item: '1',
  });

  // Gateway Rejected Session
  if (
    result.status === 'FAILED' &&
    !result.sessionkey &&
    !result.GatewayPageURL
  ) {
    await failPayment(payment.id, enrollment.id);

    return {
      status: 502,
      message: 'Payment gateway rejected the session',
    };
  }

  // Validate Gateway Response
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

  // Save Checkout URL and Session Key
  await prisma.payment.update({
    where: {
      id: payment.id,
    },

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

// Confirm Payment
export async function confirmPayment(
  transactionId: string,
  valId: string
) {
  const payment = await prisma.payment.findUnique({
    where: {
      transactionId,
    },
  });

  if (!payment) {
    return null;
  }

  const result = await validateSSLPayment(valId);

  // Verify Payment Details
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

  // Handle Risky Payment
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

    const current = await prisma.payment.findUniqueOrThrow({
      where: {
        id: payment.id,
      },
    });

    return current.status === 'FAILED'
      ? null
      : current.status;
  }

  // Confirm Payment and Enrollment Together
  return prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: {
        id: payment.id,
        status: {
          in: ['PENDING', 'REVIEW'],
        },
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

        data: {
          status: 'PAID',
        },
      });

      if (!enrollment.count) {
        throw new Error('Enrollment state mismatch');
      }

      return 'PAID';
    }

    const current = await tx.payment.findUnique({
      where: {
        id: payment.id,
      },
    });

    return current?.status === 'PAID'
      ? 'PAID'
      : null;
  });
}

// Check Previous Payment
async function checkPayment(
  paymentId: string,
  studentId: string
) {
  // Check Payment Ownership
  const payment = await prisma.payment.findFirst({
    where: {
      id: paymentId,

      enrollment: {
        studentId,
      },
    },
  });

  if (!payment) {
    return null;
  }

  // Already Finalized
  if (
    payment.status === 'PAID' ||
    payment.status === 'FAILED'
  ) {
    return payment.status;
  }

  // Check Transaction History
  const response = await querySSLPayment(
    payment.transactionId
  );

  if (response.APIConnect !== 'DONE') {
    throw new Error('Gateway query failed');
  }

  const rows = response.element;

  if (!Array.isArray(rows)) {
    return payment.status;
  }

  const matches = rows.filter(
    (row) => row.tran_id === payment.transactionId
  );

  // Find Successful Transaction
  const valid = matches.find((row) =>
    ['VALID', 'VALIDATED'].includes(row.status)
  );

  if (valid) {
    if (!valid.val_id) {
      return payment.status;
    }

    return (
      (await confirmPayment(
        payment.transactionId,
        valid.val_id
      )) ?? payment.status
    );
  }

  // Do Not Retry Risky Payment
  if (
    !payment.sessionKey ||
    payment.status === 'REVIEW'
  ) {
    return payment.status;
  }

  // Check SSLCommerz Session
  const session = await querySSLSession(
    payment.sessionKey
  );

  // Verify Session Details
  if (
    session.APIConnect !== 'DONE' ||
    session.sessionkey !== payment.sessionKey ||
    session.tran_id !== payment.transactionId ||
    Number(session.amount) !== payment.amount ||
    (session.currency ?? session.currency_type) !==
      payment.currency
  ) {
    throw new Error(
      'Gateway session could not be verified'
    );
  }

  // Recover Successful Payment
  if (
    ['VALID', 'VALIDATED'].includes(session.status) &&
    session.val_id
  ) {
    return (
      (await confirmPayment(
        payment.transactionId,
        session.val_id
      )) ?? payment.status
    );
  }

  const failed = [
    'FAILED',
    'CANCELLED',
    'EXPIRED',
  ];

  // Reject Inconsistent Transaction History
  if (matches.length !== rows.length) {
    return payment.status;
  }

  // Recover Failed Payment
  if (
    failed.includes(session.status) &&
    matches.every((row) =>
      failed.includes(row.status)
    )
  ) {
    return failPayment(
      payment.id,
      payment.enrollmentId
    );
  }

  // Resume Unattempted Payment
  if (
    session.status === 'UNATTEMPTED' &&
    matches.every(
      (row) => row.status === 'UNATTEMPTED'
    )
  ) {
    return 'UNATTEMPTED';
  }

  return payment.status;
}

// Verify Student Payment
export async function verifyMyPayment(
  paymentId: string,
  studentId: string
) {
  const status = await checkPayment(
    paymentId,
    studentId
  );

  return status === 'UNATTEMPTED'
    ? 'PENDING'
    : status;
}

// Admin Payment List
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
            select: {
              id: true,
              title: true,
            },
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

    orderBy: {
      createdAt: 'desc',
    },
  });
}