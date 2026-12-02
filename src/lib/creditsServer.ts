/**
 * Server-only helpers for RozgarX Credits. All writes go through the
 * SECURITY DEFINER functions from migration 013 using the service role.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { CREDIT_VALIDITY_DAYS, SIGNUP_BONUS_CREDITS, TOOLKIT_CREDITS, type CreditLedgerEntry } from './credits';

export class CreditError extends Error {
  code: 'INSUFFICIENT_CREDITS' | 'DUPLICATE_SPEND' | 'NOT_CONFIGURED' | 'UNKNOWN';
  constructor(code: CreditError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

function isMissingFunctionOrTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42883' ||
    err.code === '42P01' ||
    err.code === 'PGRST202' ||
    /candidate_credit|could not find the function/i.test(err.message || '')
  );
}

export async function getCreditBalance(admin: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await admin.rpc('candidate_credit_balance', { p_user: userId });
  if (error) {
    if (isMissingFunctionOrTable(error)) throw new CreditError('NOT_CONFIGURED', 'Credits are not set up yet.');
    throw new CreditError('UNKNOWN', error.message);
  }
  return Number(data ?? 0);
}

export async function grantCredits(
  admin: SupabaseClient,
  params: { userId: string; amount: number; reason: string; ref: string; expiresAt?: string | null; kind?: 'grant' | 'refund'; meta?: Record<string, unknown> }
): Promise<boolean> {
  const { data, error } = await admin.rpc('grant_candidate_credits', {
    p_user: params.userId,
    p_amount: params.amount,
    p_reason: params.reason,
    p_ref: params.ref,
    p_expires_at: params.expiresAt ?? null,
    p_kind: params.kind ?? 'grant',
    p_meta: params.meta ?? {}
  });
  if (error) {
    if (isMissingFunctionOrTable(error)) throw new CreditError('NOT_CONFIGURED', 'Credits are not set up yet.');
    throw new CreditError('UNKNOWN', error.message);
  }
  return Boolean(data);
}

export async function spendCredits(
  admin: SupabaseClient,
  params: { userId: string; amount: number; reason: string; ref: string; meta?: Record<string, unknown> }
): Promise<number> {
  const { data, error } = await admin.rpc('spend_candidate_credits', {
    p_user: params.userId,
    p_amount: params.amount,
    p_reason: params.reason,
    p_ref: params.ref,
    p_meta: params.meta ?? {}
  });
  if (error) {
    if (/INSUFFICIENT_CREDITS/.test(error.message)) throw new CreditError('INSUFFICIENT_CREDITS', 'Not enough credits.');
    if (/DUPLICATE_SPEND/.test(error.message)) throw new CreditError('DUPLICATE_SPEND', 'This request was already processed.');
    if (isMissingFunctionOrTable(error)) throw new CreditError('NOT_CONFIGURED', 'Credits are not set up yet.');
    throw new CreditError('UNKNOWN', error.message);
  }
  return Number(data ?? 0);
}

export async function refundSpend(admin: SupabaseClient, params: { userId: string; amount: number; spendRef: string; reason: string }) {
  return grantCredits(admin, {
    userId: params.userId,
    amount: params.amount,
    reason: params.reason,
    ref: params.spendRef,
    kind: 'refund',
    expiresAt: new Date(Date.now() + CREDIT_VALIDITY_DAYS * 86400000).toISOString()
  });
}

/** Free welcome credits, granted once per account (idempotent). */
export async function ensureSignupBonus(admin: SupabaseClient, userId: string) {
  return grantCredits(admin, { userId, amount: SIGNUP_BONUS_CREDITS, reason: 'Welcome credits', ref: 'signup_bonus' });
}

/**
 * Credits included with the Career Toolkit. Idempotent per order id, so the
 * payment-verify route and the Razorpay webhook can both call it safely.
 * Never throws: a credits problem must not break payment activation.
 */
export async function grantToolkitCredits(admin: SupabaseClient, userId: string | null | undefined, orderId: string) {
  if (!userId || !orderId) return false;
  try {
    return await grantCredits(admin, {
      userId,
      amount: TOOLKIT_CREDITS,
      reason: 'Career Toolkit credits',
      ref: `toolkit:${orderId}`,
      expiresAt: new Date(Date.now() + CREDIT_VALIDITY_DAYS * 86400000).toISOString(),
      meta: { orderId }
    });
  } catch (err) {
    console.error('[credits] toolkit grant failed', err instanceof Error ? err.message : err);
    return false;
  }
}

export async function listCreditLedger(admin: SupabaseClient, userId: string, limit = 50): Promise<CreditLedgerEntry[]> {
  const { data, error } = await admin
    .from('candidate_credit_ledger')
    .select('id, delta, kind, reason, ref, expires_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    if (isMissingFunctionOrTable(error)) throw new CreditError('NOT_CONFIGURED', 'Credits are not set up yet.');
    throw new CreditError('UNKNOWN', error.message);
  }
  return (data || []).map(r => ({
    id: r.id,
    delta: r.delta,
    kind: r.kind,
    reason: r.reason,
    ref: r.ref,
    expiresAt: r.expires_at,
    createdAt: r.created_at
  }));
}

/* -------------------------------------------------------------------------- */
/* Gemini (Google AI) text generation for AI tools                            */
/* -------------------------------------------------------------------------- */
export async function generateWithGemini(prompt: string, opts: { maxTokens?: number } = {}): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) throw new Error('AI tools are not configured on this server.');
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: opts.maxTokens ?? 1400 }
      }),
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`AI service returned ${res.status}`);
    const json = await res.json();
    const text: string = (json?.candidates?.[0]?.content?.parts || [])
      .map((p: { text?: string }) => p.text || '')
      .join('')
      .trim();
    if (!text) throw new Error('AI service returned an empty answer.');
    return text;
  } finally {
    clearTimeout(timer);
  }
}
