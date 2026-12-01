'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  CreditCard,
  Smartphone,
  Building2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Receipt,
  Lock
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  STUDENT_BASE_FEE_INR,
  GST_RATE_PERCENT,
  STUDENT_GST_AMOUNT_INR,
  STUDENT_TOTAL_PAYABLE_INR,
  formatInr
} from '../../lib/pricing';

interface RazorpayCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateName?: string;
  candidateEmail?: string;
  candidateMobile?: string;
  onPaymentSuccess: (result: {
    receiptNumber?: string;
    paidAt?: string;
    amount: number;
    payment?: any;
  }) => Promise<void> | void;
  onPaymentFailure?: (reason: string) => void;
}

interface OrderInitData {
  gatewayMode: 'razorpay_live' | 'sandbox_test';
  keyId: string | null;
  orderId: string;
  amount: number;
  amountInr: number;
  candidate?: { name?: string; email?: string; contact?: string };
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as any).Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const RazorpayCheckoutModal: React.FC<RazorpayCheckoutModalProps> = ({
  isOpen,
  onClose,
  candidateName,
  candidateEmail,
  candidateMobile,
  onPaymentSuccess,
  onPaymentFailure
}) => {
  const [step, setStep] = useState<'breakdown' | 'processing' | 'sandbox_gateway' | 'success' | 'error'>('breakdown');
  const [errorMsg, setErrorMsg] = useState('');
  const [orderData, setOrderData] = useState<OrderInitData | null>(null);
  const [paymentMethodTab, setPaymentMethodTab] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [receiptInfo, setReceiptInfo] = useState<{ receiptNumber: string; paidAt: string } | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep('breakdown');
      setErrorMsg('');
      setOrderData(null);
      setReceiptInfo(null);
      setVerifying(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const getBearerToken = async (): Promise<string | null> => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  };

  const verifyOrderOnBackend = async (params: { orderId: string; paymentId?: string; signature?: string }) => {
    setVerifying(true);
    setErrorMsg('');
    try {
      const token = await getBearerToken();
      if (!token) {
        throw new Error('Your login session expired. Please sign in again.');
      }

      const res = await fetch('/api/candidate/registration-fee', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'verify_payment',
          orderId: params.orderId,
          paymentId: params.paymentId,
          signature: params.signature
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Server payment verification failed.');
      }

      const receiptNum = data.receiptNumber || 'RZX-VERIFIED';
      const paidAt = data.paidAt || new Date().toISOString();
      setReceiptInfo({ receiptNumber: receiptNum, paidAt });
      setStep('success');

      await onPaymentSuccess({
        receiptNumber: receiptNum,
        paidAt,
        amount: STUDENT_TOTAL_PAYABLE_INR,
        payment: data.payment
      });
    } catch (err: any) {
      const msg = err?.message || 'Payment verification failed.';
      setErrorMsg(msg);
      setStep('error');
      onPaymentFailure?.(msg);
    } finally {
      setVerifying(false);
    }
  };

  const recordOrderFailure = async (orderId: string, status: 'failed' | 'cancelled', reason: string) => {
    try {
      const token = await getBearerToken();
      if (!token) return;
      await fetch('/api/candidate/registration-fee', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'record_failure',
          orderId,
          status,
          reason
        })
      });
    } catch {
      // non-blocking
    }
  };

  const handleStartCheckout = async () => {
    setStep('processing');
    setErrorMsg('');
    try {
      const token = await getBearerToken();
      if (!token) {
        throw new Error('Please log in with your student account to proceed with registration payment.');
      }

      const res = await fetch('/api/candidate/registration-fee', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'create_order' })
      });

      const data = await res.json();
      if (res.status === 409 || data.alreadyPaid) {
        setReceiptInfo({
          receiptNumber: data.receiptNumber || 'PAID-VERIFIED',
          paidAt: new Date().toISOString()
        });
        setStep('success');
        await onPaymentSuccess({
          receiptNumber: data.receiptNumber,
          amount: STUDENT_TOTAL_PAYABLE_INR
        });
        return;
      }

      if (!res.ok || !data.success || !data.orderId) {
        throw new Error(data.error || 'Unable to initiate Razorpay payment order.');
      }

      const initData: OrderInitData = {
        gatewayMode: data.gatewayMode,
        keyId: data.keyId,
        orderId: data.orderId,
        amount: data.amountPaise || 23482,
        amountInr: data.amountInr || STUDENT_TOTAL_PAYABLE_INR,
        candidate: data.candidate
      };
      setOrderData(initData);

      if (initData.gatewayMode === 'razorpay_live' && initData.keyId) {
        const loaded = await loadRazorpayCheckoutScript();
        if (!loaded || !(window as any).Razorpay) {
          throw new Error('Failed to load Razorpay Checkout SDK. Please check your network and retry.');
        }

        const rzp = new (window as any).Razorpay({
          key: initData.keyId,
          amount: initData.amount,
          currency: 'INR',
          name: 'RozgarX Maharashtra',
          description: 'Verified Student Access (Rs 199 + 18% GST)',
          order_id: initData.orderId,
          prefill: {
            name: initData.candidate?.name || candidateName || '',
            email: initData.candidate?.email || candidateEmail || '',
            contact: initData.candidate?.contact || candidateMobile || ''
          },
          theme: { color: '#4f46e5' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            await verifyOrderOnBackend({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature
            });
          },
          modal: {
            ondismiss: async () => {
              await recordOrderFailure(initData.orderId, 'cancelled', 'Checkout closed by student before payment.');
              setErrorMsg('Payment was cancelled before completion. Paid company details remain locked.');
              setStep('error');
              onPaymentFailure?.('Payment cancelled.');
            }
          }
        });

        rzp.on('payment.failed', async (failResp: any) => {
          const reason = failResp?.error?.description || 'Transaction failed at payment gateway.';
          await recordOrderFailure(initData.orderId, 'failed', reason);
          setErrorMsg(reason);
          setStep('error');
          onPaymentFailure?.(reason);
        });

        rzp.open();
      } else {
        setStep('sandbox_gateway');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to start Razorpay checkout.');
      setStep('error');
    }
  };

  const handleSandboxFail = async () => {
    if (!orderData) return;
    setVerifying(true);
    await recordOrderFailure(orderData.orderId, 'failed', 'Simulated gateway failure / insufficient funds.');
    setVerifying(false);
    const msg = 'Payment failed at Razorpay gateway. Your paid access has NOT been unlocked.';
    setErrorMsg(msg);
    setStep('error');
    onPaymentFailure?.(msg);
  };

  const handleSandboxCancel = async () => {
    if (orderData) {
      await recordOrderFailure(orderData.orderId, 'cancelled', 'Student cancelled Razorpay payment.');
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-sm">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-700 px-5 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">RozgarX Registration Checkout</h3>
              <p className="text-[11px] text-indigo-100">Razorpay Secured Payment • Incl. 18% GST</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment checkout"
            className="p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {/* Breakdown / Confirmation Step */}
          {step === 'breakdown' && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Fee Breakdown (INR)</p>
                <div className="flex justify-between text-sm text-slate-700">
                  <span>Platform Registration Fee</span>
                  <span className="font-semibold">{formatInr(STUDENT_BASE_FEE_INR)}</span>
                </div>
                <div className="flex justify-between text-sm text-slate-700">
                  <span>GST ({GST_RATE_PERCENT}%)</span>
                  <span className="font-semibold">{formatInr(STUDENT_GST_AMOUNT_INR)}</span>
                </div>
                <div className="border-t border-slate-200 pt-2.5 flex justify-between items-center">
                  <span className="text-sm font-bold text-slate-900">Total Payable</span>
                  <span className="text-xl font-extrabold text-indigo-700">{formatInr(STUDENT_TOTAL_PAYABLE_INR)}</span>
                </div>
              </div>

              <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3.5 text-xs text-indigo-900 space-y-1.5">
                <p className="font-bold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-indigo-600" /> Instant Features Unlocked After Verification:
                </p>
                <ul className="space-y-1 text-indigo-800 pl-5 list-disc">
                  <li>Full verified company names, profiles &amp; office addresses</li>
                  <li>HR direct phone numbers &amp; 1-click WhatsApp chat</li>
                  <li>Real-time Direct Chat with Company HR inside Dashboard</li>
                  <li>GST Tax Receipt &amp; direct job applications across 36 districts</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={handleStartCheckout}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-sm shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                Pay {formatInr(STUDENT_TOTAL_PAYABLE_INR)} with Razorpay
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs cursor-pointer"
              >
                Cancel &amp; Continue Free Browse
              </button>
            </div>
          )}

          {/* Creating Order Spinner */}
          {step === 'processing' && (
            <div className="py-10 text-center space-y-3">
              <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-800">Initiating Razorpay Secure Order...</p>
              <p className="text-xs text-slate-500">Creating verified server order for {formatInr(STUDENT_TOTAL_PAYABLE_INR)}</p>
            </div>
          )}

          {/* Interactive Razorpay Test/Sandbox Modal (when live keys aren't set) */}
          {step === 'sandbox_gateway' && orderData && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-slate-900 text-white px-4 py-3 rounded-xl">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">Razorpay Test Mode</p>
                  <p className="text-xs text-slate-300 font-mono truncate max-w-[200px]">{orderData.orderId}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-300">Payable</p>
                  <p className="text-lg font-extrabold text-white">{formatInr(STUDENT_TOTAL_PAYABLE_INR)}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'upi' as const, label: 'UPI / QR', icon: Smartphone },
                  { id: 'card' as const, label: 'Card', icon: CreditCard },
                  { id: 'netbanking' as const, label: 'NetBanking', icon: Building2 }
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = paymentMethodTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPaymentMethodTab(tab.id)}
                      className={`py-2.5 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                        active
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 space-y-1">
                <div className="flex justify-between">
                  <span>Payer:</span>
                  <span className="font-semibold text-slate-800">{orderData.candidate?.name || candidateName || 'Student'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Fee Breakdown:</span>
                  <span className="font-semibold text-slate-800">₹199.00 + ₹35.82 GST = ₹234.82</span>
                </div>
              </div>

              <button
                type="button"
                disabled={verifying}
                onClick={() =>
                  verifyOrderOnBackend({
                    orderId: orderData.orderId,
                    paymentId: `pay_sandbox_${Date.now().toString(36)}`
                  })
                }
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {verifying ? 'Verifying on Server...' : `Confirm & Pay ${formatInr(STUDENT_TOTAL_PAYABLE_INR)}`}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={handleSandboxFail}
                  className="py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  Simulate Failure
                </button>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={handleSandboxCancel}
                  className="py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
                >
                  Cancel Payment
                </button>
              </div>
            </div>
          )}

          {/* Success Receipt */}
          {step === 'success' && (
            <div className="py-4 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-lg font-extrabold text-slate-900">Registration Activated!</h4>
                <p className="text-xs text-slate-600 mt-1">
                  Payment of <strong>{formatInr(STUDENT_TOTAL_PAYABLE_INR)}</strong> (incl. 18% GST) has been verified on the server.
                </p>
              </div>
              {receiptInfo && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-left space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500 flex items-center gap-1"><Receipt className="w-3.5 h-3.5" /> Receipt No:</span>
                    <span className="font-mono font-bold text-slate-900">{receiptInfo.receiptNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Status:</span>
                    <span className="font-bold text-emerald-700">Paid &amp; Verified</span>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm cursor-pointer"
              >
                Explore Unlocked Companies &amp; HR Chat
              </button>
            </div>
          )}

          {/* Error / Failure State */}
          {step === 'error' && (
            <div className="py-4 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900">Payment Not Completed</h4>
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5 mt-2">
                  {errorMsg || 'Transaction could not be verified.'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('breakdown')}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer"
                >
                  Retry Payment
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
