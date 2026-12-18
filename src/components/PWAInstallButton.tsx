import { useState } from 'react';
import { Download, Monitor, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { BrandLogo } from './BrandLogo';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'drawer' | 'footer';
}

export function PWAInstallButton({ variant = 'navbar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide automatically when already opened as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        return;
      }
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'navbar'
      ? 'inline-flex items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:px-3 sm:py-2 sm:min-h-[40px] text-xs font-semibold text-[#E5C787] bg-white/10 hover:bg-white/18 border border-[#D9B56D]/45 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B56D]'
      : variant === 'drawer'
        ? 'w-full min-h-[44px] flex items-center gap-3 text-right px-3.5 py-2.5 rounded-lg text-sm font-semibold text-[#E5C787] bg-white/8 hover:bg-white/15 border border-[#D9B56D]/30 transition-colors cursor-pointer'
        : 'min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#E5C787] bg-white/5 hover:bg-white/12 border border-[#D9B56D]/35 rounded-xl transition-colors whitespace-nowrap cursor-pointer';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="تثبيت التطبيق على جهازك"
        aria-label="تثبيت التطبيق"
        className={buttonClass}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className={variant === 'navbar' ? 'hidden sm:inline' : ''}>
          تثبيت التطبيق
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuide(false)}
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
                    id="pwa-install-guide-title"
                    className="font-display text-base font-extrabold text-[#0B1320]"
                  >
                    تثبيت تطبيق سكن دماريس
                  </h3>
                  <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                    {isIOS ? (
                      <>
                        <Smartphone className="w-3.5 h-3.5 text-[#0D3B2E]" />
                        <span>للآيفون والآيباد (Safari)</span>
                      </>
                    ) : isAndroid ? (
                      <>
                        <Smartphone className="w-3.5 h-3.5 text-[#0D3B2E]" />
                        <span>لهواتف أندرويد (Chrome)</span>
                      </>
                    ) : (
                      <>
                        <Monitor className="w-3.5 h-3.5 text-[#0D3B2E]" />
                        <span>للكمبيوتر واللاب توب والموبايل</span>
                      </>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="w-9 h-9 flex items-center justify-center rounded-lg text-stone-500 hover:bg-[#EFECE4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-stone-700 leading-relaxed list-decimal list-inside">
                <li>
                  افتح رابط الموقع في متصفح <strong className="text-[#0B1320]">Safari</strong> واضغط على زر المشاركة{' '}
                  <Share className="inline w-4 h-4 text-[#0D3B2E] mx-0.5" />.
                </li>
                <li>
                  اختر <strong className="text-[#0B1320]">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                </li>
                <li>
                  اضغط <strong className="text-[#0B1320]">إضافة (Add)</strong> ليظهر التطبيق بأيقونته على شاشتك.
                </li>
              </ol>
            ) : isAndroid ? (
              <ol className="space-y-2.5 text-sm text-stone-700 leading-relaxed list-decimal list-inside">
                <li>
                  افتح رابط الموقع المباشر في متصفح <strong className="text-[#0B1320]">Google Chrome</strong>.
                </li>
                <li>
                  اضغط على قائمة المتصفح <strong className="text-[#0B1320]">(⋮)</strong> أعلى الشاشة.
                </li>
                <li>
                  اختر <strong className="text-[#0B1320]">تثبيت التطبيق (Install app)</strong> أو{' '}
                  <strong className="text-[#0B1320]">إضافة إلى الشاشة الرئيسية</strong>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-stone-700 leading-relaxed list-decimal list-inside">
                <li>
                  افتح رابط الموقع المباشر في متصفح <strong className="text-[#0B1320]">Chrome</strong> أو{' '}
                  <strong className="text-[#0B1320]">Edge</strong>.
                </li>
                <li>
                  اضغط على أيقونة <strong className="text-[#0B1320]">التثبيت</strong> الموجودة في طرف شريط العنوان بالأعلى.
                </li>
                <li>
                  اضغط <strong className="text-[#0B1320]">تثبيت (Install)</strong> ليفتح الموقع كتطبيق مستقل على جهازك.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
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
