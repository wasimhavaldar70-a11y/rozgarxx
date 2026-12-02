import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod/v3';
import { requireAuthenticatedUser } from '@/src/lib/adminAuth';
import { getSupabaseAdmin } from '@/src/lib/otpServer';
import { checkRateLimit } from '@/src/lib/rateLimit';
import { safeErrorResponse } from '@/src/lib/safeError';
import { validatePayload } from '@/src/lib/validation';
import { getCreditTool, runAtsCheck } from '@/src/lib/credits';
import { CreditError, generateWithGemini, refundSpend, spendCredits } from '@/src/lib/creditsServer';

const ToolRequestSchema = z.object({
  toolId: z.enum(['ats_check', 'resume_review', 'resume_translate', 'mock_interview']),
  requestId: z.string().min(8).max(64).regex(/^[A-Za-z0-9_-]+$/),
  resumeText: z.string().trim().min(30, 'Add a bit more detail to your resume text first.').max(8000),
  jobText: z.string().trim().max(6000).optional(),
  role: z.string().trim().max(120).optional(),
  language: z.enum(['mr', 'hi']).optional()
});

const GUARD =
  'Use only the information given. Do not invent employers, dates, numbers or qualifications. ' +
  'Write plain text with short headings and "-" bullet points. No markdown tables, no bold markers.';

function buildPrompt(toolId: string, d: z.infer<typeof ToolRequestSchema>): string {
  switch (toolId) {
    case 'resume_review':
      return [
        'You are a friendly career coach helping a job seeker in Maharashtra, India, improve their resume.',
        GUARD,
        'Give: "What works" (2-3 bullets), "Improve these" (5-7 specific, practical bullets that say exactly what to add or change),',
        'and "Rewritten summary" (a 2-3 line professional summary based only on the facts below).',
        d.role ? `Target role: ${d.role}` : '',
        'Resume:',
        d.resumeText
      ].join('\n');
    case 'resume_translate': {
      const lang = d.language === 'hi' ? 'Hindi (Devanagari script)' : 'Marathi (Devanagari script)';
      return [
        `Translate the resume below into simple, professional ${lang} suitable for employers in Maharashtra.`,
        'Keep names, company names, numbers, dates, email and phone exactly as they are. Keep the same section order.',
        'Return only the translation.',
        'Resume:',
        d.resumeText
      ].join('\n');
    }
    case 'mock_interview':
      return [
        'You are an experienced HR interviewer for companies in Maharashtra, India.',
        GUARD,
        `Create 8 likely interview questions for this candidate${d.role ? ` applying as "${d.role}"` : ''}.`,
        'Mix: 2 about themselves, 4 role or skill questions, 2 about workplace situations.',
        'For each: the question, then "Tip:" with 1-2 lines on how to answer using their own background.',
        d.jobText ? `Job description:\n${d.jobText}` : '',
        'Candidate resume:',
        d.resumeText
      ].join('\n');
    default:
      return '';
  }
}

/**
 * POST /api/credits/tools
 * Spends credits, runs the tool, and refunds automatically if the tool fails.
 * Credits are only ever used for these tools: never for applying or HR chat.
 */
export async function POST(req: NextRequest) {
  try {
    const { user, errorResponse } = await requireAuthenticatedUser(req);
    if (!user || errorResponse) return errorResponse!;

    const rateLimit = await checkRateLimit(req, {
      action: 'credits_tool_run',
      maxAttempts: 20,
      windowSeconds: 3600,
      identifier: user.id
    });
    if (!rateLimit.allowed && rateLimit.response) return rateLimit.response;

    const parsed = validatePayload(ToolRequestSchema, await req.json().catch(() => ({})));
    if (!parsed.success) return parsed.response;
    const input = parsed.data;

    if (input.toolId === 'ats_check' && (!input.jobText || input.jobText.length < 20)) {
      return NextResponse.json({ success: false, error: 'Pick a job or paste a job description to compare against.' }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if ((profile?.role || 'candidate') !== 'candidate') {
      return NextResponse.json({ success: false, error: 'Credits are available for job seeker accounts only.' }, { status: 403 });
    }
    const { data: cand } = await admin.from('candidates').select('id, is_suspended').eq('profile_id', user.id).maybeSingle();
    if (cand?.is_suspended) {
      return NextResponse.json({ success: false, error: 'Your account is suspended. Please contact support.' }, { status: 403 });
    }

    const tool = getCreditTool(input.toolId)!;
    const spendRef = `${tool.id}:${input.requestId}`;

    let balance: number;
    try {
      balance = await spendCredits(admin, {
        userId: user.id,
        amount: tool.cost,
        reason: tool.name,
        ref: spendRef,
        meta: { toolId: tool.id }
      });
    } catch (err) {
      if (err instanceof CreditError) {
        const status = err.code === 'INSUFFICIENT_CREDITS' ? 402 : err.code === 'DUPLICATE_SPEND' ? 409 : err.code === 'NOT_CONFIGURED' ? 503 : 500;
        const message =
          err.code === 'INSUFFICIENT_CREDITS'
            ? `You need ${tool.cost} credits for this tool.`
            : err.code === 'NOT_CONFIGURED'
              ? 'Credits are being set up. Please try again later.'
              : err.message;
        return NextResponse.json({ success: false, error: message, code: err.code }, { status });
      }
      throw err;
    }

    try {
      if (tool.id === 'ats_check') {
        const result = runAtsCheck(input.resumeText, input.jobText || '');
        return NextResponse.json({ success: true, toolId: tool.id, result, balance });
      }
      const text = await generateWithGemini(buildPrompt(tool.id, input), { maxTokens: tool.id === 'mock_interview' ? 1800 : 1400 });
      return NextResponse.json({ success: true, toolId: tool.id, result: { text }, balance });
    } catch (toolErr) {
      // The tool failed: give the credits back so the candidate never pays for nothing.
      await refundSpend(admin, { userId: user.id, amount: tool.cost, spendRef, reason: `Refund: ${tool.name}` }).catch(() => {});
      console.error('[credits] tool failed, refunded', tool.id, toolErr instanceof Error ? toolErr.message : toolErr);
      return NextResponse.json(
        { success: false, error: 'The tool could not finish right now. Your credits have been refunded.', refunded: true, balance: balance + tool.cost },
        { status: 502 }
      );
    }
  } catch (error) {
    return safeErrorResponse({ context: 'credits_tool', internalError: error, userMessage: 'Could not run this tool.', status: 500 });
  }
}
