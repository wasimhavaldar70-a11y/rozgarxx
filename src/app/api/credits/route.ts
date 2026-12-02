import { NextRequest, NextResponse } from 'next/server';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { safeErrorResponse } from '@/src/lib/safeError';
import { CREDIT_RULES, CREDIT_TOOLS, computeCreditBalance } from '@/src/lib/credits';
import { CreditError, ensureSignupBonus, getCreditBalance, listCreditLedger } from '@/src/lib/creditsServer';

/**
 * GET /api/credits
 * Returns the signed-in candidate's credit balance, recent history and the
 * tool catalog. Grants the one-time welcome credits on first visit.
 */
export async function GET(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const admin = getSupabaseAdmin();
    const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if ((profile?.role || 'candidate') !== 'candidate') {
      return NextResponse.json({ success: false, error: 'Credits are available for job seeker accounts only.' }, { status: 403 });
    }

    try {
      await ensureSignupBonus(admin, user.id);
      const [balance, ledger] = await Promise.all([getCreditBalance(admin, user.id), listCreditLedger(admin, user.id, 500)]);
      const { nextExpiry } = computeCreditBalance(ledger);
      return NextResponse.json({
        success: true,
        configured: true,
        balance,
        nextExpiry,
        ledger: ledger.slice(0, 25),
        tools: CREDIT_TOOLS,
        rules: CREDIT_RULES
      });
    } catch (err) {
      if (err instanceof CreditError && err.code === 'NOT_CONFIGURED') {
        return NextResponse.json({ success: true, configured: false, balance: 0, ledger: [], tools: CREDIT_TOOLS, rules: CREDIT_RULES });
      }
      throw err;
    }
  } catch (error) {
    return safeErrorResponse({ context: 'credits_get', internalError: error, userMessage: 'Could not load your credits.', status: 500 });
  }
}
