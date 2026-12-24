import 'dotenv/config';

const baseUrl = 'https://sandbox.sslcommerz.com';

type SessionResponse = {
  status?: string;
  failedreason?: string;
  sessionkey?: string;
  GatewayPageURL?: string;
};

type ValidationResponse = {
  status: string;
  tran_id?: string;
  val_id?: string;
  amount?: string | number;
  currency?: string;
  currency_type?: string;
  risk_level?: string | number;
};

type QueryResponse = {
  APIConnect?: string;
  element?: ValidationResponse[];
};

type SessionStatus = ValidationResponse & {
  APIConnect?: string;
  sessionkey?: string;
};

// SSLCommerz Configuration
export function sslConfig() {
  const storeId = process.env.SSL_STORE_ID;
  const storePassword = process.env.SSL_STORE_PASSWORD;
  const serverUrl = process.env.SERVER_URL;
  const clientUrl = process.env.CLIENT_URL;

  if (
    !storeId ||
    !storePassword ||
    !serverUrl ||
    !clientUrl
  ) {
    throw new Error(
      'SSLCommerz configuration is missing'
    );
  }

  return {
    storeId,
    storePassword,
    serverUrl: new URL(serverUrl).origin,
    clientUrl: new URL(clientUrl).origin,
  };
}

// Create Payment Session
export async function startSSLSession(
  data: Record<string, string>
) {
  const { storeId, storePassword } = sslConfig();

  const response = await fetch(
    baseUrl + '/gwprocess/v4/api.php',
    {
      method: 'POST',

      body: new URLSearchParams({
        ...data,
        store_id: storeId,
        store_passwd: storePassword,
      }),

      signal: AbortSignal.timeout(30000),

      redirect: 'error',
    }
  );

  if (!response.ok) {
    throw new Error('Gateway connection failed');
  }

  const result =
    (await response.json()) as SessionResponse;

  if (
    result.status === 'FAILED' &&
    process.env.NODE_ENV !== 'production'
  ) {
    const reason =
      typeof result.failedreason === 'string'
        ? result.failedreason.trim()
        : '';

    const message = (reason || 'No reason provided')
      .replaceAll(storePassword, '[hidden]')
      .replaceAll(storeId, '[hidden]')
      .replace(/[\r\n]+/g, ' ')
      .slice(0, 250);

    console.error('SSLCommerz checkout failed:', message);
  }

  return result;
}

// Common SSLCommerz GET Request
async function sslGet<T>(
  path: string,
  data: Record<string, string>
) {
  const { storeId, storePassword } = sslConfig();

  const params = new URLSearchParams({
    ...data,
    store_id: storeId,
    store_passwd: storePassword,
    format: 'json',
  });

  const response = await fetch(
    baseUrl + path + '?' + params,
    {
      signal: AbortSignal.timeout(30000),
      redirect: 'error',
    }
  );

  if (!response.ok) {
    throw new Error('Gateway verification unavailable');
  }

  return (await response.json()) as T;
}

// Verify Payment by Validation ID
export function validateSSLPayment(valId: string) {
  return sslGet<ValidationResponse>(
    '/validator/api/validationserverAPI.php',
    {
      val_id: valId,
    }
  );
}

// Query Payment by Transaction ID
export function querySSLPayment(
  transactionId: string
) {
  return sslGet<QueryResponse>(
    '/validator/api/merchantTransIDvalidationAPI.php',
    {
      tran_id: transactionId,
    }
  );
}

// Query Payment by Session Key
export function querySSLSession(sessionKey: string) {
  return sslGet<SessionStatus>(
    '/validator/api/merchantTransIDvalidationAPI.php',
    {
      sessionkey: sessionKey,
    }
  );
}