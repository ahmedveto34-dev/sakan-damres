import { Check, Star } from 'lucide-react';
import {
  PLAN_LABELS,
  formatEgp,
  type PlatformSettings,
  type SubRequestType,
  type SubscriptionPlan,
} from '../types/housing';

interface PricingViewProps {
  settings: PlatformSettings;
  currentPlan: SubscriptionPlan;
  isSignedIn: boolean;
  onSelectPlan: (type: SubRequestType) => void;
  onOpenBrokerDashboard: () => void;
}

export function PricingView({
  settings,
  currentPlan,
  isSignedIn,
  onSelectPlan,
  onOpenBrokerDashboard,
}: PricingViewProps) {
  const plans = [
    {
      id: 'free' as const,
      enabled: true,
      audience: 'للمالك الفردي والبدء السريع',
      name: settings.freePlanName,
      price: 0,
      cadence: 'دائماً مجاناً',
      highlight: false,
      specs: [
        `نشر حتى ${settings.freeMaxListings} إعلان نشط في وقت واحد`,
        'ظهور مباشر في نتائج البحث وخريطة نطاقات دماريس',
        'استقبال طلبات المعاينة والاتصال وواتساب من الطلاب',
        'تعديل وتحديث حالة الشقة (متاحة / تم التأجير) في أي وقت',
      ],
      ctaLabel: currentPlan === 'free' && isSignedIn ? 'باقتك الحالية' : 'ابدأ مجاناً',
      action: onOpenBrokerDashboard,
      disabled: currentPlan === 'free' && isSignedIn,
    },
    {
      id: 'pro' as const,
      enabled: settings.proEnabled,
      audience: 'للسمسار النشط في منطقة دماريس',
      name: settings.proPlanName,
      price: settings.proPriceEgp,
      cadence: 'شهرياً',
      highlight: true,
      specs: [
        `نشر حتى ${settings.proMaxListings} إعلاناً نشطاً للشقق والغرف والأسرة`,
        settings.proFeaturedCredits > 0
          ? `رصيد ${settings.proFeaturedCredits} إعلانات مميزة مثبّتة في أعلى البحث شهرياً`
          : 'إمكانية طلب تمييز الإعلانات المنفردة في أي وقت',
        settings.proVerifiedBadge
          ? 'شارة "سمسار موثّق" بجانب اسمك لزيادة ثقة الطلاب وأولياء الأمور'
          : 'ملف سمسار احترافي مع عرض جميع وحداتك',
        'أولوية في ظهور إعلاناتك عند تصفية نتائج بوابة دماريس والجامعة',
      ],
      ctaLabel: currentPlan === 'pro' ? 'باقتك الحالية' : `اشترك في ${settings.proPlanName}`,
      action: () => onSelectPlan('plan_pro'),
      disabled: currentPlan === 'pro',
    },
    {
      id: 'agency' as const,
      enabled: settings.agencyEnabled,
      audience: 'للمكاتب العقارية وأصحاب العمارات',
      name: settings.agencyPlanName,
      price: settings.agencyPriceEgp,
      cadence: 'شهرياً',
      highlight: false,
      specs: [
        `نشر حتى ${settings.agencyMaxListings} إعلان نشط بدون قيود على أنواع الوحدات`,
        settings.agencyFeaturedCredits > 0
          ? `رصيد ${settings.agencyFeaturedCredits} إعلانات مميزة شهرياً بصدارة الصفحة الرئيسية`
          : 'أولوية عرض متقدمة للوحدات داخل نطاقات دماريس',
        settings.agencyVerifiedBadge
          ? 'توثيق رسمي باسم المكتب العقاري وعرضه على جميع الوحدات'
          : 'إدارة كاملة لوحدات المكتب العقاري من لوحة واحدة',
        'دعم مباشر لتسريع مراجعة الإعلانات وتنسيق الحملات الموسمية',
      ],
      ctaLabel: currentPlan === 'agency' ? 'باقتك الحالية' : `اشترك في ${settings.agencyPlanName}`,
      action: () => onSelectPlan('plan_agency'),
      disabled: currentPlan === 'agency',
    },
  ].filter((p) => p.enabled);

  const comparisonRows = [
    {
      metric: 'عدد الإعلانات النشطة المتاحة',
      free: `${settings.freeMaxListings} إعلان`,
      pro: `${settings.proMaxListings} إعلاناً`,
      agency: `${settings.agencyMaxListings} إعلان`,
    },
    {
      metric: 'إعلانات مميزة مشمولة شهرياً',
      free: '0 (بالطلب)',
      pro: `${settings.proFeaturedCredits} إعلانات`,
      agency: `${settings.agencyFeaturedCredits} إعلانات`,
    },
    {
      metric: 'شارة السمسار الموثّق',
      free: 'غير متاحة',
      pro: settings.proVerifiedBadge ? 'مفعّلة' : 'غير مشمولة',
      agency: settings.agencyVerifiedBadge ? 'مفعّلة باسم المكتب' : 'غير مشمولة',
    },
    { metric: 'أولوية الظهور للطلاب', free: 'قياسي', pro: 'مرتفعة', agency: 'قصوى (الصدارة)' },
    { metric: 'إدارة طلبات المعاينة', free: 'مشمولة', pro: 'مشمولة', agency: 'مشمولة' },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16 space-y-10 sm:space-y-14">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="text-xs font-semibold text-[#8A611C] mb-2">
          حلول السماسرة وأصحاب العقارات في دماريس — المنيا
        </div>
        <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#0B1320] leading-tight mb-3 sm:mb-4">
          باقات واضحة لمضاعفة حجوزات وحداتك السكنية طوال العام الدراسي
        </h1>
        <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
          اختر الباقة المناسبة لحجم وحداتك في دماريس، أو ميّز إعلاناً واحداً فقط ليظهر في الصدارة أمام آلاف طلاب جامعة المنيا الباحثين عن سكن.
          {isSignedIn && (
            <span className="text-[#0B1320] font-semibold">
              {' '}
              (باقتك الحالية: {PLAN_LABELS[currentPlan]})
            </span>
          )}
        </p>
      </div>

      {/* Tier Cards */}
      <div
        className={`grid grid-cols-1 gap-5 sm:gap-6 items-stretch ${
          plans.length === 3 ? 'lg:grid-cols-3' : plans.length === 2 ? 'lg:grid-cols-2' : ''
        }`}
      >
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-2xl p-5 sm:p-7 flex flex-col justify-between ${
              plan.highlight
                ? 'bg-[#0B1320] text-white border-2 border-[#C69B4B] shadow-md'
                : 'bg-white text-[#0B1320] border border-[#E5E0D5]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span
                  className={`text-xs font-medium ${
                    plan.highlight ? 'text-slate-300' : 'text-stone-500'
                  }`}
                >
                  {plan.audience}
                </span>
                {plan.highlight && (
                  <span className="text-xs font-bold text-[#E5C787]">الأكثر اختياراً</span>
                )}
              </div>

              <h2 className="font-display text-xl font-extrabold mb-4">{plan.name}</h2>

              <div
                className={`flex items-baseline gap-1.5 pb-6 mb-6 border-b ${
                  plan.highlight ? 'border-white/15' : 'border-[#E5E0D5]'
                }`}
              >
                <span
                  className={`font-display text-4xl font-extrabold tabular-nums ${
                    plan.highlight ? 'text-[#E5C787]' : 'text-[#0B1320]'
                  }`}
                >
                  {formatEgp(plan.price)}
                </span>
                <span
                  className={`text-sm font-medium ${
                    plan.highlight ? 'text-slate-300' : 'text-stone-500'
                  }`}
                >
                  ج.م / {plan.cadence}
                </span>
              </div>

              <ul className="space-y-3 mb-8">
                {plan.specs.map((spec) => (
                  <li
                    key={spec}
                    className={`flex items-start gap-2.5 text-sm leading-relaxed ${
                      plan.highlight ? 'text-slate-200' : 'text-stone-700'
                    }`}
                  >
                    <Check
                      className={`w-4 h-4 mt-1 shrink-0 ${
                        plan.highlight ? 'text-[#E5C787]' : 'text-[#0D3B2E]'
                      }`}
                    />
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={plan.action}
              disabled={plan.disabled}
              className={`w-full py-3 px-4 rounded-lg text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default ${
                plan.highlight
                  ? 'bg-[#D9B56D] hover:bg-[#E5C787] text-[#0B1320]'
                  : 'bg-[#0D3B2E] hover:bg-[#082920] text-white'
              }`}
            >
              {plan.ctaLabel}
            </button>
          </div>
        ))}
      </div>

      {/* Standalone Featured Boost Callout */}
      {settings.featuredBoostEnabled && (
        <div className="bg-[#FAF5EA] border border-[#DFC793] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-bold text-[#8A611C]">
              <Star className="w-4 h-4 fill-[#C69B4B] text-[#9A7028]" />
              <span>خدمة تمييز الإعلان المنفرد</span>
            </div>
            <h3 className="font-display text-xl font-extrabold text-[#0B1320]">
              ثبّت أي شقة أو غرفة في أعلى نتائج البحث لمدة{' '}
              <span className="tabular-nums">{settings.featuredDurationDays}</span> يوماً مقابل{' '}
              <span className="tabular-nums">{formatEgp(settings.featuredBoostPriceEgp)}</span> ج.م فقط
            </h3>
            <p className="text-sm text-stone-700 leading-relaxed">
              مثالية إذا كنت تملك شقة أو غرفتين وتريد تأجيرها سريعاً قبل بداية الدراسة دون الالتزام باشتراك شهري. الدفع متاح عبر كاش أو إنستاباي على الرقم{' '}
              <span className="font-mono font-bold text-[#0B1320] tabular-nums" dir="ltr">
                {settings.paymentReceiverPhone}
              </span>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSelectPlan('featured_boost')}
            className="w-full md:w-auto min-h-[46px] px-6 py-3 text-sm font-bold text-white bg-[#0B1320] hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            طلب تمييز إعلان ({formatEgp(settings.featuredBoostPriceEgp)} ج.م)
          </button>
        </div>
      )}

      {/* Concrete Comparison Table */}
      <div className="bg-white border border-[#E5E0D5] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E0D5]">
          <h3 className="font-display text-lg font-bold text-[#0B1320]">
            مقارنة تفصيلية لحدود الباقات
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#E5E0D5] bg-[#FAF9F6] text-xs font-semibold text-stone-600">
                <th className="py-3.5 px-6">الميزة / الحد</th>
                <th className="py-3.5 px-6">{settings.freePlanName} (0 ج.م)</th>
                {settings.proEnabled && (
                  <th className="py-3.5 px-6 text-[#0D3B2E] tabular-nums">
                    {settings.proPlanName} ({formatEgp(settings.proPriceEgp)} ج.م)
                  </th>
                )}
                {settings.agencyEnabled && (
                  <th className="py-3.5 px-6 tabular-nums">
                    {settings.agencyPlanName} ({formatEgp(settings.agencyPriceEgp)} ج.م)
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D5] text-sm">
              {comparisonRows.map((row) => (
                <tr key={row.metric} className="hover:bg-[#FAF9F6]">
                  <td className="py-3.5 px-6 font-medium text-[#0B1320]">{row.metric}</td>
                  <td className="py-3.5 px-6 text-stone-600 tabular-nums">{row.free}</td>
                  {settings.proEnabled && (
                    <td className="py-3.5 px-6 font-semibold text-[#0D3B2E] tabular-nums">
                      {row.pro}
                    </td>
                  )}
                  {settings.agencyEnabled && (
                    <td className="py-3.5 px-6 text-stone-700 tabular-nums">{row.agency}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
