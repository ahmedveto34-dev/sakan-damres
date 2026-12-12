import { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type ActiveView = 'explore' | 'request' | 'pricing' | 'broker' | 'admin';

interface NavbarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  isSignedIn: boolean;
  onPrimaryAction: () => void;
}

export function Navbar({
  activeView,
  onNavigate,
  isSignedIn,
  onPrimaryAction,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: ActiveView; label: string }[] = [
    { id: 'explore', label: 'تصفح السكن' },
    { id: 'request', label: 'اطلب سكنك' },
    { id: 'pricing', label: 'باقات السماسرة' },
    { id: 'broker', label: 'لوحة السمسار' },
    { id: 'admin', label: 'إدارة المنصة' },
  ];

  const handleNav = (view: ActiveView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B1320]/95 backdrop-blur-md border-b border-[#C69B4B]/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('explore')}
          className="font-display text-xl font-extrabold tracking-tight text-white hover:text-[#E5C787] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69B4B] rounded"
        >
          سكن دماريس
        </button>

        {/* Zone 2: 5 Clean Single-Line Nav Links */}
        <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-7">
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

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-sm font-semibold text-[#0B1320] bg-[#D9B56D] hover:bg-[#E5C787] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1320] focus-visible:ring-[#D9B56D]"
          >
            {isSignedIn ? 'أضف إعلانك' : 'تسجيل الدخول'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="قائمة التنقل"
            aria-expanded={mobileOpen}
            className="md:hidden p-2 text-slate-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="قائمة الجوال"
          className="md:hidden border-t border-white/10 bg-[#0B1320] px-4 py-3 flex flex-col gap-1"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white/10 text-[#E5C787] font-semibold'
                    : 'text-slate-200 hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
