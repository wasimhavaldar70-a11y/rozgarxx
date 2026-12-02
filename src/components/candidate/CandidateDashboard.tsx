'use client';

import React, { useState, useEffect } from 'react';
import { CountUp, TabPanel } from '../common/Motion';
import { DashboardHero, HeroBadge, ProgressRing, DashboardSidebar, StatCard } from '../common/DashboardUI';
import { hasActiveCareerToolkit } from '../../lib/jobAccess';
import {
  LayoutDashboard,
  User,
  FileText,
  Briefcase,
  Bookmark,
  Bell,
  Settings,
  LogOut,
  MapPin,
  Clock,
  CheckCircle,
  Building,
  Upload,
  Download,
  Eye,
  Plus,
  Trash2,
  Calendar,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  Send,
  Camera,
  MessageSquare,
  Receipt,
  Check,
  X,
  Loader2,
  Lock,
  Coins
} from 'lucide-react';
import { db } from '../../services/db';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { CandidateProfile, JobApplication, Job, JobInvitation, CandidatePaymentTransaction } from '../../types';
import { MAHARASHTRA_DISTRICTS } from '../../data/maharashtra';
import { findMatchingJobs } from '../../services/matchingService';
import { ResumeBuilder } from './ResumeBuilder';
import { CreditsPanel } from './CreditsPanel';
import { DashboardMobileNav } from '../common/MobileDrawer';
import { RazorpayCheckoutModal } from '../common/RazorpayCheckoutModal';
import { HRChatPanel } from '../chat/HRChatPanel';
import { calculateProfileCompletion } from '../../lib/profileCompletion';
import { compressImageToWebpUnder50KB } from '../../lib/imageCompression';
import {
  ANNUAL_PASS_PLAN_NAME,
  PASS_INCLUDED_DIGITAL_TOOLS,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY
} from '../../lib/legalConstants';
import {
  STUDENT_BASE_FEE_INR,
  GST_RATE_PERCENT,
  STUDENT_GST_AMOUNT_INR,
  STUDENT_TOTAL_PAYABLE_INR,
  formatInr
} from '../../lib/pricing';

interface CandidateDashboardProps {
  initialTab?: string;
  onTabChange?: (tab: string) => void;
  onNavigateToFindJobs: () => void;
  onViewJob: (job: Job) => void;
  onNavigateHome?: () => void;
  jobs?: Job[];
  initialConversationId?: string | null;
}

interface UploadedResumeMeta {
  id?: string | null;
  fileName: string;
  storagePath: string;
  fileSizeBytes?: number | null;
  mimeType?: string | null;
  uploadedAt?: string | null;
  previewUrl?: string | null;
  downloadUrl?: string | null;
}

