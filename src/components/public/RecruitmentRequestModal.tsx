'use client';

import { tx } from '../../i18n/tx';
import React, { useState } from 'react';
import { X, Send, Building, CheckCircle2, AlertCircle } from 'lucide-react';
import { db } from '../../services/db';
import { useModalBehavior } from '../common/MobileDrawer';

interface RecruitmentRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RecruitmentRequestModal: React.FC<RecruitmentRequestModalProps> = ({
  isOpen,
  onClose
}) => {
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [requiredEmployees, setRequiredEmployees] = useState(1);
  const [location, setLocation] = useState('Pune');
  const [skillsStr, setSkillsStr] = useState('');
  const [budget, setBudget] = useState('₹25,000 - ₹40,000 / month per head');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [success, setSuccess] = useState(false);

  useModalBehavior(isOpen, onClose);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    db.createRecruitmentRequest({
      companyName,
      contactPerson,
      contactEmail,
      contactPhone,
      jobRole,
      requiredEmployees: Number(requiredEmployees),
      location,
      requiredSkills: skillsStr.split(',').map(s => s.trim()).filter(Boolean),
      budget,
      additionalDetails
    });
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      onClose();
    }, 1800);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-neel/70 backdrop-blur-xs animate-backdrop-in"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tx("Request Assisted Recruitment Service")}
        onClick={e => e.stopPropagation()}
        className="animate-modal-in relative w-full max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-0 sm:my-8 max-h-[92dvh] sm:max-h-[90dvh] flex flex-col overscroll-contain"
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-900 text-base">{tx("Request Assisted Recruitment Service")}</h3>
            <p className="text-xs text-slate-500">{tx("Let RozgarX hiring specialists screen and deliver verified Maharashtra talent for you.")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx("Close recruitment request dialog")}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-xl hover:bg-slate-200 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6">
          {success ? (
            <div className="p-6 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h4 className="font-semibold text-slate-900 text-base">{tx("Recruitment Request Submitted!")}</h4>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">{tx("Our Maharashtra regional recruitment manager will review your hiring specifications and contact you within 24 hours.")}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Company Name *")}</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={e => setCompanyName(e.target.value)}
                    placeholder={tx("e.g. Cummins India")}
                    className="w-full px-3 min-h-[44px] text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Contact Person *")}</label>
                  <input
                    type="text"
                    required
                    value={contactPerson}
                    onChange={e => setContactPerson(e.target.value)}
                    placeholder={tx("e.g. Rajesh Shinde")}
                    className="w-full px-3 min-h-[44px] text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Company Email *")}</label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={e => setContactEmail(e.target.value)}
                    placeholder="hr@company.com"
                    className="w-full px-3 min-h-[44px] text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Phone / Mobile *")}</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    placeholder="9822011223"
                    className="w-full px-3 min-h-[44px] text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Target Job Role *")}</label>
                  <input
                    type="text"
                    required
                    value={jobRole}
                    onChange={e => setJobRole(e.target.value)}
                    placeholder={tx("e.g. CNC Machine Operators")}
                    className="w-full px-3 min-h-[44px] text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Headcount *")}</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="200"
                    required
                    value={requiredEmployees}
                    onChange={e => setRequiredEmployees(Number(e.target.value))}
                    className="w-full px-3 min-h-[44px] text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Work Location *")}</label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    placeholder={tx("e.g. Chakan MIDC, Pune")}
                    className="w-full px-3 min-h-[44px] text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Salary Budget Range")}</label>
                  <input
                    type="text"
                    value={budget}
                    onChange={e => setBudget(e.target.value)}
                    className="w-full px-3 min-h-[44px] text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Required Skills (Comma separated)")}</label>
                <input
                  type="text"
                  value={skillsStr}
                  onChange={e => setSkillsStr(e.target.value)}
                  placeholder={tx("e.g. VMC Machining, Blueprint Reading, Fanuc")}
                  className="w-full px-3 min-h-[44px] text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{tx("Additional Hiring Specifications")}</label>
                <textarea
                  rows={2}
                  value={additionalDetails}
                  onChange={e => setAdditionalDetails(e.target.value)}
                  placeholder={tx("Immediate joining, shift timings, transport details, etc.")}
                  className="w-full px-3 py-2.5 text-base sm:text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 min-h-[44px] border border-slate-200 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-100 whitespace-nowrap"
                >{tx("Cancel")}</button>
                <button
                  type="submit"
                  className="px-5 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-xs whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>{tx("Submit Hiring Request")}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
