'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
  Languages,
  Check,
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
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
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
      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b pt-[env(safe-area-inset-top)] transition-[background-color,box-shadow,border-color] duration-300 ${
          scrolled ? 'bg-white/90 border-line shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)]' : 'bg-white/70 border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          {/* Logo + Desktop Nav */}
          <div className="flex items-center gap-6 lg:gap-8 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2 sm:gap-2.5 text-left group shrink-0 min-h-[44px]"
            >
              <div
                aria-hidden="true"
                className="w-9 h-9 rounded-xl bg-ink flex items-center justify-center shrink-0 group-hover:bg-blue-600 transition-colors duration-300"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 8l8-4 8 4" />
                  <path d="M4 13l8-4 8 4" />
                  <path d="M4 18l8-4 8 4" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xl font-semibold text-ink whitespace-nowrap leading-none tracking-tight">
                    Rozgar<span className="text-blue-600">X</span>
                  </span>
                </div>

              </div>
            </button>

            {/* Desktop Navigation Links (1024px+ so 768px tablets never wrap/clip) */}
            <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
              {navLinks.map(link => {
                const on = currentView === link.id;
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => onNavigate(link.id)}
                    aria-current={on ? 'page' : undefined}
                    className={`relative px-2.5 xl:px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      on ? 'text-ink' : 'text-slate-500 hover:text-ink'
                    }`}
                  >
                    {link.label}
                    {on && (
                      <motion.span
                        layoutId="nav-underline"
                        className="absolute left-3 right-3 -bottom-0.5 h-[3px] rounded-full bg-gradient-hero"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                  </button>
                );
              })}
              {!isLoggedIn && (
                <button
                  type="button"
                  onClick={() => onOpenAuth('register_employer')}
                  className="hidden xl:inline-flex px-3 py-2 text-sm font-medium text-slate-500 hover:text-ink transition-colors whitespace-nowrap cursor-pointer"
                >
                  For employers
                </button>
              )}
            </nav>
          </div>

          {/* Right CTA / Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Language selector (tablet/desktop; mobile gets it in the drawer) */}
            <div className="relative hidden sm:block" ref={langRef}>
              <button
                type="button"
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className={`flex items-center gap-2 pl-1.5 pr-3 min-h-[42px] rounded-full border text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  langDropdownOpen ? 'border-ink bg-paper' : 'border-line hover:border-slate-400'
                }`}
                aria-label="Change language"
                aria-haspopup="listbox"
                aria-expanded={langDropdownOpen}
              >
                <span className="w-7 h-7 rounded-full bg-gradient-hero text-white flex items-center justify-center">
                  <Languages className="w-3.5 h-3.5" />
                </span>
                <span className="text-ink">{language === 'en' ? 'EN' : language === 'mr' ? 'मराठी' : 'हिंदी'}</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${langDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {langDropdownOpen && (
                  <motion.div
                    role="listbox"
                    aria-label="Language"
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 mt-2 w-56 origin-top-right bg-white border border-line rounded-2xl shadow-[0_24px_50px_-20px_rgba(15,23,42,0.35)] z-50 p-1.5"
                  >
                    <p className="px-3 pt-2 pb-1.5 text-[11px] text-slate-400">Choose your language</p>
                    {(['en', 'mr', 'hi'] as Language[]).map(langOpt => {
                      const on = language === langOpt;
                      const label = { en: ['English', 'English', 'EN'], mr: ['मराठी', 'Marathi', 'म'], hi: ['हिंदी', 'Hindi', 'हि'] }[langOpt];
                      return (
                        <button
                          key={langOpt}
                          type="button"
                          role="option"
                          aria-selected={on}
                          onClick={() => {
                            setLanguage(langOpt);
                            setLangDropdownOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left cursor-pointer transition-colors ${
                            on ? 'bg-paper' : 'hover:bg-paper'
                          }`}
                        >
                          <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold ${on ? 'bg-ink text-white' : 'bg-paper text-slate-600 border border-line'}`}>
                            {label[2]}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm font-medium text-ink">{label[0]}</span>
                            <span className="block text-[11px] text-slate-400">{label[1]}</span>
                          </span>
                          {on && <Check className="w-4 h-4 text-blue-600" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Notifications */}
            {isLoggedIn && <NotificationBell />}

            {/* Desktop Post Job Action (Employers & Guests only; hidden for signed-in Students) */}
            {!isCandidateSignedIn && (
              <button
                type="button"
                onClick={onOpenPostJob}
                className="hidden lg:inline-flex items-center gap-1.5 px-4 min-h-[42px] text-sm font-medium text-ink hover:text-blue-600 rounded-full border border-line transition-colors whitespace-nowrap cursor-pointer"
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
                  className={`flex items-center gap-2.5 pl-1 pr-2.5 lg:pr-3.5 min-h-[44px] rounded-full border text-left cursor-pointer transition-colors ${
                    userDropdownOpen ? 'border-ink bg-paper' : 'border-line hover:border-slate-400'
                  }`}
                  aria-label="Account menu"
                  aria-expanded={userDropdownOpen}
                >
                  <span className="p-[2px] rounded-full bg-gradient-hero shrink-0">
                    <span className="w-8 h-8 rounded-full bg-white p-[2px] flex">
                      <span className="w-full h-full rounded-full bg-ink text-white flex items-center justify-center font-semibold text-xs overflow-hidden">
                        {user.avatarUrl ? (
                          <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          user.fullName.charAt(0).toUpperCase()
                        )}
                      </span>
                    </span>
                  </span>
                  <span className="hidden lg:block text-left min-w-0">
                    <span className="block text-sm font-medium text-ink leading-tight truncate max-w-[130px]">{user.fullName}</span>
                    <span className="block text-[11px] text-slate-400 leading-tight">
                      {user.role === 'super_admin' ? 'Admin' : user.role === 'employer' ? 'Employer' : 'Job seeker'}
                    </span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${userDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {userDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.16 }}
                    className="fixed inset-x-3 top-[4.5rem] sm:inset-x-auto sm:absolute sm:right-0 sm:top-auto sm:mt-2 sm:w-72 origin-top-right bg-white border border-line rounded-2xl shadow-[0_24px_50px_-20px_rgba(15,23,42,0.35)] z-50 p-1.5 text-sm"
                  >
                    <div className="relative overflow-hidden rounded-xl p-3.5 mb-1 bg-ink text-white">
                      <div aria-hidden="true" className="absolute -right-10 -top-10 w-32 h-32 rounded-full bg-gradient-hero opacity-60 blur-2xl" />
                      <div className="relative flex items-center gap-3">
                        <span className="w-11 h-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center font-semibold overflow-hidden shrink-0">
                          {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" /> : user.fullName.charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold truncate">{user.fullName}</span>
                          <span className="block text-xs text-slate-300 truncate">{user.email}</span>
                        </span>
                      </div>
                      <span className="relative inline-block mt-3 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/15">
                        {user.role === 'super_admin' ? 'Super admin' : user.role === 'employer' ? 'Employer account' : 'Job seeker'}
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
                          className="w-full px-2.5 min-h-[44px] rounded-xl text-left hover:bg-paper flex items-center gap-3 text-ink cursor-pointer transition-colors"
                        >
                          <span className="w-8 h-8 rounded-lg bg-paper flex items-center justify-center"><LayoutDashboard className="w-4 h-4 text-slate-600" /></span>
                          Candidate Dashboard
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('candidate-applications');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-2.5 min-h-[44px] rounded-xl text-left hover:bg-paper flex items-center gap-3 text-ink cursor-pointer transition-colors"
                        >
                          <span className="w-8 h-8 rounded-lg bg-paper flex items-center justify-center"><Briefcase className="w-4 h-4 text-slate-600" /></span>
                          My Applications
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('candidate-profile');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-2.5 min-h-[44px] rounded-xl text-left hover:bg-paper flex items-center gap-3 text-ink cursor-pointer transition-colors"
                        >
                          <span className="w-8 h-8 rounded-lg bg-paper flex items-center justify-center"><User className="w-4 h-4 text-slate-600" /></span>
                          My Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('candidate-resume');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-2.5 min-h-[44px] rounded-xl text-left hover:bg-paper flex items-center gap-3 text-ink cursor-pointer transition-colors"
                        >
                          <span className="w-8 h-8 rounded-lg bg-paper flex items-center justify-center"><FileText className="w-4 h-4 text-slate-600" /></span>
                          My Resume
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
                          className="w-full px-2.5 min-h-[44px] rounded-xl text-left hover:bg-paper flex items-center gap-3 text-ink cursor-pointer transition-colors"
                        >
                          <span className="w-8 h-8 rounded-lg bg-paper flex items-center justify-center"><LayoutDashboard className="w-4 h-4 text-slate-600" /></span>
                          Employer Dashboard
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('employer-jobs');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-2.5 min-h-[44px] rounded-xl text-left hover:bg-paper flex items-center gap-3 text-ink cursor-pointer transition-colors"
                        >
                          <span className="w-8 h-8 rounded-lg bg-paper flex items-center justify-center"><Briefcase className="w-4 h-4 text-slate-600" /></span>
                          Manage Posted Jobs
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('employer-plans');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full px-2.5 min-h-[44px] rounded-xl text-left hover:bg-paper flex items-center gap-3 text-ink cursor-pointer transition-colors"
                        >
                          <span className="w-8 h-8 rounded-lg bg-paper flex items-center justify-center"><CreditCard className="w-4 h-4 text-slate-600" /></span>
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
                        className="w-full px-2.5 min-h-[44px] rounded-xl text-left hover:bg-paper flex items-center gap-3 text-ink cursor-pointer transition-colors"
                      >
                        <span className="w-8 h-8 rounded-lg bg-paper flex items-center justify-center"><Shield className="w-4 h-4 text-slate-600" /></span>
                        Super Admin Panel
                      </button>
                    )}

                    <div className="border-t border-line my-1.5" />

                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setUserDropdownOpen(false);
                        onNavigate('home');
                      }}
                      className="w-full px-2.5 min-h-[44px] rounded-xl text-left hover:bg-red-50 text-red-600 flex items-center gap-3 cursor-pointer transition-colors"
                    >
                      <span className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center">
                        <LogOut className="w-4 h-4 text-red-500" />
                      </span>
                      Sign out
                    </button>
                  </motion.div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-4 min-h-[42px] text-sm font-medium text-ink hover:text-blue-600 rounded-full transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.login}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register_candidate')}
                  className="hidden sm:inline-flex items-center px-5 min-h-[42px] text-sm font-medium text-white bg-ink hover:bg-slate-800 rounded-full transition-colors whitespace-nowrap cursor-pointer"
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
              className="w-full min-h-[44px] px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-sm rounded-xl shadow-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Briefcase className="w-4 h-4 shrink-0" />
              <span>Post a Job Vacancy (Free)</span>
            </button>
          ) : undefined
        }
      >
        {/* Language Picker Segmented Control */}
        <div className="pb-3 mb-2 border-b border-slate-100">
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2 px-1">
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
                    ? 'bg-white text-blue-700 shadow-2xs font-semibold'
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
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1 px-1">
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
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1 px-1">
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
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1 px-1">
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
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-1">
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
