import { query, transaction } from '../config/database.js';
import type { Payment, CreatePaymentRequest, PaymentStatus } from '../types/index.js';

export const createPayment = async (data: CreatePaymentRequest): Promise<Payment> => {
  if (data.idempotency_key) {
    const existing = await query<Payment>(
      'SELECT * FROM payments WHERE idempotency_key = $1',
      [data.idempotency_key]
    );
    if (existing.length > 0) {
      return existing[0];
    }
  }

  const rideResult = await query<{ fare: number }>(
    'SELECT fare FROM rides WHERE id = $1',
    [data.ride_id]
  );
  
  if (rideResult.length === 0) {
    throw new Error('Ride not found');
  }

  const fare = rideResult[0].fare;
  
  const result = await query<Payment>(
    `INSERT INTO payments (ride_id, amount, payment_method, idempotency_key)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [data.ride_id, fare, data.payment_method, data.idempotency_key || null]
  );

  return result[0];
};

export const processPayment = async (paymentId: string): Promise<Payment> => {
  const payment = await getPaymentById(paymentId);
  if (!payment) {
    throw new Error('Payment not found');
  }

  if (payment.status !== 'pending') {
    return payment;
  }

  await updatePaymentStatus(paymentId, 'processing');

  await new Promise(resolve => setTimeout(resolve, 500));

  const isSuccess = Math.random() > 0.05;
  const newStatus: PaymentStatus = isSuccess ? 'completed' : 'failed';
  
  const pspTransactionId = isSuccess ? `txn_${Date.now()}_${Math.random().toString(36).substring(7)}` : null;
  const pspResponse = {
    success: isSuccess,
    transactionId: pspTransactionId,
    timestamp: new Date().toISOString(),
    gateway: 'mock_psp'
  };

  const result = await transaction<Payment>(async (client) => {
    const paymentUpdate = await client.query<Payment>(
      `UPDATE payments 
       SET status = $1, psp_transaction_id = $2, psp_response = $3
       WHERE id = $4
       RETURNING *`,
      [newStatus, pspTransactionId, JSON.stringify(pspResponse), paymentId]
    );

    if (isSuccess) {
      await client.query(
        `UPDATE rides SET status = 'completed', payment_status = 'completed', payment_id = $1 WHERE id = $2`,
        [paymentId, payment.ride_id]
      );
    } else {
      await client.query(
        `UPDATE rides SET status = 'payment_failed', payment_status = 'failed', payment_id = $1 WHERE id = $2`,
        [paymentId, payment.ride_id]
      );
    }

    return paymentUpdate.rows[0];
  });

  return result;
};

export const getPaymentById = async (paymentId: string): Promise<Payment | null> => {
  const result = await query<Payment>('SELECT * FROM payments WHERE id = $1', [paymentId]);
  return result[0] || null;
};

export const getPaymentByRideId = async (rideId: string): Promise<Payment | null> => {
  const result = await query<Payment>('SELECT * FROM payments WHERE ride_id = $1', [rideId]);
  return result[0] || null;
};

export const updatePaymentStatus = async (paymentId: string, status: PaymentStatus): Promise<Payment | null> => {
  const result = await query<Payment>(
    'UPDATE payments SET status = $1 WHERE id = $2 RETURNING *',
    [status, paymentId]
  );
  return result[0] || null;
};

export const refundPayment = async (paymentId: string): Promise<Payment | null> => {
  const payment = await getPaymentById(paymentId);
  if (!payment || payment.status !== 'completed') {
    return null;
  }

  const result = await transaction<Payment>(async (client) => {
    const paymentUpdate = await client.query<Payment>(
      `UPDATE payments SET status = 'refunded' WHERE id = $1 RETURNING *`,
      [paymentId]
    );

    await client.query(
      `UPDATE rides SET payment_status = 'refunded' WHERE id = $1`,
      [payment.ride_id]
    );

    return paymentUpdate.rows[0];
  });

  return result;
};
