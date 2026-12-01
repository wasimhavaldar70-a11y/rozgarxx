/**
 * Centralized SMS OTP Registration Toggle
 *
 * Pre-launch Demo Mode:
 * Temporarily pauses mandatory 6-digit MSG91 SMS OTP verification so Student
 * (including ₹199 activation checkout) and Employer sign-up flows can be
 * demonstrated cleanly before main-domain & production MSG91 activation.
 *
 * BEFORE FINAL LAUNCH / CONNECTING MAIN DOMAIN:
 * 1. Set `NEXT_PUBLIC_DISABLE_OTP_VERIFICATION="false"` (and `DISABLE_OTP_VERIFICATION="false"`)
 *    in your production environment variables, OR change
 *    `DEFAULT_DISABLE_OTP_FOR_PRELAUNCH_DEMO` to `false` below.
 * 2. Ensure `MSG91_AUTH_KEY` and `MSG91_OTP_TEMPLATE_ID` are active on the domain.
 */
export const DEFAULT_DISABLE_OTP_FOR_PRELAUNCH_DEMO = true;

export function isOtpVerificationDisabled(): boolean {
  const isNodeTest =
    process.env.NODE_ENV === 'test' ||
    (typeof process !== 'undefined' && Boolean(process.env?.NODE_TEST_CONTEXT));

  if (isNodeTest) {
    return typeof process !== 'undefined' && process.env?.FORCE_DISABLE_OTP_IN_TEST === 'true';
  }

  const clientFlag = process.env.NEXT_PUBLIC_DISABLE_OTP_VERIFICATION;
  const serverFlag =
    typeof window === 'undefined' && typeof process !== 'undefined'
      ? process.env?.DISABLE_OTP_VERIFICATION
      : undefined;

  if (clientFlag === 'false' || serverFlag === 'false') {
    return false;
  }
  if (clientFlag === 'true' || serverFlag === 'true') {
    return true;
  }

  return DEFAULT_DISABLE_OTP_FOR_PRELAUNCH_DEMO;
}
