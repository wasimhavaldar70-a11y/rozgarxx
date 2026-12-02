'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserRole, CandidateProfile, Company } from '../types';
import { db } from '../services/db';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { isOtpVerificationDisabled } from '../lib/otpConfig';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl?: string;
  employerId?: string;
  candidateId?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  role: UserRole;
  isLoggedIn: boolean;
  authReady: boolean;
  candidateProfile: CandidateProfile | null;
  companyProfile: Company | null;
  savedJobIds: string[];
  toggleSaveJob: (jobId: string) => void;
  isJobSaved: (jobId: string) => boolean;
  loginAs: (
    role: UserRole,
    customEmail?: string,
    customName?: string,
    customAvatar?: string,
    customUserId?: string
  ) => void;
  logout: () => void;
  registerCandidate: (data: { fullName: string; email: string; mobile: string; district: string; city: string; registrationFeePaid?: boolean }) => void;
  registerEmployer: (data: { ownerName: string; companyName: string; email: string; mobile: string; district: string; city: string; industry: string }) => void;
  refreshCandidateProfile: () => Promise<void>;
  activateCandidateAccess: (candidateIdOrUserId: string, paid?: boolean) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize uniformly to null on SSR & initial client render to avoid hydration mismatches (#418)
  const [user, setUser] = useState<AuthUser | null>(null);
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('mahajobs_current_user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
      const storedSaved = localStorage.getItem('mahajobs_saved_jobs');
      if (storedSaved) {
        const parsedSaved = JSON.parse(storedSaved);
        if (Array.isArray(parsedSaved)) setSavedJobIds(parsedSaved);
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setAuthReady(true);
    }
  }, []);

  const [candidateProfile, setCandidateProfile] = useState<CandidateProfile | null>(null);
  const [companyProfile, setCompanyProfile] = useState<Company | null>(null);

  const syncCandidateFromSupabase = async (authUser: AuthUser | null) => {
    if (!authUser || authUser.role !== 'candidate') return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const sessionUser = sessionData?.session?.user;
      const accessToken = sessionData?.session?.access_token;
      if (!sessionUser) return;

      // Primary: hydrate full signed profile (avatar, CV metadata, education, experience, skills, completion %)
      if (accessToken && typeof fetch !== 'undefined') {
        try {
          const res = await fetch('/api/candidate/profile', {
            headers: { Authorization: `Bearer ${accessToken}` }
          });
          if (res.ok) {
            const payload = await res.json();
            if (payload?.success && payload?.profile) {
              const hydrated: CandidateProfile = {
                ...payload.profile,
                phoneVerified: payload.profile.phoneVerified ?? !isOtpVerificationDisabled()
              };
              const synced = db.upsertSyncedCandidate(hydrated);
              setCandidateProfile(synced);
              if (hydrated.profilePhoto) {
                setUser((prev) =>
                  prev && prev.id === authUser.id && prev.avatarUrl !== hydrated.profilePhoto
                    ? { ...prev, avatarUrl: hydrated.profilePhoto, candidateId: hydrated.id }
                    : prev
                );
              }
              return;
            }
          }
        } catch {
          // Fall back to direct query if API transient error occurs
        }
      }

      const { data: row } = await supabase
        .from('candidates')
        .select('id, profile_id, full_name, email, mobile, district, city, address, profile_photo_url, profile_photo_path, resume_url, resume_file_name, resume_uploaded_at, profile_completion_pct, is_discoverable, registration_fee_paid, registration_paid_at, registration_expires_at, is_suspended, created_at, updated_at')
        .eq('profile_id', sessionUser.id)
        .maybeSingle();

      if (row) {
        const existingLocal = db.getCandidateById(row.id) || db.getCandidateById(sessionUser.id);
        const { data: skillRows } = await supabase
          .from('candidate_skills')
          .select('skill_name')
          .eq('candidate_id', row.id);
        const fetchedSkills = Array.isArray(skillRows) && skillRows.length > 0
          ? skillRows.map(s => s.skill_name)
          : (existingLocal?.skills || []);

        const merged: CandidateProfile = {
          id: row.id,
          userId: row.profile_id || sessionUser.id,
          fullName: row.full_name || authUser.fullName,
          email: row.email || authUser.email,
          mobile: row.mobile || '',
          address: row.address || existingLocal?.address || '',
          district: row.district || 'Pune',
          city: row.city || row.district || 'Pune',
          pincode: existingLocal?.pincode || '',
          profilePhoto: row.profile_photo_url || existingLocal?.profilePhoto,
          profilePhotoPath: row.profile_photo_path || existingLocal?.profilePhotoPath,
          resumeUrl: row.resume_url || existingLocal?.resumeUrl,
          resumeFileName: row.resume_file_name || existingLocal?.resumeFileName,
          resumeUploadedAt: row.resume_uploaded_at || existingLocal?.resumeUploadedAt,
          profileCompletionPct: row.profile_completion_pct ?? existingLocal?.profileCompletionPct,
          education: existingLocal?.education || {
            id: `edu_${row.id}`,
            highestQualification: 'Graduate',
            degreeName: '',
            institute: '',
            passingYear: ''
          },
          experience: existingLocal?.experience || {
            id: `exp_${row.id}`,
            isFresher: true,
            totalExperienceYears: 0,
            expectedSalary: 0
          },
          skills: fetchedSkills,
          languagesKnown: existingLocal?.languagesKnown || ['Marathi', 'English'],
          preferredJobRoles: existingLocal?.preferredJobRoles || [],
          preferredDistricts: existingLocal?.preferredDistricts || [row.district || 'Pune'],
          resumeSummary: existingLocal?.resumeSummary,
          isDiscoverable: row.is_discoverable ?? true,
          phoneVerified: existingLocal?.phoneVerified ?? !isOtpVerificationDisabled(),
          registrationFeePaid: Boolean(row.registration_fee_paid),
          registrationPaidAt: row.registration_paid_at || undefined,
          registrationExpiresAt: row.registration_expires_at || undefined,
          isSuspended: Boolean(row.is_suspended),
          createdAt: row.created_at || new Date().toISOString(),
          updatedAt: row.updated_at || new Date().toISOString()
        };
        const synced = db.upsertSyncedCandidate(merged);
        setCandidateProfile(synced);
      }
    } catch {
      // Ignore transient sync errors; local state remains intact
    }
  };

  const syncEmployerFromSupabase = async (authUser: AuthUser | null) => {
    if (!authUser || authUser.role !== 'employer') return;
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const sessionUser = sessionData?.session?.user;
      if (!sessionUser) return;

      const { data: empRow } = await supabase
        .from('employers')
        .select('id')
        .eq('profile_id', sessionUser.id)
        .maybeSingle();

      if (!empRow?.id) return;

      const { data: compRow } = await supabase
        .from('companies')
        .select('id, employer_id, name, tagline, logo_url, about, industry, company_type, company_size, district, city, address, pincode, website, contact_email, contact_phone, verification_status, verification_notes, created_at, updated_at')
        .eq('employer_id', empRow.id)
        .maybeSingle();

      if (compRow) {
        const syncedCompany: Company = {
          id: compRow.id,
          employerId: compRow.employer_id,
          name: compRow.name,
          tagline: compRow.tagline || '',
          logoUrl: compRow.logo_url || undefined,
          about: compRow.about || '',
          industry: compRow.industry || 'General',
          companyType: compRow.company_type || 'Private Limited',
          companySize: compRow.company_size || '10-50 Employees',
          district: compRow.district || 'Pune',
          city: compRow.city || '',
          address: compRow.address || '',
          pincode: compRow.pincode || '',
          website: compRow.website || undefined,
          contactEmail: compRow.contact_email || authUser.email,
          contactPhone: compRow.contact_phone || '',
          verificationStatus: compRow.verification_status || 'Pending',
          verificationNotes: compRow.verification_notes || undefined,
          createdAt: compRow.created_at || new Date().toISOString(),
          updatedAt: compRow.updated_at || new Date().toISOString()
        };
        db.updateCompany(syncedCompany.id, syncedCompany);
        setCompanyProfile(syncedCompany);
      }
    } catch {
      // Ignore transient errors
    }
  };

  useEffect(() => {
    if (user?.role === 'candidate') {
      const localCand =
        (user.candidateId && db.getCandidateById(user.candidateId)) ||
        db.getCandidates().find(c => c.userId === user.id || c.email.toLowerCase() === user.email.toLowerCase()) ||
        null;
      setCandidateProfile(localCand);
      syncCandidateFromSupabase(user);
    } else if (user?.role === 'employer') {
      const localComp =
        (user.employerId && db.getCompanyById(user.employerId)) ||
        db.getCompanies().find(c => c.contactEmail.toLowerCase() === user.email.toLowerCase()) ||
        null;
      setCompanyProfile(localComp);
      syncEmployerFromSupabase(user);
    } else {
      setCandidateProfile(null);
      setCompanyProfile(null);
    }
  }, [user]);

  const refreshCandidateProfile = async () => {
    await syncCandidateFromSupabase(user);
  };

  const activateCandidateAccess = (candidateIdOrUserId: string, paid = true) => {
    const updated = db.activateCandidateRegistrationFee(candidateIdOrUserId, paid);
    if (updated) {
      setCandidateProfile({ ...updated });
    } else if (candidateProfile) {
      const next = { ...candidateProfile, registrationFeePaid: paid, registrationPaidAt: new Date().toISOString() };
      db.upsertSyncedCandidate(next);
      setCandidateProfile(next);
    }
  };

  const toggleSaveJob = (jobId: string) => {
    setSavedJobIds(prev => {
      const next = prev.includes(jobId) ? prev.filter(id => id !== jobId) : [...prev, jobId];
      if (typeof window !== 'undefined') {
        localStorage.setItem('mahajobs_saved_jobs', JSON.stringify(next));
      }
      return next;
    });
  };

  const isJobSaved = (jobId: string) => savedJobIds.includes(jobId);

  const loginAs = (
    role: UserRole,
    customEmail?: string,
    customName?: string,
    customAvatar?: string,
    customUserId?: string
  ) => {
    const email = customEmail || '';
    const userId = customUserId || `user_${Date.now()}`;
    const name = customName || (email ? email.split('@')[0] : 'User');

    let newUser: AuthUser;

    if (role === 'super_admin') {
      newUser = {
        id: userId,
        email,
        fullName: name,
        role: 'super_admin',
        avatarUrl: customAvatar
      };
      setUser(newUser);
    } else if (role === 'employer') {
      const comp = db.getCompanies().find(c => c.contactEmail.toLowerCase() === email.toLowerCase());
      newUser = {
        id: userId,
        email,
        fullName: name,
        role: 'employer',
        employerId: comp?.id || userId,
        avatarUrl: customAvatar || comp?.logoUrl
      };
      setUser(newUser);
      if (comp) setCompanyProfile(comp);
    } else {
      const cand = db.getCandidates().find(c => c.email.toLowerCase() === email.toLowerCase());
      newUser = {
        id: userId,
        email,
        fullName: name,
        role: 'candidate',
        candidateId: cand?.id,
        avatarUrl: customAvatar || cand?.profilePhoto
      };
      setUser(newUser);
      if (cand) setCandidateProfile(cand);
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem('mahajobs_current_user', JSON.stringify(newUser));
    }
  };

  const registerCandidate = (data: {
    fullName: string;
    email: string;
    mobile: string;
    district: string;
    city: string;
    registrationFeePaid?: boolean;
  }) => {
    const newUserId = `user_cand_${Date.now()}`;
    const newCandId = `cand_${Date.now()}`;
    const newProfile: CandidateProfile = {
      id: newCandId,
      userId: newUserId,
      fullName: data.fullName,
      email: data.email,
      mobile: data.mobile,
      address: `${data.city}, ${data.district}`,
      district: data.district,
      city: data.city,
      pincode: '',
      education: {
        id: `edu_${Date.now()}`,
        highestQualification: '',
        degreeName: '',
        institute: '',
        passingYear: '',
        percentageOrCgpa: ''
      },
      experience: {
        id: `exp_${Date.now()}`,
        isFresher: true,
        totalExperienceYears: 0,
        expectedSalary: 0
      },
      skills: [],
      languagesKnown: ['Marathi', 'English'],
      preferredJobRoles: [],
      preferredDistricts: [data.district],
      isDiscoverable: true,
      phoneVerified: !isOtpVerificationDisabled(),
      registrationFeePaid: data.registrationFeePaid ?? false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.updateCandidateProfile(newCandId, newProfile);
    const authUser: AuthUser = {
      id: newUserId,
      email: data.email,
      fullName: data.fullName,
      role: 'candidate',
      candidateId: newCandId
    };
    setUser(authUser);
    setCandidateProfile(newProfile);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mahajobs_current_user', JSON.stringify(authUser));
    }
  };

  const registerEmployer = (data: {
    ownerName: string;
    companyName: string;
    email: string;
    mobile: string;
    district: string;
    city: string;
    industry: string;
  }) => {
    const newEmpId = `emp_${Date.now()}`;
    const newCompId = `comp_${Date.now()}`;
    const newComp: Company = {
      id: newCompId,
      employerId: newEmpId,
      name: data.companyName,
      tagline: 'Registered Employer in Maharashtra',
      about: `Company registered in ${data.city}, ${data.district}. Actively hiring local talent.`,
      industry: data.industry,
      companyType: 'Private Limited',
      companySize: '10-50 Employees',
      district: data.district,
      city: data.city,
      address: `${data.city}, ${data.district}`,
      pincode: '',
      contactEmail: data.email,
      contactPhone: data.mobile,
      verificationStatus: 'Pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Save company into db
    db.updateCompany(newCompId, newComp);

    // Give default Free Starter plan with 1 credit
    db.getEmployerSubscription(newEmpId);

    const authUser: AuthUser = {
      id: newEmpId,
      email: data.email,
      fullName: data.ownerName,
      role: 'employer',
      employerId: newEmpId
    };
    setUser(authUser);
    setCompanyProfile(newComp);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mahajobs_current_user', JSON.stringify(authUser));
    }
  };

  const logout = () => {
    setUser(null);
    setCandidateProfile(null);
    setCompanyProfile(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('mahajobs_current_user');
      localStorage.removeItem('mahajobs_saved_jobs');
      if (typeof document !== 'undefined') {
        document.cookie = 'mahajobs_admin_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax;';
        document.cookie = 'mahajobs_admin_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax;';
      }
      const path = window.location.pathname.toLowerCase();
      if (
        path.includes('dashboard') ||
        path.includes('candidate') ||
        path.includes('employer') ||
        path.includes('admin')
      ) {
        window.history.pushState({ view: 'home' }, '', '/');
      }
    }
    if (typeof window !== 'undefined') {
      fetch('/api/auth/admin-session', { method: 'DELETE' }).catch(() => {});
    }
    if (isSupabaseConfigured && supabase) {
      supabase.auth.signOut().catch(() => {});
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || 'candidate',
        isLoggedIn: Boolean(user),
        authReady,
        candidateProfile,
        companyProfile,
        savedJobIds,
        toggleSaveJob,
        isJobSaved,
        loginAs,
        logout,
        registerCandidate,
        registerEmployer,
        refreshCandidateProfile,
        activateCandidateAccess
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