export const CandidateDashboard: React.FC<CandidateDashboardProps> = ({
  initialTab = 'overview',
  onTabChange,
  onNavigateToFindJobs,
  onViewJob,
  onNavigateHome,
  jobs: providedJobs,
  initialConversationId = null
}) => {
  const { user, candidateProfile, logout, savedJobIds, toggleSaveJob, refreshCandidateProfile } = useAuth();
  const [paymentError, setPaymentError] = useState('');
  const [paymentSuccessMsg, setPaymentSuccessMsg] = useState('');
  const [showRazorpayModal, setShowRazorpayModal] = useState(false);
  const [paymentTransactions, setPaymentTransactions] = useState<CandidatePaymentTransaction[]>([]);
  const [passExpiresAt, setPassExpiresAt] = useState<string | null>(null);
  const [emailReceipts, setEmailReceipts] = useState<
    Array<{
      id: string;
      email_type: string;
      subject: string;
      reference_id?: string | null;
      delivery_status: string;
      provider: string;
      sent_at: string;
    }>
  >([]);
  const [chatUnreadCount, setChatUnreadCount] = useState(0);

  // Photo Upload State (< 50 KB WebP)
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoStatusMsg, setPhotoStatusMsg] = useState('');

  // Resume / CV Upload State
  const [uploadedResume, setUploadedResume] = useState<UploadedResumeMeta | null>(null);
  const [resumeUploading, setResumeUploading] = useState(false);
  const [resumeError, setResumeError] = useState('');
  const [resumeSuccessMsg, setResumeSuccessMsg] = useState('');
  const [resumePreviewModalOpen, setResumePreviewModalOpen] = useState(false);

  // Skill input & saving indicator
  const [skillDraft, setSkillDraft] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState('');

  const handleSignOut = () => {
    logout();
    if (onNavigateHome) {
      onNavigateHome();
    }
  };
  const [activeTab, setActiveTab] = useState(initialTab);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const switchTab = (tabId: string) => {
    setActiveTab(tabId);
    if (onTabChange) {
      onTabChange(tabId);
    }
  };
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [profile, setProfile] = useState<CandidateProfile | null>(candidateProfile);
  const [invitations, setInvitations] = useState<JobInvitation[]>([]);
  const [allJobs, setAllJobs] = useState<Job[]>([]);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [resumeText, setResumeText] = useState(
    profile?.resumeSummary ||
    'Software developer experienced in React, TypeScript, and PostgreSQL with a passion for building user-centric applications.'
  );

  const refreshCandidateData = () => {
    if (user?.candidateId || user?.id) {
      const candId = user.candidateId || user.id;
      const apps = db.getApplications({ candidateId: candId });
      setApplications(apps);
      const cp = db.getCandidateById(candId);
      if (cp) setProfile(cp);
      setInvitations(db.getJobInvitations({ candidateId: candId }));
      setAllJobs(db.getJobs());
    }
  };

  const loadCandidateEnhancements = async () => {
    try {
      if (!isSupabaseConfigured || !supabase) return;
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) return;

      const [profRes, feeRes, resumeRes] = await Promise.all([
        fetch('/api/candidate/profile', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/candidate/registration-fee', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/candidate/resume', { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (profRes.ok) {
        const profData = await profRes.json();
        if (profData.success && profData.profile) {
          setProfile(profData.profile);
          db.upsertSyncedCandidate(profData.profile);
        }
        if (profData.resumeMeta) {
          setUploadedResume(profData.resumeMeta);
        }
      }

      if (feeRes.ok) {
        const feeData = await feeRes.json();
        if (feeData.success && Array.isArray(feeData.transactions)) {
          setPaymentTransactions(feeData.transactions);
        }
        if (feeData.expiresAt) {
          setPassExpiresAt(feeData.expiresAt);
        }
        if (Array.isArray(feeData.emailReceipts)) {
          setEmailReceipts(feeData.emailReceipts);
        }
      }

      if (resumeRes.ok) {
        const resData = await resumeRes.json();
        if (resData.success && resData.hasResume && resData.resume) {
          setUploadedResume(resData.resume);
        } else if (resData.success && !resData.hasResume) {
          setUploadedResume(null);
        }
      }
    } catch {
      // Non-fatal fallback to synced local profile
    }
  };

  useEffect(() => {
    refreshCandidateData();
    loadCandidateEnhancements();
  }, [user?.id, activeTab]);

  // Matching & Statistics
  const effectiveJobs = providedJobs && providedJobs.length > 0 ? providedJobs : allJobs;
  const matchedJobs = profile ? findMatchingJobs(profile, effectiveJobs) : [];
  const pendingInvitations = invitations.filter(inv => inv.status === 'pending');
  const totalApps = applications.length;
  const underReview = applications.filter(a => a.status === 'Applied' || a.status === 'Viewed').length;
  const shortlisted = applications.filter(a => a.status === 'Shortlisted' || a.status === 'Interview Scheduled').length;
  const rejected = applications.filter(a => a.status === 'Rejected').length;
  const savedJobsList = effectiveJobs.filter(j => savedJobIds.includes(j.id));

  const completion = calculateProfileCompletion(profile);

  const handleRespondInvitation = (inv: JobInvitation, status: 'accepted' | 'declined') => {
    db.respondToJobInvitation(inv.id, status);
    refreshCandidateData();
    if (status === 'accepted') {
      const targetJob = effectiveJobs.find(j => j.id === inv.jobId);
      if (targetJob) {
        onViewJob(targetJob);
      }
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setProfileSaving(true);
    setProfileSaveError('');
    try {
      const nextCompletion = calculateProfileCompletion({ ...profile, resumeSummary: resumeText });
      const updatedLocal = {
        ...profile,
        resumeSummary: resumeText,
        profileCompletionPct: nextCompletion.percentage
      };
      db.updateCandidateProfile(profile.id, updatedLocal);
      setProfile(updatedLocal);

      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (token) {
          const res = await fetch('/api/candidate/profile', {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              fullName: profile.fullName,
              mobile: profile.mobile,
              district: profile.district,
              city: profile.city || '',
              address: profile.address || '',
              pincode: profile.pincode || '',
              skills: profile.skills || [],
              languagesKnown: profile.languagesKnown || ['Marathi', 'English'],
              preferredDistricts: profile.preferredDistricts || [profile.district],
              education: {
                highestQualification: profile.education.highestQualification || 'Graduate',
                degreeName: profile.education.degreeName || '',
                institute: profile.education.institute || '',
                passingYear: profile.education.passingYear || '',
                percentageOrCgpa: profile.education.percentageOrCgpa || ''
              },
              experience: {
                isFresher: Boolean(profile.experience.isFresher),
                totalExperienceYears: Number(profile.experience.totalExperienceYears || 0),
                currentCompany: profile.experience.currentCompany || '',
                designation: profile.experience.designation || '',
                expectedSalary: Number(profile.experience.expectedSalary || 0)
              },
              profileCompletionPct: nextCompletion.percentage
            })
          });
          const data = await res.json();
          if (!res.ok || !data.success) {
            throw new Error(data.error || 'Failed to save changes to database.');
          }
          if (data.profile) {
            setProfile(data.profile);
            db.upsertSyncedCandidate(data.profile);
          }
          await refreshCandidateProfile();
        }
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err: any) {
      setProfileSaveError(err?.message || 'Unable to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    setPhotoStatusMsg('');
    setPhotoUploading(true);
    try {
      const compressed = await compressImageToWebpUnder50KB(file);
      if (compressed.sizeBytes >= 51200) {
        throw new Error('Compressed WebP photo still exceeds 50 KB limit.');
      }

      if (!isSupabaseConfigured || !supabase) {
        // Local preview when no Supabase session
        setProfile((prev) => (prev ? { ...prev, profilePhoto: compressed.previewDataUrl } : prev));
        setPhotoStatusMsg(`Converted to ${(compressed.sizeBytes / 1024).toFixed(1)} KB WebP`);
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        throw new Error('Please sign in again to upload your profile picture.');
      }

      const formData = new FormData();
      formData.append('photo', compressed.file);

      const res = await fetch('/api/candidate/profile-photo', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Upload failed.');
      }

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              profilePhoto: data.url,
              profilePhotoPath: data.storagePath,
              profilePhotoUpdatedAt: data.updatedAt
            }
          : prev
      );
      setPhotoStatusMsg(`Saved to student-profiles (${(data.sizeBytes / 1024).toFixed(1)} KB WebP)`);
      await refreshCandidateProfile();
    } catch (err: any) {
      setPhotoError(err?.message || 'Profile picture upload failed.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleDeletePhoto = async () => {
    setPhotoError('');
    setPhotoStatusMsg('');
    setPhotoUploading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (token) {
          await fetch('/api/candidate/profile-photo', {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` }
          });
        }
      }
      setProfile((prev) =>
        prev
          ? { ...prev, profilePhoto: undefined, profilePhotoPath: undefined, profilePhotoUpdatedAt: undefined }
          : prev
      );
      setPhotoStatusMsg('Profile picture removed.');
      await refreshCandidateProfile();
    } catch {
      setPhotoError('Unable to remove profile picture.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleResumeFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setResumeError('');
    setResumeSuccessMsg('');
    setResumeUploading(true);
    try {
      const { data: sessionData } = await (supabase?.auth.getSession() || Promise.resolve({ data: { session: null } }));
      const token = sessionData?.session?.access_token;
      if (!token) {
        throw new Error('Please sign in to upload your CV to secure storage.');
      }

      const formData = new FormData();
      formData.append('resume', file);

      const res = await fetch('/api/candidate/resume', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.resume) {
        throw new Error(data.error || 'Resume upload failed.');
      }

      setUploadedResume(data.resume);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              resumeUrl: data.resume.storagePath,
              resumeFileName: data.resume.fileName,
              resumeUploadedAt: data.resume.uploadedAt
            }
          : prev
      );
      setResumeSuccessMsg(`Uploaded "${data.resume.fileName}" cleanly.`);
      await refreshCandidateProfile();
    } catch (err: any) {
      setResumeError(err?.message || 'Unable to upload resume.');
    } finally {
      setResumeUploading(false);
    }
  };

  const handleDeleteResume = async () => {
    setResumeError('');
    setResumeSuccessMsg('');
    setResumeUploading(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (token) {
          const res = await fetch('/api/candidate/resume', {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` }
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Could not delete resume.');
          }
        }
      }
      setUploadedResume(null);
      setProfile((prev) =>
        prev ? { ...prev, resumeUrl: undefined, resumeFileName: undefined, resumeUploadedAt: undefined } : prev
      );
      setResumeSuccessMsg('Resume deleted cleanly.');
      await refreshCandidateProfile();
    } catch (err: any) {
      setResumeError(err?.message || 'Failed to delete resume.');
    } finally {
      setResumeUploading(false);
    }
  };

  const handleWithdraw = (appId: string) => {
    if (confirm('Are you sure you want to withdraw this application?')) {
      db.updateApplicationStatus(appId, 'Withdrawn', 'Candidate withdrew application');
      setApplications(db.getApplications({ candidateId: profile?.id }));
    }
  };

  useEffect(() => {
    if (candidateProfile) {
      setProfile(candidateProfile);
    }
  }, [candidateProfile]);

  // Jobs, company details and applying are free. The optional Career Toolkit only unlocks premium tools.
  const hasToolkit = hasActiveCareerToolkit(profile) || hasActiveCareerToolkit(candidateProfile);

  const countBadge = (n: number) => (n > 0 ? n : undefined);
  const sidebarLinks = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'profile',
      label: 'My profile',
      icon: User,
      group: 'Get job-ready',
      badge: completion.percentage < 100 ? `${completion.percentage}%` : undefined
    },
    { id: 'resume', label: 'Resume & CV', icon: FileText, group: 'Get job-ready' },
    { id: 'credits', label: 'Credits & tools', icon: Coins, group: 'Get job-ready' },
    { id: 'smart-jobs', label: 'Job matches', icon: Sparkles, group: 'Find jobs', badge: countBadge(matchedJobs.length) },
    { id: 'saved', label: 'Saved jobs', icon: Bookmark, group: 'Find jobs', badge: countBadge(savedJobIds.length) },
    { id: 'applications', label: 'My applications', icon: Briefcase, group: 'Track & talk', badge: countBadge(totalApps) },
    {
      id: 'invitations',
      label: 'Employer invitations',
      icon: Mail,
      group: 'Track & talk',
      badge: countBadge(pendingInvitations.length),
      badgeAlert: pendingInvitations.length > 0
    },
    {
      id: 'chat',
      label: 'HR chat',
      icon: MessageSquare,
      group: 'Track & talk',
      badge: countBadge(chatUnreadCount),
      badgeAlert: chatUnreadCount > 0
    },
    { id: 'settings', label: 'Account settings', icon: Settings, group: 'Account' }
  ];

  return (
    <div className="bg-paper min-h-screen py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Welcome banner */}
        <DashboardHero
          avatar={
            <label
              className="relative group w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/10 text-white flex items-center justify-center font-semibold text-2xl overflow-hidden cursor-pointer"
              title="Upload or change profile picture (<50 KB WebP)"
            >
              {profile?.profilePhoto ? (
                <img src={profile.profilePhoto} alt={profile.fullName || 'Student'} className="w-full h-full object-cover" />
              ) : (
                (profile?.fullName || user?.fullName || 'S').charAt(0).toUpperCase()
              )}
              <span className="absolute inset-0 bg-ink/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                {photoUploading ? <Loader2 className="w-5 h-5 animate-spin text-white" /> : <Camera className="w-5 h-5 text-white" />}
              </span>
              <input type="file" accept="image/*" onChange={handlePhotoFileChange} className="sr-only" aria-label="Upload profile photo" />
            </label>
          }
          eyebrow="Welcome back"
          title={<span className="font-semibold">{profile?.fullName || user?.fullName}</span>}
          subtitle={
            <>
              <MapPin className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {profile?.city ? `${profile.city}, ` : ''}
                {profile?.district || 'Maharashtra'}
              </span>
            </>
          }
          badges={
            <>
              {hasToolkit ? (
                <HeroBadge tone="good" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                  Verified profile{passExpiresAt ? ` till ${new Date(passExpiresAt).toLocaleDateString('en-IN')}` : ''}
                </HeroBadge>
              ) : (
                <HeroBadge>Free account</HeroBadge>
              )}
              <HeroBadge icon={<Phone className="w-3.5 h-3.5" />}>
                {profile?.phoneVerified !== false ? 'Phone verified' : 'Mobile registered'}
              </HeroBadge>
            </>
          }
          aside={
            <div className="flex items-center gap-5">
              <ProgressRing value={completion.percentage} label="profile" />
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onNavigateToFindJobs}
                  className="px-5 min-h-[44px] rounded-full bg-white text-ink hover:bg-slate-100 font-medium text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  Find jobs
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('profile')}
                  className="px-5 min-h-[40px] rounded-full border border-white/25 text-white hover:bg-white/10 font-medium text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  Edit profile
                </button>
              </div>
            </div>
          }
        />

        {/* Mobile / Tablet Slide-In Workspace Drawer + Swipe Tabs (< 1024px) */}
        <DashboardMobileNav
          drawerOpen={mobileDrawerOpen}
          onDrawerOpenChange={setMobileDrawerOpen}
          drawerTitle="Candidate Menu"
          drawerSubtitle={profile?.email || user?.email}
          links={sidebarLinks}
          activeTab={activeTab}
          onSelectTab={switchTab}
          onSignOut={handleSignOut}
        />

        {/* Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Desktop sidebar (1024px+) */}
          <DashboardSidebar
            title="Job seeker workspace"
            links={sidebarLinks}
            activeTab={String(activeTab)}
            onSelect={switchTab}
            onSignOut={handleSignOut}
          />

          {/* Main Content Area */}
          <main className="lg:col-span-3 space-y-6 min-w-0">
            <TabPanel tabKey={String(activeTab)} className="space-y-6">
            {paymentSuccessMsg && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{paymentSuccessMsg}</span>
              </div>
            )}

            {/* PROFILE COMPLETION PROGRESS BANNER (Prominent on Overview & Profile) */}
            {activeTab === 'profile' && (
              <div className="bg-white rounded-[22px] border border-line p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg sm:text-xl font-light text-ink">
                        Your profile is <span className="font-semibold text-gradient-hero">{completion.percentage}% complete</span>
                      </h2>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          completion.percentage >= 85
                            ? 'bg-emerald-100 text-emerald-800'
                            : completion.percentage >= 50
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {completion.statusLabel} ({completion.completedCount}/{completion.totalCount} Sections)
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {completion.missingItems.length === 0
                        ? 'Great work. Your profile is complete and fully visible to employers.'
                        : `Complete your profile to improve your visibility to employers. ${completion.missingItems.length} detail${completion.missingItems.length > 1 ? 's' : ''} left.`}
                    </p>
                  </div>

                  {completion.missingItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => switchTab(completion.missingItems[0].targetTab)}
                      className="px-5 min-h-[44px] rounded-full bg-gradient-hero text-white font-medium text-sm shadow-[0_10px_24px_-10px_rgba(124,58,237,0.7)] whitespace-nowrap cursor-pointer shrink-0"
                    >
                      Complete profile
                    </button>
                  )}
                </div>

                {/* Visual Animated Progress Bar */}
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      completion.percentage >= 85
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                        : completion.percentage >= 50
                          ? 'bg-gradient-to-r from-indigo-600 to-blue-500'
                          : 'bg-gradient-to-r from-amber-500 to-orange-500'
                    }`}
                    style={{ width: `${Math.max(4, completion.percentage)}%` }}
                    role="progressbar"
                    aria-valuenow={completion.percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  />
                </div>

                {/* Highlighted Missing Information Chips */}
                {completion.missingItems.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 mb-2">
                      Missing Information:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {completion.missingItems.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => switchTab(item.targetTab)}
                          title={item.hint}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{item.label}</span>
                          <span className="text-[10px] font-semibold text-amber-700">(+{item.weight}%)</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* DIRECT HR CHAT TAB */}
            {activeTab === 'chat' && (
              <div className="space-y-4">
                <div className="bg-white p-4 sm:p-5 rounded-[22px] border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-indigo-600" />
                      Direct Chat with Company HR
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Real-time direct messaging with verified employers &amp; HR teams hiring across Maharashtra.
                    </p>
                  </div>
                  {(
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start sm:self-center">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Free for all job seekers
                    </span>
                  )}
                </div>

                <HRChatPanel
                  viewerRole="candidate"
                  currentUserId={user?.id || ''}
                  isPaidStudent={!profile?.isSuspended}
                  onRequestPayment={() => setShowRazorpayModal(true)}
                  initialConversationId={initialConversationId}
                  availableJobs={effectiveJobs}
                  onUnreadCountChange={setChatUnreadCount}
                />
              </div>
            )}

            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (() => {
              const firstMissing = completion.missingItems[0];
              const nextStep = firstMissing
                ? {
                    kicker: `+${firstMissing.weight}% profile strength`,
                    title: `Add your ${firstMissing.label.replace(/\s*\(.*\)$/, '').toLowerCase()}`,
                    body: `${firstMissing.hint}. Employers see complete profiles first.`,
                    cta: 'Do it now',
                    action: () => switchTab(firstMissing.targetTab)
                  }
                : pendingInvitations.length > 0
                  ? {
                      kicker: 'Employers want you',
                      title: `Reply to ${pendingInvitations.length} job invitation${pendingInvitations.length > 1 ? 's' : ''}`,
                      body: 'These companies looked at your profile and invited you to apply.',
                      cta: 'See invitations',
                      action: () => switchTab('invitations')
                    }
                  : totalApps === 0
                    ? {
                        kicker: 'Your profile is ready',
                        title: 'Apply to your first job',
                        body: 'Applying is free. Pick a job near you and send your profile in one tap.',
                        cta: 'Find jobs',
                        action: onNavigateToFindJobs
                      }
                    : {
                        kicker: 'Keep the momentum',
                        title: matchedJobs.length > 0 ? `${matchedJobs.length} jobs match your profile` : 'Look for more openings',
                        body: 'People who apply to a few jobs every week hear back sooner.',
                        cta: matchedJobs.length > 0 ? 'See matches' : 'Find jobs',
                        action: () => (matchedJobs.length > 0 ? switchTab('smart-jobs') : onNavigateToFindJobs())
                      };

              const journey = [
                { label: 'Saved', value: savedJobIds.length, icon: Bookmark, tab: 'saved' as const },
                { label: 'Applied', value: totalApps, icon: Send, tab: 'applications' as const },
                { label: 'Under review', value: underReview, icon: Eye, tab: 'applications' as const },
                { label: 'Shortlisted', value: shortlisted, icon: CheckCircle2, tab: 'applications' as const }
              ];
              const STEPS = ['Applied', 'Viewed', 'Shortlisted', 'Interview Scheduled', 'Selected'];

              return (
              <div className="space-y-5">
                {/* Row 1: next step + profile strength */}
                <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
                  <div className="xl:col-span-3 relative overflow-hidden isolate rounded-[26px] bg-ink text-white p-6 sm:p-8 flex flex-col min-h-[260px]">
                    <div aria-hidden="true" className="absolute inset-0 -z-10 pointer-events-none">
                      <div className="hero-mesh animate-blob-a w-[300px] h-[300px] -top-32 -right-16 bg-[#a855f7] opacity-60" />
                      <div className="hero-mesh animate-blob-b w-[260px] h-[260px] -bottom-36 left-[20%] bg-[#1f5eff] opacity-60" />
                      <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
                    </div>
                    <p className="text-xs text-white/60">Your next step</p>
                    <span className="mt-3 self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium">
                      <Sparkles className="w-3.5 h-3.5" />
                      {nextStep.kicker}
                    </span>
                    <h2 className="mt-3 text-2xl sm:text-[32px] font-semibold leading-tight max-w-md">{nextStep.title}</h2>
                    <p className="mt-2 text-sm text-white/65 max-w-md leading-relaxed">{nextStep.body}</p>
                    <div className="mt-auto pt-6 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={nextStep.action}
                        className="inline-flex items-center gap-2 min-h-[46px] px-6 rounded-full bg-white text-ink text-sm font-semibold hover:bg-white/90 transition-colors cursor-pointer"
                      >
                        {nextStep.cta}
                        <Send className="w-4 h-4 -rotate-45 -mt-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => switchTab('chat')}
                        className="inline-flex items-center gap-2 min-h-[46px] px-5 rounded-full border border-white/20 text-sm font-medium hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                        HR chat
                        {chatUnreadCount > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-gradient-hero text-[11px] font-semibold flex items-center justify-center">{chatUnreadCount}</span>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="xl:col-span-2 rounded-[26px] bg-white border border-line p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-400">Profile strength</p>
                        <p className="mt-1 text-4xl font-semibold text-ink tabular-nums leading-none">
                          <CountUp value={completion.percentage} suffix="%" />
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2.5 py-1 rounded-full ${
                          completion.percentage >= 85
                            ? 'bg-emerald-50 text-emerald-700'
                            : completion.percentage >= 50
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {completion.completedCount} of {completion.totalCount} done
                      </span>
                    </div>
                    {/* Segmented meter: one segment per section, sized by its weight */}
                    <div className="mt-4 flex gap-1 h-2.5" role="progressbar" aria-valuenow={completion.percentage} aria-valuemin={0} aria-valuemax={100}>
                      {completion.items.map(item => (
                        <span
                          key={item.key}
                          style={{ flexGrow: item.weight }}
                          className={`rounded-full ${item.completed ? 'bg-gradient-hero' : 'bg-slate-100'}`}
                        />
                      ))}
                    </div>
                    <ul className="mt-5 space-y-1" role="list">
                      {completion.items.map(item => (
                        <li key={item.key}>
                          <button
                            type="button"
                            disabled={item.completed}
                            onClick={() => switchTab(item.targetTab)}
                            title={item.hint}
                            className={`w-full flex items-center gap-3 px-2 min-h-[36px] rounded-xl text-left text-[13px] transition-colors ${
                              item.completed ? 'text-slate-400 cursor-default' : 'text-ink hover:bg-paper cursor-pointer'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                item.completed ? 'bg-emerald-500 text-white' : 'border-2 border-dashed border-slate-300'
                              }`}
                            >
                              {item.completed && <Check className="w-3 h-3" />}
                            </span>
                            <span className={`flex-1 min-w-0 truncate ${item.completed ? 'line-through decoration-slate-300' : 'font-medium'}`}>
                              {item.label.replace(/\s*\(.*\)$/, '')}
                            </span>
                            {!item.completed && <span className="text-[11px] font-semibold text-blue-600">+{item.weight}%</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Row 2: application journey */}
                <div className="rounded-[26px] bg-white border border-line p-6">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-semibold text-ink">Your job journey</h3>
                    <button type="button" onClick={() => switchTab('applications')} className="text-xs font-medium text-blue-600 hover:text-ink cursor-pointer">
                      All applications
                    </button>
                  </div>
                  <div className="mt-6 relative grid grid-cols-2 sm:grid-cols-4 gap-y-6">
                    <div aria-hidden="true" className="hidden sm:block absolute top-6 left-[12.5%] right-[12.5%] h-[2px] bg-gradient-to-r from-[#1f5eff]/30 via-[#a855f7]/30 to-[#ec4899]/30" />
                    {journey.map((step, i) => {
                      const Icon = step.icon;
                      const lit = step.value > 0;
                      return (
                        <button
                          key={step.label}
                          type="button"
                          onClick={() => switchTab(step.tab)}
                          className="relative flex flex-col items-center text-center group cursor-pointer"
                        >
                          <span
                            className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:-translate-y-0.5 ${
                              lit ? 'bg-gradient-hero text-white shadow-[0_12px_26px_-12px_rgba(124,58,237,0.8)]' : 'bg-paper text-slate-400 border border-line'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </span>
                          <span className="mt-3 text-2xl font-semibold text-ink tabular-nums leading-none">
                            <CountUp value={Number(step.value) || 0} />
                          </span>
                          <span className="mt-1 text-xs text-slate-500">{step.label}</span>
                          <span className="sr-only">Step {i + 1} of {journey.length}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Invitations nudge */}
                {pendingInvitations.length > 0 && firstMissing && (
                  <button
                    type="button"
                    onClick={() => switchTab('invitations')}
                    className="w-full p-[1.5px] rounded-[22px] bg-gradient-hero text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3 rounded-[20.5px] bg-white px-5 py-4">
                      <span className="w-10 h-10 rounded-xl bg-gradient-hero text-white flex items-center justify-center shrink-0">
                        <Mail className="w-5 h-5" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-ink">
                          {pendingInvitations.length} employer{pendingInvitations.length > 1 ? 's' : ''} invited you to apply
                        </span>
                        <span className="block text-xs text-slate-500">Open your invitations to reply.</span>
                      </span>
                      <span className="text-xs font-medium text-blue-600">View</span>
                    </span>
                  </button>
                )}

                {/* Row 3: matches */}
                <div className="rounded-[26px] bg-white border border-line p-6">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-semibold text-ink inline-flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#a855f7]" />
                      Jobs that match you
                    </h3>
                    {matchedJobs.length > 0 && (
                      <button type="button" onClick={() => switchTab('smart-jobs')} className="text-xs font-medium text-blue-600 hover:text-ink cursor-pointer">
                        See all {matchedJobs.length}
                      </button>
                    )}
                  </div>
                  {matchedJobs.length === 0 ? (
                    <div className="mt-4 rounded-2xl bg-paper p-6 text-center">
                      <p className="text-sm text-slate-600">Add your skills and preferred district to get matched with jobs.</p>
                      <button type="button" onClick={() => switchTab('profile')} className="mt-3 min-h-[40px] px-5 rounded-full bg-ink text-white text-sm font-medium cursor-pointer">
                        Add skills
                      </button>
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                      {matchedJobs.slice(0, 3).map(({ job, matchScore, matchReasons }) => (
                        <button
                          key={job.id}
                          type="button"
                          onClick={() => onViewJob(job)}
                          className="group text-left rounded-2xl border border-line p-4 hover:border-ink hover:-translate-y-0.5 transition-all flex flex-col gap-3 cursor-pointer"
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className="relative w-12 h-12 rounded-full shrink-0 flex items-center justify-center"
                              style={{ background: `conic-gradient(#a855f7 ${matchScore * 3.6}deg, #eef1f6 0deg)` }}
                              aria-label={`${matchScore}% match`}
                            >
                              <span className="absolute inset-[4px] rounded-full bg-white flex items-center justify-center text-[11px] font-semibold text-ink tabular-nums">
                                {matchScore}%
                              </span>
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-ink line-clamp-2">{job.title}</span>
                              <span className="block text-xs text-slate-500 truncate">
                                {job.companyName} · {job.district}
                              </span>
                            </span>
                          </div>
                          <span className="text-xs text-slate-500 line-clamp-2">
                            <Check className="inline w-3.5 h-3.5 text-emerald-500 -mt-0.5 mr-1" />
                            {matchReasons[0]}
                          </span>
                          <span className="mt-auto text-xs font-semibold text-blue-600 group-hover:text-ink">View &amp; apply</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Row 4: recent applications with a progress track */}
                <div className="rounded-[26px] bg-white border border-line p-6">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-semibold text-ink">Recent applications</h3>
                    {totalApps > 0 && (
                      <button type="button" onClick={() => switchTab('applications')} className="text-xs font-medium text-blue-600 hover:text-ink cursor-pointer">
                        View all {totalApps}
                      </button>
                    )}
                  </div>
                  {applications.length === 0 ? (
                    <div className="mt-4 rounded-2xl bg-paper p-6 text-center">
                      <p className="text-sm text-slate-600">You haven’t applied to any jobs yet.</p>
                      <button type="button" onClick={onNavigateToFindJobs} className="mt-3 min-h-[40px] px-5 rounded-full bg-gradient-hero text-white text-sm font-medium cursor-pointer">
                        Find jobs near you
                      </button>
                    </div>
                  ) : (
                    <ul className="mt-4 divide-y divide-line" role="list">
                      {applications.slice(0, 3).map(app => {
                        const rejected = app.status === 'Rejected';
                        const reached = STEPS.reduce(
                          (acc, step, idx) => (app.statusHistory.some(h => h.status === step) || app.status === step ? idx : acc),
                          0
                        );
                        return (
                          <li key={app.id} className="py-4 first:pt-0 last:pb-0">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-ink truncate">{app.jobTitle}</p>
                                <p className="text-xs text-slate-500 truncate">{app.companyName}</p>
                              </div>
                              <span
                                className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                                  rejected
                                    ? 'bg-rose-50 text-rose-700'
                                    : app.status === 'Shortlisted' || app.status === 'Selected'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : app.status === 'Interview Scheduled'
                                        ? 'bg-purple-50 text-purple-700'
                                        : 'bg-blue-50 text-blue-700'
                                }`}
                              >
                                {app.status}
                              </span>
                            </div>
                            <div className="mt-3 flex items-center" aria-label={`Progress: ${app.status}`}>
                              {STEPS.map((step, idx) => (
                                <React.Fragment key={step}>
                                  <span
                                    title={step}
                                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                      rejected ? 'bg-slate-200' : idx <= reached ? 'bg-[#a855f7]' : 'bg-slate-200'
                                    } ${!rejected && idx === reached ? 'ring-4 ring-[#a855f7]/20' : ''}`}
                                  />
                                  {idx < STEPS.length - 1 && (
                                    <span className={`flex-1 h-[2px] ${!rejected && idx < reached ? 'bg-[#a855f7]' : 'bg-slate-200'}`} />
                                  )}
                                </React.Fragment>
                              ))}
                            </div>
                            <div className="mt-1.5 hidden sm:flex justify-between text-[10px] text-slate-400">
                              {STEPS.map(step => (
                                <span key={step}>{step === 'Interview Scheduled' ? 'Interview' : step}</span>
                              ))}
                            </div>
                            {app.interviewDate && (
                              <p className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 text-xs text-purple-800">
                                <Calendar className="w-3.5 h-3.5" />
                                Interview {app.interviewDate} at {app.interviewTime || '11:00 AM'}
                                {app.interviewLocationOrLink ? ` · ${app.interviewLocationOrLink}` : ''}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Optional toolkit: compact, clearly optional */}
                {!hasToolkit && (
                  <div className="rounded-[26px] p-[1.5px] bg-gradient-to-r from-[#1f5eff]/40 via-[#a855f7]/40 to-[#ec4899]/40">
                    <div className="rounded-[24.5px] bg-gradient-to-r from-[#f5f7ff] via-white to-[#fcf5ff] p-6 flex flex-col lg:flex-row lg:items-center gap-5">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-500">Optional · {ANNUAL_PASS_PLAN_NAME}</p>
                        <h3 className="mt-1 text-lg font-semibold text-ink">Want a few extra tools?</h3>
                        <p className="mt-1 text-xs text-slate-500 max-w-xl leading-relaxed">
                          Searching and applying stay free. The toolkit adds the tools below for one year. It does not improve your chances of selection; hiring decisions rest with employers.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {PASS_INCLUDED_DIGITAL_TOOLS.map(tool => (
                            <span key={tool} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-line text-xs text-slate-600">
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              {tool}
                            </span>
                          ))}
                        </div>
                        {paymentError && (
                          <p className="mt-3 inline-flex items-start gap-2 text-xs text-rose-700">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            {paymentError}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 lg:text-right">
                        <p className="text-2xl font-semibold text-ink tabular-nums">
                          {formatInr(STUDENT_BASE_FEE_INR)}
                          <span className="text-xs font-normal text-slate-500"> + {GST_RATE_PERCENT}% GST</span>
                        </p>
                        <p className="text-[11px] text-slate-400">Total {formatInr(STUDENT_TOTAL_PAYABLE_INR)} for 1 year</p>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentError('');
                            setShowRazorpayModal(true);
                          }}
                          className="mt-3 inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-ink text-white text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          Get the toolkit
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              );
            })()}

            {/* SMART JOB MATCH TAB */}
            {activeTab === 'smart-jobs' && (
              <div className="bg-white p-5 rounded-[22px] border border-line space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-line gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <h3 className="font-semibold text-slate-900 text-base">
                        Smart Job Match • Recommended for You
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Matched to your education ({profile?.education?.highestQualification || 'Graduate'}), skills, experience, and district ({profile?.district}).
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-200 shrink-0 self-start sm:self-center">
                    {matchedJobs.length} Matches Found
                  </span>
                </div>

                {matchedJobs.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs">
                    <p>No jobs currently match your profile criteria.</p>
                    <button
                      onClick={onNavigateToFindJobs}
                      className="mt-2 text-blue-600 font-semibold hover:underline"
                    >
                      Browse All Vacancies
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {matchedJobs.map(({ job, matchScore, matchReasons, isHighMatch }) => (
                      <div
                        key={job.id}
                        className="p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-300 hover:shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                            {job.companyLogo ? (
                              <img src={job.companyLogo} alt={job.companyName} className="w-full h-full object-cover" />
                            ) : (
                              <Building className="w-6 h-6 text-slate-400" />
                            )}
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4
                                className="font-semibold text-slate-900 text-sm hover:text-blue-600 cursor-pointer"
                                onClick={() => onViewJob(job)}
                              >
                                {job.title}
                              </h4>
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${isHighMatch
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : 'bg-blue-100 text-blue-800 border border-blue-300'
                                  }`}
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>{matchScore}% Match</span>
                              </span>
                            </div>

                            <p className="text-xs text-slate-600">
                              <strong className="text-slate-800">{job.companyName}</strong> • {job.district}, Maharashtra • ₹{job.salaryMin.toLocaleString('en-IN')} - ₹{job.salaryMax.toLocaleString('en-IN')} / {job.salaryType}
                            </p>

                            {/* Why it matched */}
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {matchReasons.map((reason, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 rounded text-[10px] bg-slate-100 text-slate-700 font-medium"
                                >
                                  ✓ {reason}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => onViewJob(job)}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                          >
                            View & Apply Free
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* EMPLOYER INVITATIONS TAB */}
            {activeTab === 'invitations' && (
              <div className="bg-white p-5 rounded-[22px] border border-line space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-line gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                        <Mail className="w-4 h-4" />
                      </div>
                      <h3 className="font-semibold text-slate-900 text-base">
                        Direct Employer Invitations
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Exclusive job invitations sent directly to you by hiring employers on RozgarX.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 shrink-0 self-start sm:self-center">
                    {invitations.length} Total Received
                  </span>
                </div>

                {invitations.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs">
                    <Mail className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p>No employer invitations received yet.</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Keep your profile and skills up-to-date so employers can discover and invite you.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {invitations.map(inv => (
                      <div
                        key={inv.id}
                        className="p-4 rounded-xl border border-slate-200 bg-white hover:border-blue-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5">
                          <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-700 font-semibold flex items-center justify-center shrink-0 text-base">
                            {inv.companyName.charAt(0)}
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-semibold text-slate-900 text-sm">{inv.jobTitle}</h4>
                              <span className="bg-blue-100 text-blue-800 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                                {inv.matchScore}% Match
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${inv.status === 'accepted'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : inv.status === 'declined'
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-amber-100 text-amber-800'
                                  }`}
                              >
                                {inv.status.toUpperCase()}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-slate-700">
                              {inv.companyName} • {inv.district}, Maharashtra
                            </p>
                            {inv.message && (
                              <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 mt-1">
                                "{inv.message}"
                              </p>
                            )}
                            <span className="text-[10px] text-slate-400 block pt-0.5">
                              Received {new Date(inv.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {inv.status === 'pending' ? (
                            <>
                              <button
                                onClick={() => handleRespondInvitation(inv, 'accepted')}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle className="w-3.5 h-3.5" />
                                <span>Accept & Apply</span>
                              </button>
                              <button
                                onClick={() => handleRespondInvitation(inv, 'declined')}
                                className="px-3 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
                              >
                                Decline
                              </button>
                            </>
                          ) : inv.status === 'accepted' ? (
                            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                              <CheckCircle className="w-4 h-4" />
                              <span>Accepted & Applied</span>
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-slate-400">
                              Declined
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MY APPLICATIONS TAB */}
            {activeTab === 'applications' && (
              <div className="bg-white p-5 rounded-[22px] border border-line space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-line">
                  <h3 className="font-semibold text-ink text-base">
                    All Submitted Applications ({applications.length})
                  </h3>
                  <span className="text-xs text-slate-400">Real-time status updates from employers</span>
                </div>

                {applications.length === 0 ? (
                  <div className="p-12 text-center text-slate-500 text-xs">
                    No applications submitted yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {applications.map(app => (
                      <div key={app.id} className="py-4 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div>
                            <h4 className="font-semibold text-slate-900 text-sm">{app.jobTitle}</h4>
                            <p className="text-xs text-slate-600 mt-0.5">{app.companyName}</p>
                            <span className="text-[11px] text-slate-400 block mt-1">
                              Applied on {new Date(app.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-semibold ${app.status === 'Shortlisted'
                                ? 'bg-emerald-100 text-emerald-800'
                                : app.status === 'Interview Scheduled'
                                  ? 'bg-purple-100 text-purple-800'
                                  : app.status === 'Rejected'
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-blue-100 text-blue-800'
                                }`}
                            >
                              {app.status}
                            </span>
                            {app.status !== 'Withdrawn' && app.status !== 'Rejected' && (
                              <button
                                onClick={() => handleWithdraw(app.id)}
                                className="text-xs text-red-500 hover:text-red-700 underline"
                              >
                                Withdraw
                              </button>
                            )}
                          </div>
                        </div>

                        {app.coverMessage && (
                          <div className="text-xs bg-slate-50 p-2.5 rounded-lg text-slate-600 italic">
                            "{app.coverMessage}"
                          </div>
                        )}

                        {app.interviewDate && (
                          <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg text-xs text-purple-900">
                            <strong>Interview:</strong> {app.interviewDate} at {app.interviewTime}. {app.interviewLocationOrLink}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MY PROFILE TAB (Accessible for profile completion, WebP photo upload, education & skills) */}
            {activeTab === 'profile' && profile && (
              <form onSubmit={handleProfileSave} className="bg-white p-5 sm:p-6 rounded-[22px] border border-line space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-line gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900 text-base">Student Profile &amp; Picture</h3>
                    <p className="text-xs text-slate-500">
                      Update your personal, education, experience, and skill details to boost completion score.
                    </p>
                  </div>
                  {saveSuccess && (
                    <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                      <CheckCircle2 className="w-4 h-4" /> Saved! Profile {completion.percentage}% Complete
                    </span>
                  )}
                </div>

                {profileSaveError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                    {profileSaveError}
                  </div>
                )}

                {/* Student Profile Picture (< 50 KB WebP in Supabase student-profiles bucket) */}
                <div className="p-4 sm:p-5 rounded-2xl border border-indigo-100 bg-indigo-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-indigo-600 text-white font-semibold text-2xl flex items-center justify-center overflow-hidden shrink-0 border-2 border-white shadow-sm">
                      {profile.profilePhoto ? (
                        <img src={profile.profilePhoto} alt={profile.fullName} className="w-full h-full object-cover" />
                      ) : (
                        profile.fullName?.charAt(0) || 'S'
                      )}
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">Student Profile Picture</h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Auto-converted &amp; compressed to <strong>WebP (&lt; 50 KB)</strong> and stored in private <code>student-profiles</code> bucket.
                      </p>
                      {photoStatusMsg && (
                        <p className="text-[11px] font-semibold text-emerald-700 mt-1">{photoStatusMsg}</p>
                      )}
                      {photoError && (
                        <p className="text-[11px] font-semibold text-rose-700 mt-1">{photoError}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-xs cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap">
                      {photoUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                      <span>{profile.profilePhoto ? 'Change Photo' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={photoUploading}
                        onChange={handlePhotoFileChange}
                        className="sr-only"
                      />
                    </label>
                    {profile.profilePhoto && (
                      <button
                        type="button"
                        disabled={photoUploading}
                        onClick={handleDeletePhoto}
                        className="p-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold cursor-pointer"
                        title="Remove profile photo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Personal Information */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider mb-3">
                    Personal &amp; Location Details
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Full Name</label>
                      <input
                        type="text"
                        value={profile.fullName}
                        onChange={e => setProfile({ ...profile, fullName: e.target.value })}
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Email</label>
                      <input
                        type="email"
                        value={profile.email}
                        readOnly
                        className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Mobile Number</label>
                      <input
                        type="tel"
                        value={profile.mobile}
                        onChange={e => setProfile({ ...profile, mobile: e.target.value })}
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">District</label>
                      <select
                        value={profile.district}
                        onChange={e => setProfile({ ...profile, district: e.target.value })}
                        className="w-full p-2.5 border border-slate-200 rounded-xl bg-white"
                      >
                        {MAHARASHTRA_DISTRICTS.map(d => (
                          <option key={d.id} value={d.name}>
                            {d.name} ({d.marathiName})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">City / Taluka</label>
                      <input
                        type="text"
                        value={profile.city || ''}
                        onChange={e => setProfile({ ...profile, city: e.target.value })}
                        placeholder="e.g. Kothrud / Hinjewadi"
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Full Address</label>
                      <input
                        type="text"
                        value={profile.address || ''}
                        onChange={e => setProfile({ ...profile, address: e.target.value })}
                        placeholder="Area, landmark, pincode"
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>
                </div>

                {/* Education */}
                <div className="pt-3 border-t border-slate-100">
                  <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider mb-3">
                    Education &amp; Qualification
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Highest Qualification</label>
                      <input
                        type="text"
                        value={profile.education.highestQualification}
                        onChange={e =>
                          setProfile({
                            ...profile,
                            education: { ...profile.education, highestQualification: e.target.value }
                          })
                        }
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Degree / Course</label>
                      <input
                        type="text"
                        value={profile.education.degreeName}
                        onChange={e =>
                          setProfile({
                            ...profile,
                            education: { ...profile.education, degreeName: e.target.value }
                          })
                        }
                        placeholder="e.g. B.E. Mechanical / B.Com"
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">College / Institute</label>
                      <input
                        type="text"
                        value={profile.education.institute}
                        onChange={e =>
                          setProfile({
                            ...profile,
                            education: { ...profile.education, institute: e.target.value }
                          })
                        }
                        placeholder="e.g. COEP / Savitribai Phule Pune University"
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Passing Year</label>
                      <input
                        type="text"
                        value={profile.education.passingYear}
                        onChange={e =>
                          setProfile({
                            ...profile,
                            education: { ...profile.education, passingYear: e.target.value }
                          })
                        }
                        placeholder="e.g. 2025"
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>
                </div>

                {/* Experience */}
                <div className="pt-3 border-t border-slate-100">
                  <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider mb-3">
                    Experience &amp; Salary Expectation
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Total Experience (Years)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={profile.experience.totalExperienceYears}
                        onChange={e =>
                          setProfile({
                            ...profile,
                            experience: {
                              ...profile.experience,
                              totalExperienceYears: Number(e.target.value),
                              isFresher: Number(e.target.value) === 0
                            }
                          })
                        }
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Current / Target Role</label>
                      <input
                        type="text"
                        value={profile.experience.designation || ''}
                        onChange={e =>
                          setProfile({
                            ...profile,
                            experience: { ...profile.experience, designation: e.target.value }
                          })
                        }
                        placeholder="e.g. Junior Engineer / Tally Executive"
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 font-medium mb-1">Expected Monthly Salary (₹)</label>
                      <input
                        type="number"
                        min="0"
                        value={profile.experience.expectedSalary}
                        onChange={e =>
                          setProfile({
                            ...profile,
                            experience: { ...profile.experience, expectedSalary: Number(e.target.value) }
                          })
                        }
                        placeholder="e.g. 25000"
                        className="w-full p-2.5 border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>
                </div>

                {/* Skills Tag Editor */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
                    Core Skills (Add 2+ Skills)
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {(profile.skills || []).map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold"
                      >
                        <span>{skill}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setProfile({
                              ...profile,
                              skills: (profile.skills || []).filter((s) => s !== skill)
                            })
                          }
                          className="text-indigo-500 hover:text-rose-600 cursor-pointer"
                          aria-label={`Remove skill ${skill}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 max-w-md">
                    <input
                      type="text"
                      value={skillDraft}
                      onChange={(e) => setSkillDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const trimmed = skillDraft.trim();
                          if (trimmed && !(profile.skills || []).includes(trimmed)) {
                            setProfile({ ...profile, skills: [...(profile.skills || []), trimmed] });
                            setSkillDraft('');
                          }
                        }
                      }}
                      placeholder="Add a skill (e.g. React, Tally Prime, CNC)"
                      className="flex-1 p-2.5 text-xs border border-slate-200 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = skillDraft.trim();
                        if (trimmed && !(profile.skills || []).includes(trimmed)) {
                          setProfile({ ...profile, skills: [...(profile.skills || []), trimmed] });
                          setSkillDraft('');
                        }
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {profileSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    <span>{profileSaving ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* MY RESUME & CV UPLOAD + ONLINE BUILDER TAB */}
            {activeTab === 'resume' && (
              <div className="space-y-6">
                {/* Resume / CV File Upload & Management Card */}
                <div className="bg-white p-5 sm:p-6 rounded-[22px] border border-line space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
                    <div>
                      <h3 className="font-semibold text-slate-900 text-base flex items-center gap-2">
                        <FileText className="w-4 h-4 text-indigo-600" />
                        Resume &amp; CV Upload
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Upload your PDF, DOC, or DOCX resume stored securely in Supabase private storage.
                      </p>
                    </div>

                    <label className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-xs cursor-pointer inline-flex items-center gap-2 self-start sm:self-center whitespace-nowrap">
                      {resumeUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      <span>{uploadedResume ? 'Replace Resume / CV' : 'Upload Resume / CV'}</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        disabled={resumeUploading}
                        onChange={handleResumeFileChange}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {resumeError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{resumeError}</span>
                    </div>
                  )}

                  {resumeSuccessMsg && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{resumeSuccessMsg}</span>
                    </div>
                  )}

                  {uploadedResume ? (
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{uploadedResume.fileName}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Uploaded on{' '}
                            {uploadedResume.uploadedAt
                              ? new Date(uploadedResume.uploadedAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric'
                                })
                              : 'Today'}
                            {uploadedResume.fileSizeBytes
                              ? ` • ${(uploadedResume.fileSizeBytes / 1024).toFixed(1)} KB`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {uploadedResume.previewUrl && (
                          <button
                            type="button"
                            onClick={() => setResumePreviewModalOpen(true)}
                            className="px-3 py-2 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> Preview
                          </button>
                        )}
                        {uploadedResume.downloadUrl && (
                          <a
                            href={uploadedResume.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" /> Download
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={resumeUploading}
                          onClick={handleDeleteResume}
                          className="px-3 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 text-center space-y-2">
                      <Upload className="w-7 h-7 text-slate-400 mx-auto" />
                      <p className="text-xs font-semibold text-slate-700">No resume uploaded yet</p>
                      <p className="text-[11px] text-slate-500">
                        Upload your PDF/DOCX CV above to add +20% to your profile completion score, or create one using our Resume Builder below.
                      </p>
                    </div>
                  )}
                </div>

                <ResumeBuilder isEmbedded={true} />
              </div>
            )}

            {/* SAVED JOBS TAB */}
            {activeTab === 'saved' && (
              <div className="bg-white p-5 rounded-[22px] border border-line space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-line">
                  <h3 className="font-semibold text-ink text-base">
                    Bookmarked Vacancies ({savedJobsList.length})
                  </h3>
                </div>

                {savedJobsList.length === 0 ? (
                  <div className="p-8 sm:p-12 text-center text-slate-500 text-xs">
                    No jobs bookmarked yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {savedJobsList.map(job => (
                      <div
                        key={job.id}
                        className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-300"
                      >
                        <div className="min-w-0">
                          <h4 className="font-semibold text-slate-900 text-sm truncate">{job.title}</h4>
                          <p className="text-xs text-slate-600 truncate">{job.companyName} • {job.district}</p>
                          <span className="text-[11px] text-emerald-700 font-semibold block mt-0.5">
                            ₹{job.salaryMin.toLocaleString('en-IN')} - ₹{job.salaryMax.toLocaleString('en-IN')} / {job.salaryType}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onViewJob(job)}
                            className="flex-1 sm:flex-initial px-4 min-h-[44px] sm:min-h-[38px] bg-blue-600 text-white font-semibold text-xs rounded-xl hover:bg-blue-700 whitespace-nowrap cursor-pointer"
                          >
                            View &amp; Apply
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSaveJob(job.id)}
                            aria-label={`Remove ${job.title} bookmark`}
                            className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center text-red-500 hover:bg-red-50 border border-red-100 rounded-xl text-xs shrink-0 cursor-pointer"
                            title="Remove"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ACCOUNT SETTINGS TAB */}
            {/* CREDITS & CAREER TOOLS TAB */}
            {activeTab === 'credits' && (
              <CreditsPanel
                profile={profile}
                jobs={effectiveJobs}
                hasToolkit={hasToolkit}
                onBuyToolkit={() => {
                  setPaymentError('');
                  setShowRazorpayModal(true);
                }}
              />
            )}

            {activeTab === 'settings' && profile && (
              <div className="bg-white p-6 rounded-[22px] border border-line space-y-6">
                <div>
                  <h3 className="font-semibold text-slate-900 text-base">Privacy & Data Management</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Exercise your data principal rights under India’s Digital Personal Data Protection (DPDP) Act 2023 & GDPR.
                  </p>
                </div>

                {/* Career Toolkit GST Invoices & Delivery Proof Receipts */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                        <Receipt className="w-4 h-4 text-indigo-600" /> {ANNUAL_PASS_PLAN_NAME} — GST Invoices &amp; Proof of Delivery
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Career Toolkit (1 year) ₹199.00 + 18% GST ₹35.82 = ₹234.82 total • Support: {SUPPORT_EMAIL} / {SUPPORT_PHONE_DISPLAY}
                      </p>
                    </div>
                  </div>
                  {paymentTransactions.length === 0 ? (
                    <p className="text-xs text-slate-500">No pass payment transactions recorded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {paymentTransactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="p-3 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              {tx.receiptNumber || tx.orderId || 'Career Toolkit Transaction'}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {new Date(tx.createdAt).toLocaleString('en-IN')} • {tx.paymentGateway}
                              {tx.failureReason ? ` • ${tx.failureReason}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-semibold text-slate-900">{formatInr(tx.amount)}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                tx.status === 'paid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : tx.status === 'failed'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {emailReceipts.length > 0 && (
                    <div className="pt-3 border-t border-slate-200 space-y-2">
                      <p className="text-[11px] font-semibold text-slate-800">
                        Automated Email Receipts &amp; Confirmation Audit Log:
                      </p>
                      {emailReceipts.map((rec) => (
                        <div
                          key={rec.id}
                          className="p-2.5 bg-white rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">{rec.subject}</p>
                            <p className="text-slate-500">
                              Ref: {rec.reference_id || rec.id} • {new Date(rec.sent_at).toLocaleString('en-IN')}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold uppercase text-[10px] shrink-0">
                            {rec.delivery_status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Discoverability Setting */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Employer Discoverability</p>
                    <p className="text-[11px] text-slate-500">
                      Allow verified Maharashtra employers with active recruitment subscriptions to discover your profile.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={profile.isDiscoverable}
                    onChange={e => {
                      const updated = !profile.isDiscoverable;
                      setProfile({ ...profile, isDiscoverable: updated });
                      db.updateCandidateProfile(profile.id, { isDiscoverable: updated });
                    }}
                    className="w-4 h-4 accent-blue-600 cursor-pointer"
                  />
                </div>

                {/* Right to Data Portability */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Download My Data (Data Portability)</p>
                    <p className="text-[11px] text-slate-500">
                      Export a machine-readable JSON archive of your personal profile, qualifications, and application history.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const myApplications = db.getApplications({ candidateId: profile.id });
                      const exportPayload = {
                        exportDate: new Date().toISOString(),
                        platform: 'RozgarX Maharashtra Employment Portal',
                        legalFramework: 'India DPDP Act 2023 Section 11 / GDPR Article 20',
                        candidateProfile: {
                          id: profile.id,
                          fullName: profile.fullName,
                          email: profile.email,
                          mobile: profile.mobile,
                          district: profile.district,
                          city: profile.city,
                          skills: profile.skills,
                          experience: profile.experience,
                          education: profile.education,
                          resumeSummary: profile.resumeSummary,
                          preferredDistricts: profile.preferredDistricts,
                          expectedSalary: profile.experience?.expectedSalary || 0
                        },
                        applications: myApplications
                      };
                      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `RozgarX_MyData_${profile.id}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[38px] rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition-colors shadow-2xs shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Download JSON Archive</span>
                  </button>
                </div>

                {/* Right to Erasure / Account Deletion */}
                <div className="p-4 bg-rose-50/60 rounded-xl border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-rose-900">Delete My Account & Purge Data</p>
                    <p className="text-[11px] text-rose-700">
                      Permanently erase your candidate profile, resume data, and job applications (Right to Erasure - DPDP Act 2023 s.12).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const confirmed = window.confirm(
                        'PERMANENT ACCOUNT DELETION NOTICE\n\nAre you sure you want to permanently delete your RozgarX account?\n\nThis will purge your profile, educational history, work experience, and job applications in compliance with your Right to Erasure under Section 12 of the Digital Personal Data Protection (DPDP) Act 2023. This action is irreversible.'
                      );
                      if (!confirmed) return;

                      try {
                        if (isSupabaseConfigured && supabase) {
                          const { data: sessionData } = await supabase.auth.getSession();
                          const token = sessionData?.session?.access_token;
                          if (token) {
                            const res = await fetch('/api/account', {
                              method: 'DELETE',
                              headers: { Authorization: `Bearer ${token}` }
                            });
                            if (!res.ok) {
                              const payload = await res.json().catch(() => ({}));
                              alert(
                                payload.error ||
                                'Unable to complete server account deletion. Please contact support@rozgarx.com.'
                              );
                              return;
                            }
                          }
                        }
                      } catch {
                        alert('Network error while deleting server account. Please try again.');
                        return;
                      }

                      db.deleteCandidateAccount(profile.id);
                      handleSignOut();
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[38px] rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-2xs shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Delete My Account</span>
                  </button>
                </div>
              </div>
            )}
            </TabPanel>
          </main>
        </div>
      </div>

      {/* Razorpay Registration Payment Modal */}
      <RazorpayCheckoutModal
        isOpen={showRazorpayModal}
        onClose={() => setShowRazorpayModal(false)}
        candidateName={profile?.fullName || user?.fullName}
        candidateEmail={profile?.email || user?.email}
        candidateMobile={profile?.mobile}
        onPaymentSuccess={async (res) => {
          await refreshCandidateProfile();
          await loadCandidateEnhancements();
          setPaymentSuccessMsg(
            `${ANNUAL_PASS_PLAN_NAME} activated (${res.receiptNumber || 'Confirmed'})! Paid ₹234.82 (incl. 18% GST). Verified Profile Badge & Resume Builder save are now active.`
          );
        }}
        onPaymentFailure={(reason) => {
          setPaymentError(reason);
        }}
      />

      {/* Resume Preview Modal */}
      {resumePreviewModalOpen && uploadedResume?.previewUrl && (
        <div className="fixed inset-0 z-[125] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white w-full max-w-3xl h-[85vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="min-w-0">
                <h4 className="font-semibold text-sm text-slate-900 truncate">{uploadedResume.fileName}</h4>
                <p className="text-[11px] text-slate-500">Secure Signed Preview</p>
              </div>
              <div className="flex items-center gap-2">
                {uploadedResume.downloadUrl && (
                  <a
                    href={uploadedResume.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setResumePreviewModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                  aria-label="Close resume preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-2">
              {uploadedResume.fileName.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={uploadedResume.previewUrl}
                  title="Resume Preview"
                  className="w-full h-full rounded-xl bg-white border border-slate-200"
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3 bg-white rounded-xl">
                  <FileText className="w-12 h-12 text-indigo-600" />
                  <p className="text-sm font-semibold text-slate-900">{uploadedResume.fileName}</p>
                  <p className="text-xs text-slate-600 max-w-sm">
                    Word documents (DOC/DOCX) open directly via download in Word or Google Docs.
                  </p>
                  <a
                    href={uploadedResume.downloadUrl || uploadedResume.previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" /> Open / Download Document
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
