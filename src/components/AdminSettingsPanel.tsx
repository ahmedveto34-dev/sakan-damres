import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Layers,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import {
  DEFAULT_PLATFORM_SETTINGS,
  PHONE_REGEX,
  formatEgp,
  formatRequestDateTime,
  type PlatformSettings,
} from '../types/housing';

interface AdminSettingsPanelProps {
  settings: PlatformSettings;
  onSaveSettings: (next: Omit<PlatformSettings, 'updatedAt'>) => Promise<void>;
}

type SettingsSection = 'packages' | 'featured' | 'payments' | 'publishing';

function stripTimestamp(s: PlatformSettings): Omit<PlatformSettings, 'updatedAt'> {
  const { updatedAt: _ignored, ...rest } = s;
  return rest;
}

function SettingSwitch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-[#0B1320]">{label}</div>
        <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">{description}</p>
      </div>
      <div className="flex items-center gap-2.5 shrink-0">
        <span
          className={`text-xs font-semibold tabular-nums ${
            checked ? 'text-[#0D3B2E]' : 'text-stone-400'
          }`}
        >
          {checked ? 'مفعّل' : 'متوقف'}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
            checked ? 'bg-[#0D3B2E]' : 'bg-stone-300'
          }`}
        >
          <span
            className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
              checked ? '-translate-x-5.5' : '-translate-x-1'
            }`}
          />
        </button>
      </div>
    </div>
  );
}

