'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Briefcase,
  Search,
  Building,
  GraduationCap,
  LogIn,
  UserPlus,
  Globe,
  Menu,
  X,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  FileText,
  User,
  Shield,
  CreditCard,
  Phone,
  Mail,
  Home as HomeIcon
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage, Language } from '../../context/LanguageContext';
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY, SUPPORT_HOURS } from '../../lib/legalConstants';
import { NotificationBell } from '../common/NotificationBell';
import { MobileDrawer } from '../common/MobileDrawer';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  onOpenAuth: (mode?: 'login' | 'register_candidate' | 'register_employer') => void;
  onOpenPostJob: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  onOpenAuth,
  onOpenPostJob
}) => {
  const { user, role, isLoggedIn, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  const langRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangDropdownOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangDropdownOpen(false);
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const navLinks = [
    { id: 'home', label: t.home, icon: HomeIcon },
    { id: 'find-jobs', label: t.findJobs, icon: Search },
    { id: 'companies', label: t.companies, icon: Building },
    { id: 'career-advice', label: t.careerAdvice, icon: GraduationCap }
  ];

  const handleMobileNav = (view: string) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  const isCandidateSignedIn = Boolean(isLoggedIn && user?.role === 'candidate');

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 pt-[env(safe-area-inset-top)]">
        {/* Global Customer Support & Legal Compliance Strip (India Consumer Protection E-Commerce Rules) */}
        <div className="bg-slate-900 text-slate-200 text-[11px] border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-1 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 min-w-0">
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="inline-flex items-center gap-1 hover:text-white transition-colors truncate"
              >
                <Mail className="w-3 h-3 text-blue-400 shrink-0" />
                <span>Support: {SUPPORT_EMAIL}</span>
              </a>
              <a
                href={`tel:${SUPPORT_PHONE_DISPLAY.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1 hover:text-white transition-colors whitespace-nowrap"
              >
                <Phone className="w-3 h-3 text-emerald-400 shrink-0" />
                <span>
                  {SUPPORT_PHONE_DISPLAY} <span className="hidden md:inline text-slate-400">({SUPPORT_HOURS})</span>
                </span>
              </a>
            </div>
            <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-300">
              <button type="button" onClick={() => onNavigate('terms-conditions')} className="hover:text-white cursor-pointer">
                Terms
              </button>
              <span className="text-slate-600">•</span>
              <button type="button" onClick={() => onNavigate('privacy-policy')} className="hover:text-white cursor-pointer">
                Privacy
              </button>
              <span className="text-slate-600">•</span>
              <button type="button" onClick={() => onNavigate('refund-policy')} className="hover:text-white cursor-pointer">
                Refund Policy
              </button>
              <span className="text-slate-600">•</span>
              <button type="button" onClick={() => onNavigate('grievance-redressal')} className="hover:text-white cursor-pointer">
                Grievance
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          {/* Logo + Desktop Nav */}
          <div className="flex items-center gap-6 lg:gap-8 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2 sm:gap-2.5 text-left group shrink-0 min-h-[44px]"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs group-hover:bg-blue-700 transition-colors shrink-0">
                <Briefcase className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
                    Rozgar<span className="text-blue-600">X</span>
                  </span>
                  <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0">
                    MH
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 font-medium -mt-0.5 hidden sm:block whitespace-nowrap">
                  36 Districts • Maharashtra Job Portal
                </p>
              </div>
            </button>

            {/* Desktop Navigation Links (1024px+ so 768px tablets never wrap/clip) */}
            <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
              {navLinks.map(link => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => onNavigate(link.id)}
                  className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    currentView === link.id
                      ? 'text-blue-600 bg-blue-50/80'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Right CTA / Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Language Selector on Tablet/Desktop (Mobile gets full 3-language bar inside Drawer so 320px header stays clean) */}
            <div className="relative hidden sm:block" ref={langRef}>
              <button
                type="button"
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className="flex items-center gap-1.5 px-2.5 min-h-[40px] text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-xl border border-slate-200 whitespace-nowrap cursor-pointer"
                aria-label="Change Language"
                aria-expanded={langDropdownOpen}
              >
                <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>
                  {language === 'en' ? 'English' : language === 'mr' ? 'मराठी' : 'हिंदी'}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
              </button>

              {langDropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-36 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1 text-xs">
                  {(['en', 'mr', 'hi'] as Language[]).map(langOpt => (
                    <button
                      key={langOpt}
                      type="button"
                      onClick={() => {
                        setLanguage(langOpt);
                        setLangDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 hover:bg-slate-50 flex items-center justify-between ${
                        language === langOpt ? 'font-bold text-blue-600 bg-blue-50/40' : 'text-slate-700'
                      }`}
                    >
                      <span>{langOpt === 'en' ? 'English' : langOpt === 'mr' ? 'मराठी' : 'हिंदी'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notifications */}
            {isLoggedIn && <NotificationBell />}

            {/* Desktop Post Job Action (Employers & Guests only; hidden for signed-in Students) */}
            {!isCandidateSignedIn && (
              <button
                type="button"
                onClick={onOpenPostJob}
                className="hidden lg:inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-blue-700 bg-blue-50/80 hover:bg-blue-100 rounded-xl border border-blue-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>Post Job</span>
              </button>
            )}

            {/* User Profile or Login/Register */}
            {isLoggedIn && user ? (
              <div className="relative" ref={userRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 p-1.5 min-h-[42px] rounded-xl hover:bg-slate-100 text-left border border-slate-200 cursor-pointer"
                  aria-label="Account menu"
                  aria-expanded={userDropdownOpen}
                >
                  <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs overflow-hidden shrink-0">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      user.fullName.charAt(0)
                    )}
                  </div>
                  <div className="hidden lg:block text-left min-w-0">
                    <p className="text-xs font-semibold text-slate-800 leading-none truncate max-w-[120px]">
                      {user.fullName}
                    </p>
                    <p className="text-[10px] text-slate-500 font-medium capitalize mt-0.5">
                      {user.role.replace('_', ' ')}
                    </p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {userDropdownOpen && (
                  <div className="fixed inset-x-3 top-[4.5rem] sm:inset-x-auto sm:absolute sm:right-0 sm:top-auto sm:mt-2 sm:w-60 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 py-1.5 text-xs">
                    <div className="px-3.5 py-2.5 border-b border-slate-100">
                      <p className="font-semibold text-slate-900 truncate">{user.fullName}</p>
                      <p className="text-slate-500 text-[11px] truncate">{user.email}</p>
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800">
                        {user.role === 'super_admin'
                          ? 'Super Admin'
                          : user.role === 'employer'
                          ? 'Employer Account'
                          : 'Job Seeker'}
                      </span>
                    </div>

                    {user.role === 'candidate' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('candidate-dashboard');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-3.5 min-h-[40px] text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                        >
                          <LayoutDashboard className="w-4 h-4 text-slate-400" />
                          Candidate Dashboard
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('candidate-applications');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-3.5 min-h-[40px] text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                        >
                          <Briefcase className="w-4 h-4 text-slate-400" />
                          My Applications
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('candidate-profile');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-3.5 min-h-[40px] text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                        >
                          <User className="w-4 h-4 text-slate-400" />
                          My Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('candidate-resume');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-3.5 min-h-[40px] text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                        >
                          <FileText className="w-4 h-4 text-slate-400" />
                          My Profile &amp; Resume
                        </button>
                      </>
                    )}

                    {user.role === 'employer' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('employer-dashboard');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-3.5 min-h-[40px] text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                        >
                          <LayoutDashboard className="w-4 h-4 text-slate-400" />
                          Employer Dashboard
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('employer-jobs');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-3.5 min-h-[40px] text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                        >
                          <Briefcase className="w-4 h-4 text-slate-400" />
                          Manage Posted Jobs
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('employer-plans');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-3.5 min-h-[40px] text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                        >
                          <CreditCard className="w-4 h-4 text-slate-400" />
                          Subscription &amp; Credits
                        </button>
                      </>
                    )}

                    {user.role === 'super_admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate('admin-dashboard');
                          setUserDropdownOpen(false);
                        }}
                        className="w-full px-3.5 min-h-[40px] text-left hover:bg-slate-50 flex items-center gap-2.5 text-slate-700"
                      >
                        <Shield className="w-4 h-4 text-slate-400" />
                        Super Admin Panel
                      </button>
                    )}

                    <div className="border-t border-slate-100 my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setUserDropdownOpen(false);
                        onNavigate('home');
                      }}
                      className="w-full px-3.5 min-h-[40px] text-left hover:bg-red-50 text-red-600 flex items-center gap-2.5"
                    >
                      <LogOut className="w-4 h-4 text-red-500" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-3 min-h-[44px] sm:min-h-[40px] text-xs font-semibold text-slate-700 hover:text-blue-600 rounded-xl hover:bg-slate-100 border border-slate-200 sm:border-transparent transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.login}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register_candidate')}
                  className="hidden sm:inline-flex items-center px-3.5 min-h-[40px] text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.register}
                </button>
              </div>
            )}

            {/* Mobile & Tablet Portrait Menu Button (< 1024px) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-in Mobile & Tablet Navigation Drawer */}
      <MobileDrawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="RozgarX Menu"
        subtitle="36 Districts • Maharashtra Portal"
        side="right"
        hideAboveClass="lg:hidden"
        footer={
          !isCandidateSignedIn ? (
            <button
              type="button"
              onClick={() => {
                onOpenPostJob();
                setMobileMenuOpen(false);
              }}
              className="w-full min-h-[44px] px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-sm rounded-xl shadow-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Briefcase className="w-4 h-4 shrink-0" />
              <span>Post a Job Vacancy (Free)</span>
            </button>
          ) : undefined
        }
      >
        {/* Language Picker Segmented Control */}
        <div className="pb-3 mb-2 border-b border-slate-100">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-1">
            Language / भाषा
          </p>
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
            {(['en', 'mr', 'hi'] as Language[]).map(langOpt => (
              <button
                key={langOpt}
                type="button"
                onClick={() => setLanguage(langOpt)}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  language === langOpt
                    ? 'bg-white text-blue-700 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {langOpt === 'en' ? 'English' : langOpt === 'mr' ? 'मराठी' : 'हिंदी'}
              </button>
            ))}
          </div>
        </div>

        {/* Navigation Links */}
        <div className="space-y-1">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 px-1">
            Explore
          </p>
          {navLinks.map(link => {
            const Icon = link.icon;
            const active = currentView === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleMobileNav(link.id)}
                className={`w-full min-h-[44px] text-left px-3.5 text-sm font-semibold rounded-xl flex items-center gap-3 transition-colors ${
                  active
                    ? 'text-blue-700 bg-blue-50 border border-blue-100'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>{link.label}</span>
              </button>
            );
          })}
        </div>

        {/* Account Section */}
        <div className="pt-3 mt-3 border-t border-slate-100 space-y-1.5">
          {isLoggedIn && role === 'candidate' && (
            <>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 px-1">
                Candidate Portal
              </p>
              <button
                type="button"
                onClick={() => handleMobileNav('candidate-dashboard')}
                className="w-full min-h-[44px] text-left px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-xl flex items-center gap-3"
              >
                <LayoutDashboard className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Candidate Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => handleMobileNav('candidate-applications')}
                className="w-full min-h-[44px] text-left px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-xl flex items-center gap-3"
              >
                <Briefcase className="w-4 h-4 text-blue-600 shrink-0" />
                <span>My Applications</span>
              </button>
              <button
                type="button"
                onClick={() => handleMobileNav('candidate-profile')}
                className="w-full min-h-[44px] text-left px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-xl flex items-center gap-3"
              >
                <User className="w-4 h-4 text-blue-600 shrink-0" />
                <span>My Profile</span>
              </button>
              <button
                type="button"
                onClick={() => handleMobileNav('candidate-resume')}
                className="w-full min-h-[44px] text-left px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-xl flex items-center gap-3"
              >
                <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                <span>My Profile &amp; Resume</span>
              </button>
            </>
          )}

          {role === 'employer' && (
            <>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 px-1">
                Employer Portal
              </p>
              <button
                type="button"
                onClick={() => handleMobileNav('employer-dashboard')}
                className="w-full min-h-[44px] text-left px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-xl flex items-center gap-3"
              >
                <LayoutDashboard className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Employer Dashboard</span>
              </button>
            </>
          )}

          {role === 'super_admin' && (
            <button
              type="button"
              onClick={() => handleMobileNav('admin-dashboard')}
              className="w-full min-h-[44px] text-left px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-xl flex items-center gap-3"
            >
              <Shield className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Super Admin Panel</span>
            </button>
          )}

          {isLoggedIn && (
            <button
              type="button"
              onClick={() => {
                logout();
                setMobileMenuOpen(false);
                onNavigate('home');
              }}
              className="w-full min-h-[44px] text-left px-3.5 text-sm font-semibold text-red-600 hover:bg-red-50 rounded-xl flex items-center gap-3"
            >
              <LogOut className="w-4 h-4 text-red-500 shrink-0" />
              <span>Sign Out</span>
            </button>
          )}

          {!isLoggedIn && (
            <div className="space-y-2.5 pt-1">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
                Account
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenAuth('login');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-slate-600 shrink-0" />
                  <span>{t.login}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAuth('register_candidate');
                    setMobileMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>{t.register}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onOpenAuth('register_employer');
                  setMobileMenuOpen(false);
                }}
                className="w-full min-h-[44px] px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Building className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Employer / Recruiter Sign Up</span>
              </button>
            </div>
          )}
        </div>
      </MobileDrawer>
    </>
  );
};
