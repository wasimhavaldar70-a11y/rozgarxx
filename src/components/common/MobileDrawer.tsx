'use client';

import React, { useEffect, useRef } from 'react';
import { X, Menu, LogOut, ChevronDown } from 'lucide-react';

let activeScrollLocks = 0;
let previousBodyOverflow = '';

/**
 * Shared scroll lock + Escape key hook for drawers and modals.
 * Reference-counted so nested transitions restore document scrolling cleanly.
 */
export function useModalBehavior(isOpen: boolean, onClose?: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    if (activeScrollLocks === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeScrollLocks += 1;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onCloseRef.current) {
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      activeScrollLocks = Math.max(0, activeScrollLocks - 1);
      if (activeScrollLocks === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }
    };
  }, [isOpen]);
}

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  side?: 'left' | 'right';
  children: React.ReactNode;
  footer?: React.ReactNode;
  hideAboveClass?: string;
}

/**
 * Accessible mobile slide-over drawer with smooth CSS transform/opacity,
 * backdrop dismiss, body scroll lock, and iOS safe-area insets.
 */
export const MobileDrawer: React.FC<MobileDrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  side = 'right',
  children,
  footer,
  hideAboveClass = 'lg:hidden'
}) => {
  useModalBehavior(isOpen, onClose);

  return (
    <div
      className={`fixed inset-0 z-50 ${hideAboveClass} transition-all duration-200 ${
        isOpen ? 'visible pointer-events-auto opacity-100' : 'invisible pointer-events-none opacity-0'
      }`}
      aria-hidden={!isOpen}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/55 backdrop-blur-xs"
      />

      {/* Panel */}
      <div
        role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen ? 'true' : undefined}
        aria-label={title}
        className={`absolute top-0 bottom-0 ${
          side === 'left' ? 'left-0 border-r' : 'right-0 border-l'
        } w-[min(86vw,340px)] bg-white border-slate-200 shadow-2xl flex flex-col overscroll-contain transition-transform duration-200 ease-out pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ${
          isOpen
            ? 'translate-x-0'
            : side === 'left'
            ? '-translate-x-full'
            : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200 bg-slate-50/80 shrink-0">
          <div className="min-w-0">
            <h2 className="font-bold text-slate-900 text-base truncate">{title}</h2>
            {subtitle && (
              <p className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
          {children}
        </div>

        {/* Optional Footer */}
        {footer && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardMobileNavProps {
  drawerOpen: boolean;
  onDrawerOpenChange: (open: boolean) => void;
  drawerTitle: string;
  drawerSubtitle?: string;
  links: DashboardNavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  onSignOut?: () => void;
  darkActiveTab?: boolean;
}

/**
 * Shared mobile & tablet (<1024px) dashboard workspace bar + slide-in navigation drawer
 * with scrollable quick-tab pills and body scroll lock.
 */
export const DashboardMobileNav: React.FC<DashboardMobileNavProps> = ({
  drawerOpen,
  onDrawerOpenChange,
  drawerTitle,
  drawerSubtitle,
  links,
  activeTab,
  onSelectTab,
  onSignOut,
  darkActiveTab = false
}) => {
  const activeItem = links.find(l => l.id === activeTab) || links[0];
  const ActiveIcon = activeItem?.icon;

  return (
    <>
      {/* Mobile/Tablet Workspace Bar (< 1024px) */}
      <div className="lg:hidden mb-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onDrawerOpenChange(true)}
            aria-label={`Open ${drawerTitle} menu`}
            aria-expanded={drawerOpen}
            className="w-full min-h-[46px] px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-2xl shadow-2xs flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Menu className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Workspace Menu
                </span>
                <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 truncate">
                  {ActiveIcon && <ActiveIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                  <span className="truncate">{activeItem?.label}</span>
                </span>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>

        {/* Horizontal Swipe Quick-Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
          {links.map(link => {
            const Icon = link.icon;
            const isActive = activeTab === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onSelectTab(link.id)}
                className={`px-3 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  isActive
                    ? darkActiveTab
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                      : 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{link.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Left Slide-In Dashboard Drawer */}
      <MobileDrawer
        isOpen={drawerOpen}
        onClose={() => onDrawerOpenChange(false)}
        title={drawerTitle}
        subtitle={drawerSubtitle}
        side="left"
        hideAboveClass="lg:hidden"
        footer={
          onSignOut ? (
            <button
              type="button"
              onClick={() => {
                onDrawerOpenChange(false);
                onSignOut();
              }}
              className="w-full min-h-[44px] px-3.5 text-sm font-semibold text-red-600 hover:bg-red-50 rounded-xl flex items-center gap-2.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-red-500 shrink-0" />
              <span>Sign Out</span>
            </button>
          ) : undefined
        }
      >
        <div className="space-y-1">
          {links.map(link => {
            const Icon = link.icon;
            const isActive = activeTab === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => {
                  onSelectTab(link.id);
                  onDrawerOpenChange(false);
                }}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 text-sm font-semibold rounded-xl text-left transition-colors cursor-pointer ${
                  isActive
                    ? darkActiveTab
                      ? 'bg-blue-600 text-white'
                      : 'bg-blue-50 text-blue-700 border border-blue-100'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{link.label}</span>
              </button>
            );
          })}
        </div>
      </MobileDrawer>
    </>
  );
};