export function AdminSettingsPanel({ settings, onSaveSettings }: AdminSettingsPanelProps) {
  const [section, setSection] = useState<SettingsSection>('packages');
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

    if (
      draft.freePlanName.trim().length < 2 ||
      draft.proPlanName.trim().length < 2 ||
      draft.agencyPlanName.trim().length < 2
    ) {
      setError('يجب أن يكون اسم كل باقة حرفين على الأقل.');
      return;
    }
    if (!PHONE_REGEX.test(draft.paymentReceiverPhone.trim())) {
      setError('يرجى إدخال رقم استلام تحويلات مصري صحيح (مثال: 01124423660).');
      return;
    }
    if (!draft.vodafoneCashEnabled && !draft.instapayEnabled) {
      setError('يجب تفعيل وسيلة دفع واحدة على الأقل (كاش أو إنستاباي).');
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
        freePlanName: draft.freePlanName.trim(),
        proPlanName: draft.proPlanName.trim(),
        agencyPlanName: draft.agencyPlanName.trim(),
        paymentReceiverPhone: draft.paymentReceiverPhone.trim(),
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
    icon: typeof Layers;
  }> = [
    {
      id: 'packages',
      title: 'إعدادات الباقات',
      subtitle: 'الأسعار، حدود الإعلانات، التوثيق',
      icon: Layers,
    },
    {
      id: 'featured',
      title: 'تمييز الإعلانات',
      subtitle: 'السعر، المدة، صدارة الرئيسية',
      icon: Star,
    },
    {
      id: 'payments',
      title: 'الدفع والتحصيل',
      subtitle: 'رقم التحويل، كاش وإنستاباي',
      icon: CreditCard,
    },
    {
      id: 'publishing',
      title: 'سياسات الإعلانات',
      subtitle: 'المراجعة المسبقة ونطاق الأسعار',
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
            مركز إعدادات الباقات والتمييز والمنصة
          </h2>
          <div className="text-xs text-stone-500 mt-0.5 flex items-center flex-wrap gap-2">
            <span>
              {hasUnsavedChanges
                ? 'توجد تعديلات غير محفوظة — اضغط "حفظ وتطبيق" لتفعيلها على المنصة فوراً'
                : savedSuccess
                  ? 'تم حفظ وتطبيق الإعدادات على المنصة بنجاح'
                  : 'جميع الإعدادات متزامنة ومفعّلة حالياً في صفحات الباقات والدفع والإعلانات'}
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-stone-700 bg-[#FAF9F6] hover:bg-[#EFECE4] border border-[#DDD7C9] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            استعادة الافتراضي
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !hasUnsavedChanges}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0D3B2E] hover:bg-[#082920] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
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

      {/* Workspace Split: Side Rail + Single-Elevation Form Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Side Navigation */}
        <aside className="lg:col-span-3 bg-white border border-[#E5E0D5] rounded-xl p-2 grid grid-cols-2 lg:grid-cols-1 gap-1">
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
          {section === 'packages' && (
            <div className="divide-y divide-[#E5E0D5]">
              {/* Section Intro */}
              <div className="px-6 py-5 bg-[#FAF9F6]">
                <h3 className="font-display text-base font-extrabold text-[#0B1320]">
                  إعدادات باقات السماسرة والمكاتب العقارية
                </h3>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  أي تعديل هنا يُطبّق تلقائياً على صفحة "باقات السماسرة"، نافذة الدفع، وحدود الإعلانات الممنوحة عند اعتماد الاشتراك.
                </p>
              </div>

              {/* Tier 1: Free */}
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-stone-500">01. الباقة الأساسية</div>
                    <h4 className="font-display text-base font-bold text-[#0B1320]">
                      {draft.freePlanName}
                    </h4>
                  </div>
                  <span className="text-xs font-semibold text-[#0D3B2E] tabular-nums">
                    0 ج.م / مجاناً دائماً
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      اسم الباقة المعروض
                    </label>
                    <input
                      type="text"
                      value={draft.freePlanName}
                      onChange={(e) => updateField('freePlanName', e.target.value)}
                      maxLength={60}
                      className="w-full px-3.5 py-2 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      الحد الأقصى للإعلانات المجانية (1 – 50)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={draft.freeMaxListings}
                      onChange={(e) =>
                        updateField('freeMaxListings', Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                </div>
              </div>

              {/* Tier 2: Pro */}
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#8A611C]">
                      02. الباقة الموصى بها للسماسرة
                    </div>
                    <h4 className="font-display text-base font-bold text-[#0B1320]">
                      {draft.proPlanName}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateField('proEnabled', !draft.proEnabled)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      draft.proEnabled
                        ? 'bg-[#ECF3F0] border-[#0D3B2E]/30 text-[#0D3B2E]'
                        : 'bg-stone-100 border-stone-200 text-stone-500'
                    }`}
                  >
                    {draft.proEnabled ? 'الباقة ظاهرة ومفعّلة' : 'الباقة مخفية حالياً'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2 lg:col-span-1">
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      اسم الباقة
                    </label>
                    <input
                      type="text"
                      value={draft.proPlanName}
                      onChange={(e) => updateField('proPlanName', e.target.value)}
                      maxLength={60}
                      className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      السعر الشهري (ج.م)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={draft.proPriceEgp}
                      onChange={(e) =>
                        updateField('proPriceEgp', Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      حد الإعلانات النشطة
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={draft.proMaxListings}
                      onChange={(e) =>
                        updateField('proMaxListings', Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      رصيد التمييز الشهري
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.proFeaturedCredits}
                      onChange={(e) =>
                        updateField(
                          'proFeaturedCredits',
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                </div>

                <SettingSwitch
                  checked={draft.proVerifiedBadge}
                  onChange={(v) => updateField('proVerifiedBadge', v)}
                  label="منح شارة «سمسار موثّق» تلقائياً"
                  description="عند اعتماد اشتراك السمسار في هذه الباقة، تُفعّل شارة التوثيق على حسابه وإعلاناته الجديدة."
                />
              </div>

              {/* Tier 3: Agency */}
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-stone-500">
                      03. باقة المكاتب والشركات العقارية
                    </div>
                    <h4 className="font-display text-base font-bold text-[#0B1320]">
                      {draft.agencyPlanName}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateField('agencyEnabled', !draft.agencyEnabled)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      draft.agencyEnabled
                        ? 'bg-[#ECF3F0] border-[#0D3B2E]/30 text-[#0D3B2E]'
                        : 'bg-stone-100 border-stone-200 text-stone-500'
                    }`}
                  >
                    {draft.agencyEnabled ? 'الباقة ظاهرة ومفعّلة' : 'الباقة مخفية حالياً'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2 lg:col-span-1">
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      اسم الباقة
                    </label>
                    <input
                      type="text"
                      value={draft.agencyPlanName}
                      onChange={(e) => updateField('agencyPlanName', e.target.value)}
                      maxLength={60}
                      className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      السعر الشهري (ج.م)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={draft.agencyPriceEgp}
                      onChange={(e) =>
                        updateField('agencyPriceEgp', Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      حد الإعلانات النشطة
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={draft.agencyMaxListings}
                      onChange={(e) =>
                        updateField('agencyMaxListings', Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      رصيد التمييز الشهري
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.agencyFeaturedCredits}
                      onChange={(e) =>
                        updateField(
                          'agencyFeaturedCredits',
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                </div>

                <SettingSwitch
                  checked={draft.agencyVerifiedBadge}
                  onChange={(v) => updateField('agencyVerifiedBadge', v)}
                  label="منح التوثيق الرسمي باسم المكتب العقاري"
                  description="تظهر علامة الموثوقية على حساب المكتب وكافة إعلاناته في دماريس."
                />
              </div>
            </div>
          )}

          {section === 'featured' && (
            <div className="divide-y divide-[#E5E0D5]">
              <div className="px-6 py-5 bg-[#FAF9F6]">
                <h3 className="font-display text-base font-extrabold text-[#0B1320]">
                  إعدادات خدمة تمييز الإعلان المنفرد
                </h3>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  تحكم في تكلفة ومدة تثبيت الإعلان في أعلى نتائج البحث وظهور زر التمييز في لوحة السمسار وصفحة الباقات.
                </p>
              </div>

              <div className="p-6 space-y-5">
                <SettingSwitch
                  checked={draft.featuredBoostEnabled}
                  onChange={(v) => updateField('featuredBoostEnabled', v)}
                  label="تفعيل خدمة تمييز الإعلان المنفرد"
                  description="عند الإيقاف، يختفي عرض التمييز المنفرد من صفحة الباقات وأزرار التمييز في لوحة السمسار (مع بقاء صلاحية الإدارة في التمييز اليدوي)."
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      سعر تمييز الإعلان (ج.م)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={draft.featuredBoostPriceEgp}
                      onChange={(e) =>
                        updateField(
                          'featuredBoostPriceEgp',
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      مدة التمييز (بالأيام)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={draft.featuredDurationDays}
                      onChange={(e) =>
                        updateField(
                          'featuredDurationDays',
                          Math.max(1, Number(e.target.value) || 1),
                        )
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      الحد المستهدف للمميزة بالرئيسية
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
                  </div>
                </div>

                {/* Live Preview Summary */}
                <div className="p-4 rounded-xl bg-[#FAF5EA] border border-[#DFC793] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#8A611C]">
                      معاينة نص العرض كما يراه السمسار
                    </div>
                    <div className="text-sm font-bold text-[#0B1320] mt-1 tabular-nums">
                      ثبّت أي شقة أو غرفة في أعلى نتائج البحث لمدة {draft.featuredDurationDays} يوماً مقابل{' '}
                      {formatEgp(draft.featuredBoostPriceEgp)} ج.م فقط
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#0D3B2E] whitespace-nowrap">
                    {draft.featuredBoostEnabled ? 'الخدمة متاحة للطلب' : 'الخدمة متوقفة حالياً'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {section === 'payments' && (
            <div className="divide-y divide-[#E5E0D5]">
              <div className="px-6 py-5 bg-[#FAF9F6]">
                <h3 className="font-display text-base font-extrabold text-[#0B1320]">
                  إعدادات التحصيل ووسائل الدفع
                </h3>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  حدّد الرقم الرسمي لاستلام التحويلات والقنوات المتاحة للسمسار داخل نافذة تأكيد الدفع.
                </p>
              </div>

              <div className="p-6 space-y-4">
                <div className="max-w-md">
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    رقم استلام التحويلات الرسمي (كاش / إنستاباي)
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={draft.paymentReceiverPhone}
                    onChange={(e) => updateField('paymentReceiverPhone', e.target.value)}
                    maxLength={20}
                    placeholder="01124423660"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-left border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                  />
                  <p className="text-[11px] text-stone-500 mt-1">
                    يظهر هذا الرقم تلقائياً للنسخ في نافذة تأكيد الدفع وصفحة باقات السماسرة.
                  </p>
                </div>

                <div className="divide-y divide-[#E5E0D5] pt-2">
                  <SettingSwitch
                    checked={draft.vodafoneCashEnabled}
                    onChange={(v) => updateField('vodafoneCashEnabled', v)}
                    label="تفعيل التحويل عبر المحافظ الإلكترونية (كاش)"
                    description="إتاحة خيار الدفع عبر فودافون كاش / أورانج كاش / اتصالات كاش."
                  />
                  <SettingSwitch
                    checked={draft.instapayEnabled}
                    onChange={(v) => updateField('instapayEnabled', v)}
                    label="تفعيل التحويل عبر إنستاباي (InstaPay)"
                    description="إتاحة خيار التحويل الفوري عبر تطبيق إنستاباي."
                  />
                  <SettingSwitch
                    checked={draft.requirePaymentProof}
                    onChange={(v) => updateField('requirePaymentProof', v)}
                    label="إلزام إثبات التحويل (صورة الإيصال أو الرقم المحوّل منه)"
                    description="يمنع إرسال طلب الترقية إلا بعد إدخال رقم التحويل أو إرفاق لقطة شاشة لإيصال الدفع."
                  />
                </div>
              </div>
            </div>
          )}

          {section === 'publishing' && (
            <div className="divide-y divide-[#E5E0D5]">
              <div className="px-6 py-5 bg-[#FAF9F6]">
                <h3 className="font-display text-base font-extrabold text-[#0B1320]">
                  سياسات النشر والتحكم في إعلانات المنصة
                </h3>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                  اضبط كيفية دخول إعلانات السماسرة الجدد للمنصة، وهل تُنشر فوراً أم تتطلب موافقة الإدارة أولاً.
                </p>
              </div>

              <div className="p-6 space-y-5">
                <SettingSwitch
                  checked={draft.allowBrokerPublishing}
                  onChange={(v) => updateField('allowBrokerPublishing', v)}
                  label="السماح للسماسرة بنشر إعلانات جديدة"
                  description="يمكنك إيقاف النشر الجديد مؤقتاً أثناء المراجعة أو التحديثات دون التأثير على صلاحيات الإدارة."
                />

                <div className="pt-3 border-t border-[#E5E0D5] space-y-2.5">
                  <div className="text-sm font-semibold text-[#0B1320]">
                    آلية اعتماد الإعلانات الجديدة من السماسرة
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
                        <span className="text-sm font-bold text-[#0B1320]">نشر فوري مباشر</span>
                        {draft.defaultListingStatus === 'available' && (
                          <Check className="w-4 h-4 text-[#0D3B2E]" />
                        )}
                      </div>
                      <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                        يظهر إعلان السمسار للطلاب فور إضافته مع إمكانية إيقافه أو تعديله من الإدارة في أي وقت.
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
                          مراجعة الإدارة أولاً
                        </span>
                        {draft.defaultListingStatus === 'paused' && (
                          <Check className="w-4 h-4 text-[#8A611C]" />
                        )}
                      </div>
                      <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                        يُحفظ كل إعلان جديد بحالة «موقوف مؤقتاً» ولا يظهر للطلاب حتى تقوم الإدارة بتفعيله من تبويب إدارة الإعلانات.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E0D5] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                      الحد الأدنى المسموح للإيجار الشهري (ج.م)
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
                      الحد الأقصى المسموح للإيجار الشهري (ج.م)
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
