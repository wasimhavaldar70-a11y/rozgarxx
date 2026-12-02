'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  User,
  Building2,
  ShieldCheck,
  Mail,
  Lock,
  Phone,
  CheckCircle2,
  RotateCcw,
  KeyRound,
  Smartphone,
  AlertCircle,
  ArrowRight,
  ShieldAlert,
  MapPin
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { MAHARASHTRA_DISTRICTS } from '../../data/maharashtra';
import { JOB_CATEGORIES } from '../../data/categories';
import {
  otpService,
  normalizeIndianMobile
} from '../../services/otpService';
import { isOtpVerificationDisabled } from '../../lib/otpConfig';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { db } from '../../services/db';
import { useModalBehavior } from '../common/MobileDrawer';
import { RazorpayCheckoutModal } from '../common/RazorpayCheckoutModal';
import {
  STUDENT_BASE_FEE_INR,
  GST_RATE_PERCENT,
  STUDENT_GST_AMOUNT_INR,
  STUDENT_TOTAL_PAYABLE_INR,
  formatInr
} from '../../lib/pricing';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register_candidate' | 'register_employer';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login'
}) => {
  const { loginAs, registerCandidate, registerEmployer, refreshCandidateProfile } = useAuth();
  const otpDisabled = isOtpVerificationDisabled();
  const defaultRegStep: 1 | 2 | 3 | 4 = otpDisabled ? 3 : 1;

  const [mode, setMode] = useState<'login' | 'register_candidate' | 'register_employer' | 'reset_password'>(initialMode);
  const [selectedRole, setSelectedRole] = useState<UserRole>('candidate');

  // Multi-step Registration State: 1 = Enter Phone, 2 = Enter OTP, 3 = Complete Profile, 4 = Fee Checkout
  const [regStep, setRegStep] = useState<1 | 2 | 3 | 4>(defaultRegStep);
  const [showRazorpayModal, setShowRazorpayModal] = useState<boolean>(false);

  // Form Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [district, setDistrict] = useState('Pune');
  const [city, setCity] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('IT & Software');

  // Legal, Age & Consent State (India DPDP Act 2023 & GDPR Compliant)
  const [confirmAdult, setConfirmAdult] = useState<boolean>(false);
  const [agreeTerms, setAgreeTerms] = useState<boolean>(false);

  // OTP Verification State
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [challengeId, setChallengeId] = useState<string>('');
  const [approvalToken, setApprovalToken] = useState<string>('');
  const [verifiedPhone, setVerifiedPhone] = useState<string>('');
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');

  // Refs for 6-digit OTP input boxes
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Reset form when modal opens or mode changes
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setRegStep(otpDisabled ? 3 : 1);
      setErrorMessage('');
      setSuccessMessage('');
      setOtpDigits(['', '', '', '', '', '']);
      setApprovalToken('');
      setVerifiedPhone('');
      setConfirmAdult(false);
      setAgreeTerms(false);
    }
}, [isOpen, initialMode, otpDisabled]);

// Resend cooldown timer countdown
useEffect(() => {
  let timer: any;
  if (resendCooldown > 0) {
    timer = setInterval(() => {
      setResendCooldown(prev => Math.max(0, prev - 1));
    }, 1000);
  }
  return () => clearInterval(timer);
}, [resendCooldown]);

useModalBehavior(isOpen, onClose);

if (!isOpen) return null;

// -------------------------------------------------------------
// STEP 1: Send Registration OTP via MSG91
// -------------------------------------------------------------
const handleSendOtp = async (role: 'candidate' | 'employer') => {
  setErrorMessage('');
  setSuccessMessage('');

  if (!mobile.trim()) {
    setErrorMessage('Please enter your 10-digit mobile number');
    return;
  }

  if (role === 'candidate' && !fullName.trim()) {
    setErrorMessage('Please enter your full name');
    return;
  }

  if (role === 'employer' && !fullName.trim()) {
    setErrorMessage('Please enter the contact person name');
    return;
  }

  const norm = normalizeIndianMobile(mobile);
  if (!norm.isValid) {
    setErrorMessage(norm.error || 'Invalid Indian mobile number');
    return;
  }

  setIsLoading(true);
  try {
    const res = await otpService.sendRegistrationOtp(mobile, role);
    if (res.success && res.challengeId) {
      setChallengeId(res.challengeId);
      setVerifiedPhone(norm.displayFormat);
      setSuccessMessage(res.message);
      setResendCooldown(res.resendCooldownSeconds || 60);
      setRegStep(2);
      // Auto-focus first OTP input after small delay
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 150);
    } else {
      setErrorMessage(res.error || 'Failed to dispatch SMS OTP. Please try again.');
    }
  } catch (err: any) {
    setErrorMessage(err.message || 'Network error while requesting OTP');
  } finally {
    setIsLoading(false);
  }
};

