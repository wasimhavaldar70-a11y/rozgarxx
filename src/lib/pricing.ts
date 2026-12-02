/**
 * ROZGARX: Centralized optional Career Toolkit price (₹199 + 18% GST) and Receipt Helper
 */

export const STUDENT_BASE_FEE_INR = 199.0;
export const GST_RATE_PERCENT = 18;
export const STUDENT_GST_AMOUNT_INR = Number(((STUDENT_BASE_FEE_INR * GST_RATE_PERCENT) / 100).toFixed(2)); // 35.82
export const STUDENT_TOTAL_PAYABLE_INR = Number((STUDENT_BASE_FEE_INR + STUDENT_GST_AMOUNT_INR).toFixed(2)); // 234.82
export const STUDENT_TOTAL_PAISE = Math.round(STUDENT_TOTAL_PAYABLE_INR * 100); // 23482

export interface RegistrationFeeBreakdown {
  baseAmount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
  amountPaise: number;
  currency: 'INR';
  purpose: 'candidate_registration';
  label: string;
}

export function getStudentRegistrationFeeBreakdown(): RegistrationFeeBreakdown {
  return {
    baseAmount: STUDENT_BASE_FEE_INR,
    gstRate: GST_RATE_PERCENT,
    gstAmount: STUDENT_GST_AMOUNT_INR,
    totalAmount: STUDENT_TOTAL_PAYABLE_INR,
    amountPaise: STUDENT_TOTAL_PAISE,
    currency: 'INR',
    purpose: 'candidate_registration',
    label: 'RozgarX Verified Candidate Lifetime Access (Rs. 199 + 18% GST)'
  };
}

export function formatInr(amount: number): string {
  return `₹${Number(amount || 0).toFixed(2)}`;
}

export function generateReceiptNumber(paymentId?: string): string {
  const suffix = (paymentId || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(-8);
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const fallbackRand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `RZX-${stamp}-${suffix || fallbackRand}`;
}

/**
 * Formats a clean international WhatsApp phone string (India default +91 if 10 digits).
 */
export function formatWhatsAppNumber(rawPhone?: string | null): {
  waDigits: string;
  displayPhone: string;
  isValid: boolean;
} {
  if (!rawPhone) {
    return { waDigits: '', displayPhone: '', isValid: false };
  }
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return {
      waDigits: `91${digits}`,
      displayPhone: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
      isValid: true
    };
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    const clean = digits.slice(1);
    return {
      waDigits: `91${clean}`,
      displayPhone: `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`,
      isValid: true
    };
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    const clean = digits.slice(2);
    return {
      waDigits: digits,
      displayPhone: `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`,
      isValid: true
    };
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return {
      waDigits: digits,
      displayPhone: `+${digits}`,
      isValid: true
    };
  }
  return { waDigits: '', displayPhone: '', isValid: false };
}
