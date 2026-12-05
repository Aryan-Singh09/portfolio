// Razorpay payments for the client area (a Supabase Edge Function).
//
// The browser never sees your Razorpay secret and never decides whether
// something is paid. This function:
//   action "order"  creates a Razorpay order for a payment the signed-in
//                   person is allowed to see, using the amount from the database
//   action "verify" checks the signature Razorpay's checkout returns, then asks
//                   Razorpay's own API whether the money was captured
//   webhook         (Razorpay calls this directly) marks payments paid even if
//                   the client closed the tab straight after paying
//
// Secrets to set in Supabase (Edge Functions → Secrets), never in the site:
//   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
// Deploy with JWT verification OFF (the function checks sign-ins itself,
// and Razorpay's webhook has no Supabase sign-in). See README → Payments.

import { createClient } from 'npm:@supabase/supabase-js@2';

const KEY_ID = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
const KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';
const WEBHOOK_SECRET = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? '';
const SB_URL = Deno.env.get('SUPABASE_URL') ?? '';

// Supabase provides both the new keys (as JSON) and, on older projects, the legacy ones.
function supabaseKey(jsonVar: string, legacyVar: string): string {
  try {
    const all = JSON.parse(Deno.env.get(jsonVar) ?? '{}');
    if (all && typeof all.default === 'string') return all.default;
  } catch { /* not set on this project */ }
  return Deno.env.get(legacyVar) ?? '';
}
const SECRET_KEY = supabaseKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY');
const PUBLIC_KEY = supabaseKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY');

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(SB_URL, SECRET_KEY, noSession); // bypasses row-level security: server use only

// ---------- Razorpay REST API ----------
async function razorpay(path: string, init: RequestInit = {}) {
  const res = await fetch('https://api.razorpay.com/v1' + path, {
    ...init,
    headers: {
      Authorization: 'Basic ' + btoa(`${KEY_ID}:${KEY_SECRET}`),
      'Content-Type': 'application/json',
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.description || `Razorpay answered ${res.status}`);
  return data;
}

// ---------- signatures ----------
const enc = new TextEncoder();
async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
  return [...sig].map(b => b.toString(16).padStart(2, '0')).join('');
}
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------- who is calling ----------
// Returns a database client that acts as the signed-in person, so the
// row-level security rules in schema.sql decide what they can see.
async function caller(req: Request) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token || token.startsWith('sb_')) return null; // a site key, not a sign-in
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return null;
  const asUser = createClient(SB_URL, PUBLIC_KEY, { ...noSession, global: { headers: { Authorization: `Bearer ${token}` } } });
  return { user: data.user, db: asUser };
}

// ---------- mark a payment paid, trusting only Razorpay's API ----------
async function settle(razorpayPaymentId: string) {
  let pay = await razorpay(`/payments/${encodeURIComponent(razorpayPaymentId)}`);
  if (!pay.order_id) throw new Error('This payment is not linked to an order.');
  const order = await razorpay(`/orders/${encodeURIComponent(pay.order_id)}`);
  const rowId = Number(order?.notes?.payment_id);
  if (!rowId) throw new Error('This order was not created by this site.');

  if (pay.status === 'authorized') { // capture it if the account is set to capture manually
    pay = await razorpay(`/payments/${encodeURIComponent(pay.id)}/capture`, {
      method: 'POST',
      body: JSON.stringify({ amount: pay.amount, currency: pay.currency }),
    });
  }
  if (pay.status !== 'captured') return { rowId, paid: false, status: String(pay.status) };

  const { data: rows, error } = await db.from('payments')
    .update({
      status: 'paid',
      method: pay.method ?? null,
      razorpay_order_id: pay.order_id,
      razorpay_payment_id: pay.id,
      amount_paid: pay.amount,
    })
    .eq('id', rowId).neq('status', 'paid')
    .select('id');
  if (error) {
    if (error.code === '23505') return { rowId, paid: true, status: 'captured' }; // already recorded
    throw error;
  }
  if (!rows?.length) {
    const { data: row } = await db.from('payments').select('razorpay_payment_id').eq('id', rowId).maybeSingle();
    if (row && row.razorpay_payment_id && row.razorpay_payment_id !== pay.id) {
      console.warn(`Payment ${rowId} was paid twice: ${row.razorpay_payment_id} and ${pay.id}. Refund one in Razorpay.`);
    }
  }
  return { rowId, paid: true, status: 'captured' };
}

// ---------- actions ----------
async function createOrder(req: Request, body: Record<string, unknown>) {
  const who = await caller(req);
  if (!who) return json({ error: 'Please sign in again.' }, 401);
  const id = Number(body.payment_id);
  if (!Number.isInteger(id) || id <= 0) return json({ error: 'Unknown payment.' }, 400);

  const { data: row, error } = await who.db.from('payments')
    .select('id, description, amount, status').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!row) return json({ error: 'Payment not found.' }, 404);
  if (row.status !== 'due') {
    return json({ error: row.status === 'paid' ? 'This is already paid. Thank you!' : 'This payment was cancelled.' }, 409);
  }

  const order = await razorpay('/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount: row.amount, // paise, from the database, never from the browser
      currency: 'INR',
      receipt: `payment-${row.id}-${Date.now()}`.slice(0, 40),
      notes: { payment_id: String(row.id) },
    }),
  });
  await db.from('payments').update({ razorpay_order_id: order.id }).eq('id', row.id).eq('status', 'due');

  return json({
    key_id: KEY_ID,
    order_id: order.id,
    amount: order.amount,
    currency: order.currency,
    description: row.description,
    test_mode: KEY_ID.startsWith('rzp_test_'),
  });
}

async function verify(req: Request, body: Record<string, unknown>) {
  const who = await caller(req);
  if (!who) return json({ error: 'Please sign in again.' }, 401);
  const orderId = String(body.razorpay_order_id ?? '');
  const paymentId = String(body.razorpay_payment_id ?? '');
  const signature = String(body.razorpay_signature ?? '');
  if (!orderId || !paymentId || !signature) return json({ error: 'Missing payment details.' }, 400);

  const expected = await hmacHex(KEY_SECRET, `${orderId}|${paymentId}`);
  if (!sameText(expected, signature)) return json({ error: 'The payment signature did not match.' }, 400);

  const result = await settle(paymentId);
  return json({ paid: result.paid, status: result.status });
}

async function webhook(req: Request, raw: string) {
  if (!WEBHOOK_SECRET) return json({ error: 'Webhook secret is not set.' }, 503);
  const expected = await hmacHex(WEBHOOK_SECRET, raw);
  if (!sameText(expected, req.headers.get('x-razorpay-signature') ?? '')) return json({ error: 'Bad signature.' }, 401);

  const event = JSON.parse(raw);
  const pay = event?.payload?.payment?.entity;
  if (['payment.captured', 'payment.authorized', 'order.paid'].includes(event?.event) && pay?.id) {
    await settle(pay.id);
  }
  return json({ ok: true });
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  if (!KEY_ID || !KEY_SECRET || !SB_URL || !SECRET_KEY || !PUBLIC_KEY) {
    return json({ error: 'Payments are not set up yet.' }, 503);
  }
  const raw = await req.text();
  try {
    if (req.headers.has('x-razorpay-signature')) return await webhook(req, raw);
    const body = JSON.parse(raw || '{}');
    if (body.action === 'order') return await createOrder(req, body);
    if (body.action === 'verify') return await verify(req, body);
    return json({ error: 'Unknown action.' }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: err instanceof Error ? err.message : 'Something went wrong.' }, 500);
  }
});