// -------------------------------------------------------------
// STEP 2: Verify 6-digit OTP
// -------------------------------------------------------------
const handleVerifyOtp = async (role: 'candidate' | 'employer') => {
  setErrorMessage('');
  setSuccessMessage('');

  const fullOtp = otpDigits.join('').trim();
  if (fullOtp.length !== 6 || !/^\d{6}$/.test(fullOtp)) {
    setErrorMessage('Please enter the complete 6-digit OTP received via SMS');
    return;
  }

  setIsLoading(true);
  try {
    const res = await otpService.verifyRegistrationOtp(challengeId, mobile, fullOtp, role);
    if (res.success && res.approvalToken) {
      setApprovalToken(res.approvalToken);
      setVerifiedPhone(res.displayMobile || res.verifiedMobile || mobile);
      setSuccessMessage(res.message);
      // Advance to Step 3 (final profile details)
      setTimeout(() => {
        setRegStep(3);
        setSuccessMessage('');
      }, 800);
    } else {
      setErrorMessage(res.error || 'Invalid or expired OTP. Please check and retry.');
    }
  } catch (err: any) {
    setErrorMessage(err.message || 'Verification failed. Please try again.');
  } finally {
    setIsLoading(false);
  }
};

// -------------------------------------------------------------
// Resend OTP Handler
// -------------------------------------------------------------
const handleResendOtp = async (role: 'candidate' | 'employer') => {
  if (resendCooldown > 0) return;
  setErrorMessage('');
  setSuccessMessage('');
  setIsLoading(true);

  try {
    const res = challengeId
      ? await otpService.resendRegistrationOtp(challengeId, mobile, role)
      : await otpService.sendRegistrationOtp(mobile, role);
    if (res.success && res.challengeId) {
      setChallengeId(res.challengeId);
      setResendCooldown(res.resendCooldownSeconds || 60);
      setSuccessMessage('Fresh 6-digit OTP dispatched to ' + verifiedPhone);
      setOtpDigits(['', '', '', '', '', '']);
      otpInputRefs.current[0]?.focus();
    } else {
      setErrorMessage(res.error || 'Failed to resend OTP');
    }
  } catch (err: any) {
    setErrorMessage(err.message || 'Failed to resend OTP');
  } finally {
    setIsLoading(false);
  }
};

// Handle OTP digit box change
const handleOtpDigitChange = (index: number, value: string) => {
  const digit = value.replace(/\D/g, '').slice(-1);
  const updated = [...otpDigits];
  updated[index] = digit;
  setOtpDigits(updated);

  // Auto-advance focus to next input
  if (digit && index < 5) {
    otpInputRefs.current[index + 1]?.focus();
  }
};

// Handle OTP backspace and arrow navigation
const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'Backspace') {
    if (!otpDigits[index] && index > 0) {
      const updated = [...otpDigits];
      updated[index - 1] = '';
      setOtpDigits(updated);
      otpInputRefs.current[index - 1]?.focus();
    } else {
      const updated = [...otpDigits];
      updated[index] = '';
      setOtpDigits(updated);
    }
  } else if (e.key === 'ArrowLeft' && index > 0) {
    otpInputRefs.current[index - 1]?.focus();
  } else if (e.key === 'ArrowRight' && index < 5) {
    otpInputRefs.current[index + 1]?.focus();
  }
};

// Handle Paste event for 6-digit code
const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
  e.preventDefault();
  const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
  if (!pasted) return;

  const updated = [...otpDigits];
  for (let i = 0; i < 6; i++) {
    updated[i] = pasted[i] || '';
  }
  setOtpDigits(updated);

  const nextIndex = Math.min(pasted.length, 5);
  otpInputRefs.current[nextIndex]?.focus();
};

