import { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { BrandLogo } from './BrandLogo';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'drawer' | 'footer';
}

export function PWAInstallButton({ variant = 'navbar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const buttonClass =
    variant === 'navbar'
      ? 'hidden sm:inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#E5C787] bg-white/8 hover:bg-white/15 border border-[#D9B56D]/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'drawer'
        ? 'w-full min-h-[44px] flex items-center gap-3 text-right px-3.5 py-2.5 rounded-lg text-sm font-semibold text-[#E5C787] bg-white/8 hover:bg-white/15 border border-[#D9B56D]/30 transition-colors cursor-pointer'
        : 'min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#E5C787] bg-white/5 hover:bg-white/12 border border-[#D9B56D]/35 rounded-xl transition-colors whitespace-nowrap cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        {isIOS ? (
          <Smartphone className="w-4 h-4 shrink-0" />
        ) : (
          <Download className="w-4 h-4 shrink-0" />
        )}
        <span>تثبيت التطبيق</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-[#E5E0D5] p-6 shadow-xl text-right space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <BrandLogo size="lg" />
                <div>
                  <h3
                    id="ios-install-title"
                    className="font-display text-base font-extrabold text-[#0B1320]"
                  >
                    تثبيت تطبيق سكن دماريس
                  </h3>
                  <p className="text-xs text-stone-500">على الآيفون والآيباد (Safari)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="إغلاق"
                className="w-9 h-9 flex items-center justify-center rounded-lg text-stone-500 hover:bg-[#EFECE4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-sm text-stone-700 leading-relaxed list-decimal list-inside">
              <li>
                اضغط على زر المشاركة <Share className="inline w-4 h-4 text-[#0D3B2E] mx-0.5" /> في أسفل متصفح Safari.
              </li>
              <li>
                اختر <strong className="text-[#0B1320]">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
              </li>
              <li>
                اضغط <strong className="text-[#0B1320]">إضافة (Add)</strong> ليظهر التطبيق بأيقونته على شاشتك.
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#0D3B2E] hover:bg-[#082920] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-18 md:bottom-5 right-4 z-50 inline-flex items-center gap-2 rounded-xl bg-[#0B1320] border border-[#D9B56D]/45 px-3.5 py-2 text-xs font-semibold text-[#E5C787] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>لا يوجد اتصال بالإنترنت — يتم عرض البيانات المحفوظة</span>
    </div>
  );
}
