import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  MessageCircle,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import {
  DEFAULT_PLATFORM_SETTINGS,
  PHONE_REGEX,
  cleanPhoneForWhatsApp,
  formatEgp,
  formatRequestDateTime,
  type PlatformSettings,
} from '../types/housing';

interface AdminSettingsPanelProps {
  settings: PlatformSettings;
  onSaveSettings: (next: Omit<PlatformSettings, 'updatedAt'>) => Promise<void>;
}

type SettingsSection = 'contact' | 'featured' | 'publishing';

function stripTimestamp(s: PlatformSettings): Omit<PlatformSettings, 'updatedAt'> {
  const { updatedAt: _ignored, ...rest } = s;
  return rest;
}

export function AdminSettingsPanel({ settings, onSaveSettings }: AdminSettingsPanelProps) {
  const [section, setSection] = useState<SettingsSection>('contact');
  const [draft, setDraft] = useState<Omit<PlatformSettings, 'updatedAt'>>(() =>
    stripTimestamp(settings),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setDraft(stripTimestamp(settings));
  }, [settings]);

  const hasUnsavedChanges = useMemo(() => {
    const baseline = stripTimestamp(settings);
    return (Object.keys(baseline) as Array<keyof typeof baseline>).some(
      (k) => draft[k] !== baseline[k],
    );
  }, [draft, settings]);

  const updateField = <K extends keyof Omit<PlatformSettings, 'updatedAt'>>(
    key: K,
    value: Omit<PlatformSettings, 'updatedAt'>[K],
  ) => {
    setError('');
    setSavedSuccess(false);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetDefaults = () => {
    setError('');
    setSavedSuccess(false);
    setDraft(stripTimestamp(DEFAULT_PLATFORM_SETTINGS));
  };

  const handleSave = async () => {
    setError('');
    setSavedSuccess(false);

    if (!PHONE_REGEX.test(draft.paymentReceiverPhone.trim())) {
      setError('يرجى إدخال رقم تواصل رسمي صحيح (مثال: 01124423660).');
      return;
    }
    if (draft.maxPriceEgp < draft.minPriceEgp) {
      setError('الحد الأقصى لسعر الإيجار يجب أن يكون أكبر من أو يساوي الحد الأدنى.');
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({
        ...draft,
        paymentReceiverPhone: draft.paymentReceiverPhone.trim(),
        allowBrokerPublishing: false,
      });
      setSavedSuccess(true);
      window.setTimeout(() => setSavedSuccess(false), 4000);
    } catch {
      setError('تعذر حفظ الإعدادات حالياً. يرجى المحاولة مجدداً.');
    } finally {
      setSaving(false);
    }
  };

  const navItems: Array<{
    id: SettingsSection;
    title: string;
    subtitle: string;
    icon: typeof Phone;
  }> = [
    {
      id: 'contact',
      title: 'بيانات التواصل الرسمية',
      subtitle: 'رقم الهاتف وواتساب الإدارة',
      icon: Phone,
    },
    {
      id: 'featured',
      title: 'العرض والتمييز بالرئيسية',
      subtitle: 'عدد الوحدات المثبتة بالصدارة',
      icon: Star,
    },
    {
      id: 'publishing',
      title: 'سياسات الوحدات والأسعار',
      subtitle: 'حالة النشر ونطاق الإيجار',
      icon: SlidersHorizontal,
    },
  ];

  const lastUpdatedText = formatRequestDateTime(settings.updatedAt);

  return (
    <div className="space-y-6">
      {/* Top Action & Sync Strip */}
      <div className="bg-white border border-[#E5E0D5] rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0B1320]">
            مركز إعدادات منصة سكن دماريس
          </h2>
          <div className="text-xs text-stone-500 mt-0.5 flex items-center flex-wrap gap-2">
            <span>
              {hasUnsavedChanges
                ? 'توجد تعديلات غير محفوظة — اضغط "حفظ وتطبيق" لتفعيلها على المنصة فوراً'
                : savedSuccess
                  ? 'تم حفظ وتطبيق الإعدادات على المنصة بنجاح'
                  : 'جميع الإعدادات متزامنة ومفعّلة حالياً في كل صفحات المنصة'}
            </span>
            {lastUpdatedText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">آخر تحديث: {lastUpdatedText}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={saving}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-700 bg-[#FAF9F6] hover:bg-[#EFECE4] border border-[#DDD7C9] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            استعادة الافتراضي
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !hasUnsavedChanges}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0D3B2E] hover:bg-[#082920] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {savedSuccess ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'جارٍ الحفظ...' : 'حفظ وتطبيق الإعدادات'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Side Navigation */}
        <aside className="lg:col-span-3 bg-white border border-[#E5E0D5] rounded-xl p-2 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`text-right px-3.5 py-3 rounded-lg transition-colors flex items-start gap-3 cursor-pointer ${
                  active
                    ? 'bg-[#0B1320] text-white'
                    : 'text-[#0B1320] hover:bg-[#FAF9F6]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    active ? 'text-[#E5C787]' : 'text-[#0D3B2E]'
                  }`}
                />
                <div className="min-w-0">
                  <div
                    className={`text-xs sm:text-sm font-bold truncate ${
                      active ? 'text-[#E5C787]' : 'text-[#0B1320]'
                    }`}
                  >
                    {item.title}
                  </div>
                  <div
                    className={`text-[11px] truncate mt-0.5 ${
                      active ? 'text-slate-300' : 'text-stone-500'
                    }`}
                  >
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Main Configuration Panel */}
        <div className="lg:col-span-9 bg-white border border-[#E5E0D5] rounded-xl overflow-hidden">
          {section === 'contact' && (
            <div className="divide-y divide-[#E5E0D5]">
              <div className="px-6 py-5 bg-[#FAF9F6]">
                <h3 className="font-display text-base font-extrabold text-[#0B1320]">
                  رقم التواصل الرسمي لإدارة سكن دماريس
                </h3>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  هذا الرقم هو قناة التواصل المركزية الوحيدة الظاهرة للزوار والطلاب في جميع الوحدات، وأسفل الصفحة، وزر تواصل السماسرة مع الإدارة.
                </p>
              </div>

              <div className="p-6 space-y-5">
                <div className="max-w-md">
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    رقم الهاتف وواتساب الإدارة الرسمي
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={draft.paymentReceiverPhone}
                    onChange={(e) => updateField('paymentReceiverPhone', e.target.value)}
                    maxLength={20}
                    placeholder="01124423660"
                    className="w-full px-3.5 py-2.5 text-base font-mono font-bold tabular-nums text-left border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                  />
                  <p className="text-[11px] text-stone-500 mt-1.5 leading-relaxed">
                    بمجرد حفظ التعديل، يتحدث الرقم تلقائياً في أزرار الاتصال والواتساب داخل تفاصيل كل شقة/غرفة وفي آخر الصفحة فوراً.
                  </p>
                </div>

                {/* Live Contact Preview */}
                <div className="p-4 rounded-xl bg-[#FAF5EA] border border-[#DFC793] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#8A611C]">
                      معاينة رقم التواصل النشط على المنصة
                    </div>
                    <div
                      dir="ltr"
                      className="text-lg font-mono font-extrabold text-[#0B1320] mt-1 tabular-nums inline-block"
                    >
                      {draft.paymentReceiverPhone || '—'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${draft.paymentReceiverPhone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      اختبار الاتصال
                    </a>
                    <a
                      href={`https://wa.me/${cleanPhoneForWhatsApp(draft.paymentReceiverPhone)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#0B1320] bg-white border border-[#DDD7C9] hover:bg-[#EFECE4] rounded-lg"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#0D3B2E]" />
                      اختبار واتساب
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {section === 'featured' && (
            <div className="divide-y divide-[#E5E0D5]">
              <div className="px-6 py-5 bg-[#FAF9F6]">
                <h3 className="font-display text-base font-extrabold text-[#0B1320]">
                  إعدادات الوحدات المميزة في الصفحة الرئيسية
                </h3>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  تحكم في عدد الوحدات المميزة التي تُثبَّت في أعلى نتائج الصفحة الرئيسية قبل باقي الوحدات.
                </p>
              </div>

              <div className="p-6 space-y-5">
                <div className="max-w-sm">
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    الحد الأقصى للوحدات المثبتة في الصدارة (1 – 50)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={draft.maxFeaturedOnHome}
                    onChange={(e) =>
                      updateField('maxFeaturedOnHome', Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                  />
                  <p className="text-[11px] text-stone-500 mt-1.5 leading-relaxed">
                    يمكنك تمييز أو إلغاء تمييز أي وحدة بضغطة واحدة من تبويب «إدارة الوحدات».
                  </p>
                </div>
              </div>
            </div>
          )}

          {section === 'publishing' && (
            <div className="divide-y divide-[#E5E0D5]">
              <div className="px-6 py-5 bg-[#FAF9F6]">
                <h3 className="font-display text-base font-extrabold text-[#0B1320]">
                  سياسات نشر الوحدات وحدود الأسعار
                </h3>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  اضبط الحالة الافتراضية للوحدات الجديدة ونطاق الأسعار المقبول في المنصة.
                </p>
              </div>

              <div className="p-6 space-y-5">
                <div className="space-y-2.5">
                  <div className="text-sm font-semibold text-[#0B1320]">
                    الحالة الافتراضية عند إضافة وحدة جديدة
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => updateField('defaultListingStatus', 'available')}
                      className={`text-right p-4 rounded-xl border transition-colors cursor-pointer ${
                        draft.defaultListingStatus === 'available'
                          ? 'bg-[#ECF3F0] border-[#0D3B2E]'
                          : 'bg-white border-[#E5E0D5] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0B1320]">متاح للنشر الفوري</span>
                        {draft.defaultListingStatus === 'available' && (
                          <Check className="w-4 h-4 text-[#0D3B2E]" />
                        )}
                      </div>
                      <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                        تظهر الوحدة للطلاب والزوار فور حفظها مع إمكانية إيقافها أو تعديلها في أي وقت.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateField('defaultListingStatus', 'paused')}
                      className={`text-right p-4 rounded-xl border transition-colors cursor-pointer ${
                        draft.defaultListingStatus === 'paused'
                          ? 'bg-[#FAF5EA] border-[#C69B4B]'
                          : 'bg-white border-[#E5E0D5] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0B1320] flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-[#8A611C]" />
                          مسودة (موقوف مؤقتاً)
                        </span>
                        {draft.defaultListingStatus === 'paused' && (
                          <Check className="w-4 h-4 text-[#8A611C]" />
                        )}
                      </div>
                      <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                        تُحفظ الوحدات الجديدة كموقوفة مؤقتاً ولا تظهر للجمهور حتى يتم تفعيلها يدوياً.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E0D5] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      الحد الأدنى للإيجار الشهري ({formatEgp(draft.minPriceEgp)} ج.م)
                    </label>
                    <input
                      type="number"
                      min={100}
                      max={50000}
                      value={draft.minPriceEgp}
                      onChange={(e) =>
                        updateField('minPriceEgp', Math.max(100, Number(e.target.value) || 100))
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      الحد الأقصى للإيجار الشهري ({formatEgp(draft.maxPriceEgp)} ج.م)
                    </label>
                    <input
                      type="number"
                      min={500}
                      max={100000}
                      value={draft.maxPriceEgp}
                      onChange={(e) =>
                        updateField('maxPriceEgp', Math.max(500, Number(e.target.value) || 500))
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