// -------------------------------------------------------------
// STEP 3: Complete Candidate Registration with Approval Token
// -------------------------------------------------------------
const handleCompleteCandidateRegister = async (e: React.FormEvent) => {
  e.preventDefault();
  setErrorMessage('');

  if (!otpDisabled && !approvalToken) {
    setErrorMessage('Mobile verification approval token missing. Please verify your mobile number again.');
    setRegStep(1);
    return;
  }

    const mobileCheck = normalizeIndianMobile(mobile);
    if (!mobileCheck.isValid) {
      setErrorMessage(mobileCheck.error || 'Please enter a valid 10-digit Indian mobile number');
      return;
    }

    if (!fullName || !email || !password || !district) {
      setErrorMessage('Please fill in all required registration fields');
      return;
    }

    if (!confirmAdult) {
      setErrorMessage('You must confirm you are at least 18 years of age to register (India DPDP Act 2023).');
      return;
    }

    if (!agreeTerms) {
      setErrorMessage('You must agree to the Terms & Conditions and Privacy Policy to create an account.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long for security');
      return;
    }

    setIsLoading(true);
    try {
      const res = await otpService.completeRegistration({
        role: 'candidate',
        approvalToken: otpDisabled ? undefined : approvalToken,
        fullName,
        email,
        password,
        mobile,
        district,
        city: city || district,
        termsConsent: agreeTerms,
        ageConfirmed: confirmAdult
      });

      if (res.success) {
        const cleanEmail = email.trim().toLowerCase();
        let authUserId = res.userId;

        if (isSupabaseConfigured && supabase) {
          const { data: signInData } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password
          });
          if (signInData?.user?.id) {
            authUserId = signInData.user.id;
          }
        }

        // Register in client auth context (free account; Career Toolkit optional)
        registerCandidate({
          fullName,
          email: cleanEmail,
          mobile,
          district,
          city: city || district,
          registrationFeePaid: false
        });
        loginAs('candidate', cleanEmail, fullName, undefined, authUserId);
        setSuccessMessage(
          otpDisabled
            ? 'Your free account is ready! You can now see employer details and apply to jobs.'
            : 'Mobile verified & your free account is ready! You can now see employer details and apply to jobs.'
        );
        setRegStep(4);
      } else {
        setErrorMessage(res.error || 'Failed to complete registration');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error completing registration');
    } finally {
      setIsLoading(false);
    }
  };

  // -------------------------------------------------------------
  // STEP 3: Complete Employer Registration with Approval Token
  // -------------------------------------------------------------
  const handleCompleteEmployerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!otpDisabled && !approvalToken) {
      setErrorMessage('Mobile verification approval token missing. Please verify your mobile number again.');
      setRegStep(1);
      return;
    }

    const mobileCheck = normalizeIndianMobile(mobile);
    if (!mobileCheck.isValid) {
      setErrorMessage(mobileCheck.error || 'Please enter a valid 10-digit Indian mobile number');
      return;
    }

    if (!companyName || !fullName || !email || !password || !district) {
      setErrorMessage('Please fill in all required company details');
      return;
    }

    if (!confirmAdult) {
      setErrorMessage('You must confirm you are at least 18 years of age to register an employer account.');
      return;
    }

    if (!agreeTerms) {
      setErrorMessage('You must agree to the Terms & Conditions and Privacy Policy.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long for security');
      return;
    }

    setIsLoading(true);
    try {
      const res = await otpService.completeRegistration({
        role: 'employer',
        approvalToken: otpDisabled ? undefined : approvalToken,
        contactPerson: fullName,
        companyName,
        email,
        password,
        mobile,
        district,
        city: city || district,
        industry
      });

      if (res.success) {
        const cleanEmail = email.trim().toLowerCase();
        let authUserId = res.userId;

        if (isSupabaseConfigured && supabase) {
          const { data: signInData } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password
          });
          if (signInData?.user?.id) {
            authUserId = signInData.user.id;
          }
        }

        registerEmployer({
          ownerName: fullName,
          companyName,
          email: cleanEmail,
          mobile,
          district,
          city: city || district,
          industry
        });
        loginAs('employer', cleanEmail, fullName, undefined, authUserId);
        setSuccessMessage(
          otpDisabled
            ? 'Employer registered! Your account is active and Company KYC review is Pending.'
            : 'Employer registered! Mobile verified. Company KYC review is Pending.'
        );
        setTimeout(() => {
          onClose();
        }, 900);
      } else {
        setErrorMessage(res.error || 'Failed to complete employer registration');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error completing registration');
    } finally {
      setIsLoading(false);
    }
  };

    // Standard Login submit (NO SMS OTP required for normal login)
    const handleLoginSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setErrorMessage('');
      if (!email || !password) {
        setErrorMessage('Please enter email and password');
        return;
      }

      const cleanEmail = email.trim().toLowerCase();

      if (isSupabaseConfigured && supabase) {
        setIsLoading(true);
        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password
          });

          if (error || !data.user) {
            setErrorMessage(error?.message || 'Invalid email or password');
            return;
          }

          // Retrieve real profile & role from Supabase
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, avatar_url, role')
            .eq('id', data.user.id)
            .maybeSingle();

          const role = (profile?.role || 'candidate') as UserRole;
          loginAs(role, cleanEmail, profile?.full_name, profile?.avatar_url, data.user.id);
          onClose();
          return;
        } catch (err: any) {
          setErrorMessage(err?.message || 'Sign in failed');
          return;
        } finally {
          setIsLoading(false);
        }
      } else {
        loginAs(selectedRole, cleanEmail);
        onClose();
      }
    };

    return (
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-neel/70 backdrop-blur-xs animate-backdrop-in"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Authentication modal"
          onClick={e => e.stopPropagation()}
          className="animate-modal-in relative w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-0 sm:my-8 max-h-[92dvh] sm:max-h-[90dvh] flex flex-col overscroll-contain"
        >

          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold text-slate-900 text-base sm:text-lg">
                  {mode === 'login' && 'Sign In to RozgarX'}
                  {mode === 'register_candidate' && 'Candidate Registration'}
                  {mode === 'register_employer' && 'Employer Registration'}
                  {mode === 'reset_password' && 'Reset Password'}
                </h3>
                {(mode === 'register_candidate' || mode === 'register_employer') && (
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0 ${
                      otpDisabled ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {otpDisabled ? 'Direct Sign Up' : 'SMS OTP'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {mode === 'login' && 'Access candidate portal, employer tools or admin.'}
                {mode === 'register_candidate' && 'Free job seeker account. Search, view employers and apply at no cost.'}
                {mode === 'register_employer' && 'Post vacancies and hire talent across 36 districts.'}
              </p>
            </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close authentication modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-xl hover:bg-slate-200/60 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Multi-Step Progress Stepper for Registration */}
            {(mode === 'register_candidate' || (!otpDisabled && mode === 'register_employer')) && (
              <div className="bg-slate-50 px-3 sm:px-5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-1 text-[11px] sm:text-xs overflow-x-auto no-scrollbar shrink-0">
                {!otpDisabled ? (
                  <>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[10px] shrink-0 ${
                          regStep >= 1 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        1
                      </div>
                      <span className={`${regStep === 1 ? 'font-semibold text-blue-900' : 'text-slate-500 hidden min-[370px]:inline'}`}>
                        Mobile
                      </span>
                    </div>
                    <div className="flex-1 min-w-[12px] h-px bg-slate-300" />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[10px] shrink-0 ${
                          regStep >= 2 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        2
                      </div>
                      <span className={`${regStep === 2 ? 'font-semibold text-blue-900' : 'text-slate-500 hidden min-[370px]:inline'}`}>
                        OTP Verify
                      </span>
                    </div>
                    <div className="flex-1 min-w-[12px] h-px bg-slate-300" />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[10px] shrink-0 ${
                          regStep >= 3 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        3
                      </div>
                      <span className={`${regStep === 3 ? 'font-semibold text-blue-900' : 'text-slate-500 hidden min-[370px]:inline'}`}>
                        Details
                      </span>
                    </div>
                    {mode === 'register_candidate' && (
                      <>
                        <div className="flex-1 min-w-[12px] h-px bg-slate-300" />
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[10px] shrink-0 ${
                              regStep >= 4 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            4
                          </div>
                          <span className={`${regStep === 4 ? 'font-semibold text-blue-900' : 'text-slate-500 hidden min-[370px]:inline'} whitespace-nowrap`}>
                            Optional Toolkit
                          </span>
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[10px] shrink-0 ${
                          regStep >= 3 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        1
                      </div>
                      <span className={`${regStep === 3 ? 'font-semibold text-blue-900' : 'text-slate-500'} whitespace-nowrap`}>
                        Student Account Details
                      </span>
                    </div>
                    <div className="flex-1 min-w-[16px] h-px bg-slate-300" />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center font-semibold text-[10px] shrink-0 ${
                          regStep >= 4 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        2
                      </div>
                      <span className={`${regStep === 4 ? 'font-semibold text-blue-900' : 'text-slate-500'} whitespace-nowrap`}>
                        Optional Toolkit
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="p-4 sm:p-6 overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6">
              {/* Alerts */}
              {errorMessage && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-700 text-xs rounded-lg flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-green-600 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* ============================================================== */}
              {/* LOGIN FORM (Standard Email/Password, No OTP Required on Login)  */}
              {/* ============================================================== */}
              {mode === 'login' && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Select Your Account Role
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedRole('candidate')}
                        className={`py-2.5 px-3 text-xs font-medium rounded-lg border flex flex-col items-center gap-1 transition-colors ${selectedRole === 'candidate'
                          ? 'border-blue-600 bg-blue-50/60 text-blue-700 font-semibold shadow-xs'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        <User className="w-4 h-4" />
                        Candidate
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedRole('employer')}
                        className={`py-2.5 px-3 text-xs font-medium rounded-lg border flex flex-col items-center gap-1 transition-colors ${selectedRole === 'employer'
                          ? 'border-blue-600 bg-blue-50/60 text-blue-700 font-semibold shadow-xs'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        <Building2 className="w-4 h-4" />
                        Employer
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder={
                          selectedRole === 'employer'
                            ? 'hr@company.com'
                            : 'candidate@example.com'
                        }
                        className="w-full pl-9 pr-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-slate-700">Password</label>
                      <button
                        type="button"
                        onClick={() => setMode('reset_password')}
                        className="text-xs text-blue-600 hover:underline py-1"
                      >
                        Forgot?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    Sign In
                  </button>

                  <div className="pt-2 text-center text-xs text-slate-600">
                    Don’t have an account yet?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register_candidate');
                        setRegStep(1);
                        setRegStep(defaultRegStep);
                      }}
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      Candidate Sign Up
                    </button>
                    {' · '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register_employer');
                        setRegStep(1);
                        setRegStep(defaultRegStep);
                      }}
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      Employer Sign Up
                    </button>
                  </div>
                </form>
              )}

              {/* ============================================================== */}
              {/* CANDIDATE REGISTRATION (3-Step SMS OTP Flow)                    */}
              {/* ============================================================== */}
              {mode === 'register_candidate' && (
                <div>
                  {/* STEP 1: Full Name & Mobile */}
                  {regStep === 1 && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={e => setFullName(e.target.value)}
                          placeholder="e.g. Ramesh Deshmukh"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Mobile Number (for SMS OTP verification) *
                        </label>
                        <div className="relative flex rounded-lg shadow-xs">
                          <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-slate-300 bg-slate-100 text-slate-600 text-xs font-medium">
                            🇮🇳 +91
                          </span>
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            value={mobile}
                            onChange={e => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            placeholder="9876543210"
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-r-lg focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 tabular-nums tracking-wider"
                          />
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          We will send a 6-digit OTP via MSG91 SMS gateway. Standard SMS charges do not apply (Free).
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isLoading || !mobile || mobile.length < 10 || !fullName}
                        onClick={() => handleSendOtp('candidate')}
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg shadow-xs transition-colors flex items-center justify-center gap-2"
                      >
                        {isLoading ? (
                          <span className="animate-spin text-base">◌</span>
                        ) : (
                          <>
                            <Smartphone className="w-4 h-4" />
                            Send SMS Verification Code
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>

                      <div className="text-center text-xs text-slate-600 pt-1">
                        Already registered?{' '}
                        <button
                          type="button"
                          onClick={() => setMode('login')}
                          className="text-blue-600 font-semibold hover:underline"
                        >
                          Sign In
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: 6-Digit OTP Verification */}
                  {regStep === 2 && (
                    <div className="space-y-4">
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-center">
                        <p className="text-xs text-blue-900 font-medium">
                          Enter the 6-digit OTP sent to:
                        </p>
                        <p className="text-sm font-semibold text-blue-900 tabular-nums mt-0.5">
                          {verifiedPhone || `+91 ${mobile}`}
                        </p>
                        <button
                          type="button"
                          onClick={() => setRegStep(1)}
                          className="text-[11px] text-blue-600 hover:underline mt-1 inline-block"
                        >
                          Change Mobile Number
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-2 text-center">
                          Enter 6-Digit Security Code
                        </label>
                        <div className="flex justify-center gap-1.5 sm:gap-2">
                          {otpDigits.map((digit, idx) => (
                            <input
                              key={idx}
                              ref={el => { otpInputRefs.current[idx] = el; }}
                              type="text"
                              inputMode="numeric"
                              maxLength={1}
                              value={digit}
                              onChange={e => handleOtpDigitChange(idx, e.target.value)}
                              onKeyDown={e => handleOtpKeyDown(idx, e)}
                              onPaste={idx === 0 ? handleOtpPaste : undefined}
                              className="w-9 h-11 sm:w-11 sm:h-12 text-center text-lg sm:text-xl font-semibold tabular-nums border-2 border-slate-300 rounded-lg focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/30 transition-all bg-white"
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isLoading || otpDigits.join('').length !== 6}
                        onClick={() => handleVerifyOtp('candidate')}
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg shadow-xs transition-colors flex items-center justify-center gap-2"
                      >
                        {isLoading ? (
                          <span className="animate-spin text-base">◌</span>
                        ) : (
                          <>
                            <KeyRound className="w-4 h-4" />
                            Verify OTP Code
                          </>
                        )}
                      </button>

                      <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                        <span>Didn't receive SMS?</span>
                        {resendCooldown > 0 ? (
                          <span className="text-slate-400 tabular-nums">
                            Resend in {resendCooldown}s
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleResendOtp('candidate')}
                            disabled={isLoading}
                            className="text-blue-600 font-medium hover:underline flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Resend OTP
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* STEP 3: Complete Candidate Profile Details */}
                  {regStep === 3 && (
                    <form onSubmit={handleCompleteCandidateRegister} className="space-y-3.5">
                      {!otpDisabled ? (
                        <div className="p-2.5 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2 text-xs text-green-800">
                          <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                          <span>
                            Mobile Verified: <strong>{verifiedPhone}</strong>
                          </span>
                        </div>
                      ) : null}

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={e => setFullName(e.target.value)}
                          placeholder="e.g. Ramesh Deshmukh"
                          className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                        />
                      </div>

                      {otpDisabled && (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Mobile Number *
                          </label>
                          <div className="relative flex rounded-xl shadow-2xs">
                            <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-slate-300 bg-slate-100 text-slate-600 text-xs font-medium whitespace-nowrap shrink-0">
                              🇮🇳 +91
                            </span>
                            <input
                              type="tel"
                              required
                              maxLength={10}
                              value={mobile}
                              onChange={e => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                              placeholder="9822012345"
                              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-r-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 tabular-nums tracking-wider"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Email Address *</label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          placeholder="ramesh@example.com"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">District *</label>
                          <select
                            value={district}
                            onChange={e => setDistrict(e.target.value)}
                            className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 bg-white"
                          >
                            {MAHARASHTRA_DISTRICTS.map(d => (
                              <option key={d.id} value={d.name}>
                                {d.name} ({d.marathiName})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">City / Taluka</label>
                          <input
                            type="text"
                            value={city}
                            onChange={e => setCity(e.target.value)}
                            placeholder="e.g. Haveli / Hinjewadi"
                            className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Create Password *</label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={password}
                          onChange={e => setPassword(e.target.value)}
                          placeholder="Min 8 characters (letters & numbers)"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                        />
                      </div>

                      <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-[11px] text-slate-700 leading-relaxed space-y-1">
                        <p className="font-semibold text-slate-900">Your account is free.</p>
                        <p>Searching jobs, seeing employer contacts and applying cost nothing. After sign-up you can optionally add the Career Toolkit (Verified Profile Badge, Resume Builder save) for <strong>{formatInr(STUDENT_BASE_FEE_INR)}</strong> + GST ({GST_RATE_PERCENT}%) <strong>{formatInr(STUDENT_GST_AMOUNT_INR)}</strong> = <strong className="text-indigo-700">{formatInr(STUDENT_TOTAL_PAYABLE_INR)}</strong> for 1 year. Not a job guarantee.</p>
                      </div>

                      {/* Legal, Consent & Age Verification (India DPDP Act & GDPR Compliant) */}
                      <div className="space-y-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
                        <label className="flex items-start gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            required
                            checked={confirmAdult}
                            onChange={e => setConfirmAdult(e.target.checked)}
                            className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                          />
                          <span>
                            I confirm that I am <strong>18 years of age or older</strong> (in compliance with India’s Digital Personal Data Protection Act 2023).
                          </span>
                        </label>

                        <label className="flex items-start gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            required
                            checked={agreeTerms}
                            onChange={e => setAgreeTerms(e.target.checked)}
                            className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                          />
                          <span>
                            I agree to the{' '}
                            <a
                              href="/terms-conditions"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline font-medium"
                            >
                              Terms & Conditions
                            </a>{' '}
                            and have read the{' '}
                            <a
                              href="/privacy-policy"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline font-medium"
                            >
                              Privacy Policy
                            </a>.
                          </span>
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isLoading ? (
                          <span className="animate-spin text-base">◌</span>
                        ) : (
                          'Continue to Registration Payment →'
                        )}
                      </button>

                      {otpDisabled && (
                        <div className="text-center text-xs text-slate-600 pt-1">
                          Already registered?{' '}
                          <button
                            type="button"
                            onClick={() => setMode('login')}
                            className="text-blue-600 font-semibold hover:underline cursor-pointer"
                          >
                            Sign In
                          </button>
                        </div>
                      )}
                    </form>
                  )}

                  {/* STEP 4: Account ready + OPTIONAL Career Toolkit offer (₹199 + 18% GST = ₹234.82) */}
                  {regStep === 4 && (
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={() => onClose()}
                        className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        Start Browsing &amp; Applying (Free)
                      </button>

                      <div className="p-4 bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200 rounded-xl space-y-2.5">
                        <span className="text-[11px] font-semibold text-indigo-700 uppercase tracking-wider block">
                          Optional: Career Toolkit (1 year)
                        </span>
                        <div className="flex justify-between text-xs text-slate-700">
                          <span>Career Toolkit (1 year)</span>
                          <span className="font-semibold">{formatInr(STUDENT_BASE_FEE_INR)}</span>
                        </div>
                        <div className="flex justify-between text-xs text-slate-700">
                          <span>GST ({GST_RATE_PERCENT}%)</span>
                          <span className="font-semibold">{formatInr(STUDENT_GST_AMOUNT_INR)}</span>
                        </div>
                        <div className="pt-2 border-t border-indigo-200/80 flex items-center justify-between">
                          <span className="text-sm font-semibold text-slate-900">Total Payable</span>
                          <span className="text-2xl font-semibold text-indigo-800">{formatInr(STUDENT_TOTAL_PAYABLE_INR)}</span>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                        <p className="font-semibold text-slate-800">Extra tools, activated right after payment (you can buy later from your Dashboard):</p>
                        <p>✓ Direct in-app HR Chat with employers you apply to</p>
                        <p>✓ Verified Profile Badge shown in employer candidate search</p>
                        <p>✓ Save built CVs to your profile + GST invoice by email</p>
                        <p className="text-slate-500">Does not improve your chances of selection. Applying stays free without it.</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setErrorMessage('');
                          setShowRazorpayModal(true);
                        }}
                        className="w-full py-2.5 border border-indigo-300 bg-white hover:bg-indigo-50 text-indigo-700 font-semibold text-sm rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        Add Career Toolkit ({formatInr(STUDENT_TOTAL_PAYABLE_INR)})
                      </button>

                      <RazorpayCheckoutModal
                        isOpen={showRazorpayModal}
                        onClose={() => setShowRazorpayModal(false)}
                        candidateName={fullName}
                        candidateEmail={email}
                        candidateMobile={mobile}
                        onPaymentSuccess={async (res) => {
                          await refreshCandidateProfile();
                          setShowRazorpayModal(false);
                          setSuccessMessage(
                            `Payment verified (${res.receiptNumber || 'Confirmed'})! Your Career Toolkit (Verified Badge, Resume save) is now active.`
                          );
                          setTimeout(() => onClose(), 1100);
                        }}
                        onPaymentFailure={(reason) => {
                          setErrorMessage(reason);
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================== */}
              {/* EMPLOYER REGISTRATION (3-Step SMS OTP Flow)                     */}
              {/* ============================================================== */}
              {mode === 'register_employer' && (
                <div>
                  {/* STEP 1: Contact Person & Mobile */}
                  {regStep === 1 && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Contact Person / HR Director Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={e => setFullName(e.target.value)}
                          placeholder="e.g. Anand Kulkarni"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Company Mobile Number (for SMS OTP verification) *
                        </label>
                        <div className="relative flex rounded-lg shadow-xs">
                          <span className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-slate-300 bg-slate-100 text-slate-600 text-xs font-medium">
                            🇮🇳 +91
                          </span>
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            value={mobile}
                            onChange={e => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            placeholder="9822012345"
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-r-lg focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 tabular-nums tracking-wider"
                          />
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Company number used for employer identity verification and candidate hiring communications.
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isLoading || !mobile || mobile.length < 10 || !fullName}
                        onClick={() => handleSendOtp('employer')}
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg shadow-xs transition-colors flex items-center justify-center gap-2"
                      >
                        {isLoading ? (
                          <span className="animate-spin text-base">◌</span>
                        ) : (
                          <>
                            <Smartphone className="w-4 h-4" />
                            Send SMS Verification Code
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>

                      <div className="text-center text-xs text-slate-600 pt-1">
                        Already registered?{' '}
                        <button
                          type="button"
                          onClick={() => setMode('login')}
                          className="text-blue-600 font-semibold hover:underline"
                        >
                          Sign In
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: 6-Digit OTP Verification */}
                  {regStep === 2 && (
                    <div className="space-y-4">
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-center">
                        <p className="text-xs text-blue-900 font-medium">
                          Enter the 6-digit OTP sent to:
                        </p>
                        <p className="text-sm font-semibold text-blue-900 tabular-nums mt-0.5">
                          {verifiedPhone || `+91 ${mobile}`}
                        </p>
                        <button
                          type="button"
                          onClick={() => setRegStep(1)}
                          className="text-[11px] text-blue-600 hover:underline mt-1 inline-block"
                        >
                          Change Mobile Number
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-2 text-center">
                          Enter 6-Digit Security Code
                        </label>
                        <div className="flex justify-center gap-1.5 sm:gap-2">
                          {otpDigits.map((digit, idx) => (
                            <input
                              key={idx}
                              ref={el => { otpInputRefs.current[idx] = el; }}
                              type="text"
                              inputMode="numeric"
                              maxLength={1}
                              value={digit}
                              onChange={e => handleOtpDigitChange(idx, e.target.value)}
                              onKeyDown={e => handleOtpKeyDown(idx, e)}
                              onPaste={idx === 0 ? handleOtpPaste : undefined}
                              className="w-9 h-11 sm:w-11 sm:h-12 text-center text-lg sm:text-xl font-semibold tabular-nums border-2 border-slate-300 rounded-lg focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/30 transition-all bg-white"
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isLoading || otpDigits.join('').length !== 6}
                        onClick={() => handleVerifyOtp('employer')}
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg shadow-xs transition-colors flex items-center justify-center gap-2"
                      >
                        {isLoading ? (
                          <span className="animate-spin text-base">◌</span>
                        ) : (
                          <>
                            <KeyRound className="w-4 h-4" />
                            Verify OTP Code
                          </>
                        )}
                      </button>

                      <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                        <span>Didn't receive SMS?</span>
                        {resendCooldown > 0 ? (
                          <span className="text-slate-400 tabular-nums">
                            Resend in {resendCooldown}s
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleResendOtp('employer')}
                            disabled={isLoading}
                            className="text-blue-600 font-medium hover:underline flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Resend OTP
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* STEP 3: Company Details & Account Creation */}
                  {regStep === 3 && (
                    <form onSubmit={handleCompleteEmployerRegister} className="space-y-3.5">
                      {!otpDisabled ? (
                        <div className="p-2.5 bg-green-50 border border-green-200 rounded-lg flex items-center justify-between text-xs text-green-800">
                          <div className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                            <span>Phone Verified: <strong>{verifiedPhone}</strong></span>
                          </div>
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-semibold">
                            KYC: Pending
                          </span>
                        </div>
                      ) : (
                        <div className="p-2.5 bg-blue-50/80 border border-blue-200 rounded-lg flex items-center justify-between text-xs text-blue-900">
                          <span>Includes <strong>1 Free Job Vacancy Credit</strong> upon sign-up</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-semibold shrink-0">
                            KYC: Pending
                          </span>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Company / Organization Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={companyName}
                          onChange={e => setCompanyName(e.target.value)}
                          placeholder="e.g. Swaraj Precision Castings Ltd"
                          className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                        />
                      </div>

                        {otpDisabled && (
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Company Mobile Number *
                            </label>
                            <div className="relative flex rounded-xl shadow-2xs">
                              <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-slate-300 bg-slate-100 text-slate-600 text-xs font-medium whitespace-nowrap shrink-0">
                                🇮🇳 +91
                              </span>
                              <input
                                type="tel"
                                required
                                maxLength={10}
                                value={mobile}
                                onChange={e => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                placeholder="9822012345"
                                className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-r-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 tabular-nums tracking-wider"
                              />
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Contact Person *</label>
                            <input
                              type="text"
                              required
                              value={fullName}
                              onChange={e => setFullName(e.target.value)}
                              placeholder="e.g. Anand Kulkarni"
                              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Industry Sector</label>
                            <select
                              value={industry}
                              onChange={e => setIndustry(e.target.value)}
                              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 bg-white"
                            >
                              {JOB_CATEGORIES.map(c => (
                                <option key={c.id} value={c.name}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">Business Email *</label>
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            placeholder="careers@company.com"
                            className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">District *</label>
                            <select
                              value={district}
                              onChange={e => setDistrict(e.target.value)}
                              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 bg-white"
                            >
                              {MAHARASHTRA_DISTRICTS.map(d => (
                                <option key={d.id} value={d.name}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">City / MIDC Area</label>
                            <input
                              type="text"
                              value={city}
                              onChange={e => setCity(e.target.value)}
                              placeholder="e.g. Shiroli MIDC"
                              className="w-full px-3 min-h-[44px] text-base sm:text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">Password *</label>
                          <input
                            type="password"
                            required
                            minLength={8}
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="Min 8 characters (letters & numbers)"
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                          />
                        </div>

                        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-800">
                          <strong>Note on Company Verification:</strong> Mobile verification confirms contact authenticity. Company business documents (GSTIN/Udyam) will be reviewed by Maharashtra portal admins before verified badge is granted.
                        </div>

                        {/* Legal, Consent & Age Verification (India DPDP Act & GDPR Compliant) */}
                        <div className="space-y-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
                          <label className="flex items-start gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              required
                              checked={confirmAdult}
                              onChange={e => setConfirmAdult(e.target.checked)}
                              className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                            />
                            <span>
                              I confirm that I am an authorized corporate representative <strong>18 years of age or older</strong>.
                            </span>
                          </label>

                          <label className="flex items-start gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              required
                              checked={agreeTerms}
                              onChange={e => setAgreeTerms(e.target.checked)}
                              className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                            />
                            <span>
                              I agree to the{' '}
                              <a
                                href="/terms-conditions"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline font-medium"
                              >
                                Employer Terms
                              </a>{' '}
                              and have read the{' '}
                              <a
                                href="/privacy-policy"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline font-medium"
                              >
                                Privacy Policy
                              </a>.
                            </span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          disabled={isLoading}
                          className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                        >
                          {isLoading ? (
                            <span className="animate-spin text-base">◌</span>
                          ) : (
                            'Register Company & Claim 1 Free Job Post'
                          )}
                        </button>

                        {otpDisabled && (
                          <div className="text-center text-xs text-slate-600 pt-1">
                            Already registered?{' '}
                            <button
                              type="button"
                              onClick={() => setMode('login')}
                              className="text-blue-600 font-semibold hover:underline cursor-pointer"
                            >
                              Sign In
                            </button>
                          </div>
                        )}
                    </form>
                  )}
                </div>
              )}

              {/* ============================================================== */}
              {/* RESET PASSWORD MODAL                                            */}
              {/* ============================================================== */}
              {mode === 'reset_password' && (
                <form
                  onSubmit={async e => {
                    e.preventDefault();
                    setErrorMessage('');
                    setSuccessMessage('');
                    const cleanResetEmail = email.trim().toLowerCase();
                    if (!cleanResetEmail || !cleanResetEmail.includes('@')) {
                      setErrorMessage('Please enter a valid email address.');
                      return;
                    }
                    setIsLoading(true);
                    try {
                      if (isSupabaseConfigured && supabase) {
                        const { error: resetError } = await supabase.auth.resetPasswordForEmail(
                          cleanResetEmail,
                          {
                            redirectTo:
                              typeof window !== 'undefined' ? window.location.origin : undefined
                          }
                        );
                        if (resetError) {
                          setErrorMessage('Unable to send password reset instructions right now. Please try again later.');
                          return;
                        }
                      }
                      setSuccessMessage(
                        'If an account exists for this email, password reset instructions have been sent.'
                      );
                      setTimeout(() => setMode('login'), 1800);
                    } catch {
                      setErrorMessage('Failed to request password reset. Please try again.');
                    } finally {
                      setIsLoading(false);
                    }
                  }}
                  className="space-y-4"
                >
                  <p className="text-xs text-slate-600">
                    Enter your registered email address. We will send a secure password reset link.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="name@email.com"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-medium rounded-lg"
                  >
                    {isLoading ? 'Sending...' : 'Send Reset Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="w-full text-center text-xs text-slate-600 hover:underline"
                  >
                    Back to Sign In
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
        );
};
