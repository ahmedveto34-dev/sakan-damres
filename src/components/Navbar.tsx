import { useState } from 'react';
import { Building2, ClipboardList, Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveView = 'explore' | 'request' | 'admin';

interface NavbarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
}

export function Navbar({ activeView, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: ActiveView; label: string; shortLabel: string; icon: typeof Building2 }[] = [
    { id: 'explore', label: 'تصفح السكن', shortLabel: 'الوحدات', icon: Building2 },
    { id: 'request', label: 'اطلب سكنك', shortLabel: 'اطلب سكنك', icon: ClipboardList },
  ];

  const handleNav = (view: ActiveView) => {
    onNavigate(view);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#0B1320]/95 backdrop-blur-md border-b border-[#C69B4B]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Emblem & Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('explore')}
            className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white hover:text-[#E5C787] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69B4B] rounded-xl min-h-[44px] flex items-center gap-2.5"
          >
            <BrandLogo size="md" />
            <span>سكن دماريس</span>
          </button>

          {/* Zone 2: Clean Public Nav Links (Laptop & Tablet) */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-6 lg:gap-8"
          >
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69B4B] rounded ${
                    isActive
                      ? 'text-[#E5C787] font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[21px] h-0.5 bg-[#C69B4B]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install App + Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <PWAInstallButton variant="navbar" />
            <button
              type="button"
              onClick={() => handleNav(activeView === 'request' ? 'explore' : 'request')}
              className="px-3.5 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-[#0B1320] bg-[#D9B56D] hover:bg-[#E5C787] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1320] focus-visible:ring-[#D9B56D]"
            >
              {activeView === 'request' ? 'تصفح الوحدات' : 'اطلب سكنك الآن'}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="قائمة التنقل"
              aria-expanded={mobileOpen}
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Full Navigation Drawer */}
        {mobileOpen && (
          <nav
            aria-label="قائمة الجوال"
            className="md:hidden border-t border-white/10 bg-[#0B1320] px-4 py-3 flex flex-col gap-1.5 shadow-xl"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 text-right px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white/10 text-[#E5C787] font-semibold'
                      : 'text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <div className="pt-1">
              <PWAInstallButton variant="drawer" />
            </div>
          </nav>
        )}
      </header>

      {/* Mobile Ergonomic Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="التنقل السريع للجوال"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B1320]/95 backdrop-blur-md border-t border-[#C69B4B]/25 pb-safe"
      >
        <div className="grid grid-cols-2 h-14">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-none ${
                  isActive ? 'text-[#E5C787]' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
