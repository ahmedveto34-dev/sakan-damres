import { Check, Star } from 'lucide-react';
import {
  PAYMENT_RECEIVER_PHONE,
  PLAN_LABELS,
  formatEgp,
  type SubRequestType,
  type SubscriptionPlan,
} from '../types/housing';

interface PricingViewProps {
  currentPlan: SubscriptionPlan;
  isSignedIn: boolean;
  onSelectPlan: (type: SubRequestType) => void;
  onOpenBrokerDashboard: () => void;
}

export function PricingView({
  currentPlan,
  isSignedIn,
  onSelectPlan,
  onOpenBrokerDashboard,
}: PricingViewProps) {
  const plans = [
    {
      id: 'free' as const,
      audience: 'للمالك الفردي والبدء السريع',
      name: 'الباقة المجانية',
      price: 0,
      cadence: 'دائماً مجاناً',
      highlight: false,
      specs: [
        'نشر حتى 2 إعلان نشط في وقت واحد',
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
      audience: 'للسمسار النشط في منطقة دماريس',
      name: 'باقة السمسار المحترف',
      price: 250,
      cadence: 'شهرياً',
      highlight: true,
      specs: [
        'نشر حتى 15 إعلاناً نشطاً للشقق والغرف والأسرة',
        'رصيد 3 إعلانات مميزة مثبّتة في أعلى البحث شهرياً',
        'شارة "سمسار موثّق" بجانب اسمك لزيادة ثقة الطلاب وأولياء الأمور',
        'أولوية في ظهور إعلاناتك عند تصفية نتائج بوابة دماريس والجامعة',
      ],
      ctaLabel: currentPlan === 'pro' ? 'باقتك الحالية' : 'اشترك في المحترف',
      action: () => onSelectPlan('plan_pro'),
      disabled: currentPlan === 'pro',
    },
    {
      id: 'agency' as const,
      audience: 'للمكاتب العقارية وأصحاب العمارات',
      name: 'باقة المكتب العقاري',
      price: 550,
      cadence: 'شهرياً',
      highlight: false,
      specs: [
        'نشر حتى 100 إعلان نشط بدون قيود على أنواع الوحدات',
        'رصيد 10 إعلانات مميزة شهرياً بصدارة الصفحة الرئيسية',
        'توثيق رسمي باسم المكتب العقاري وعرضه على جميع الوحدات',
        'دعم مباشر لتسريع مراجعة الإعلانات وتنسيق الحملات الموسمية',
      ],
      ctaLabel: currentPlan === 'agency' ? 'باقتك الحالية' : 'اشترك في المكتب العقاري',
      action: () => onSelectPlan('plan_agency'),
      disabled: currentPlan === 'agency',
    },
  ];

  const comparisonRows = [
    { metric: 'عدد الإعلانات النشطة المتاحة', free: '2 إعلان', pro: '15 إعلاناً', agency: '100 إعلان' },
    { metric: 'إعلانات مميزة مشمولة شهرياً', free: '0 (بالطلب)', pro: '3 إعلانات', agency: '10 إعلانات' },
    { metric: 'شارة السمسار الموثّق', free: 'غير متاحة', pro: 'مفعّلة', agency: 'مفعّلة باسم المكتب' },
    { metric: 'أولوية الظهور للطلاب', free: 'قياسي', pro: 'مرتفعة', agency: 'قصوى (الصدارة)' },
    { metric: 'إدارة طلبات المعاينة', free: 'مشمولة', pro: 'مشمولة', agency: 'مشمولة' },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-14">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="text-xs font-semibold text-[#8A611C] mb-2">
          حلول السماسرة وأصحاب العقارات في دماريس — المنيا
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1320] leading-tight mb-4">
          باقات واضحة لمضاعفة حجوزات وحداتك السكنية طوال العام الدراسي
        </h1>
        <p className="text-base text-stone-600 leading-relaxed">
          اختر الباقة المناسبة لحجم وحداتك في دماريس، أو ميّز إعلاناً واحداً فقط ليظهر في الصدارة أمام آلاف طلاب جامعة المنيا الباحثين عن سكن.
          {isSignedIn && (
            <span className="text-[#0B1320] font-semibold">
              {' '}
              (باقتك الحالية: {PLAN_LABELS[currentPlan]})
            </span>
          )}
        </p>
      </div>

      {/* 3 Tier Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-2xl p-7 flex flex-col justify-between ${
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
      <div className="bg-[#FAF5EA] border border-[#DFC793] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8A611C]">
            <Star className="w-4 h-4 fill-[#C69B4B] text-[#9A7028]" />
            <span>خدمة تمييز الإعلان المنفرد</span>
          </div>
          <h3 className="font-display text-xl font-extrabold text-[#0B1320]">
            ثبّت أي شقة أو غرفة في أعلى نتائج البحث لمدة 14 يوماً مقابل 75 ج.م فقط
          </h3>
          <p className="text-sm text-stone-700 leading-relaxed">
            مثالية إذا كنت تملك شقة أو غرفتين وتريد تأجيرها سريعاً قبل بداية الدراسة دون الالتزام باشتراك شهري. الدفع متاح عبر كاش أو إنستاباي على الرقم{' '}
            <span className="font-mono font-bold text-[#0B1320] tabular-nums" dir="ltr">
              {PAYMENT_RECEIVER_PHONE}
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectPlan('featured_boost')}
          className="px-6 py-3 text-sm font-bold text-white bg-[#0B1320] hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          طلب تمييز إعلان (75 ج.م)
        </button>
      </div>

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
                <th className="py-3.5 px-6">المجانية (0 ج.م)</th>
                <th className="py-3.5 px-6 text-[#0D3B2E]">السمسار المحترف (250 ج.م)</th>
                <th className="py-3.5 px-6">المكتب العقاري (550 ج.م)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D5] text-sm">
              {comparisonRows.map((row) => (
                <tr key={row.metric} className="hover:bg-[#FAF9F6]">
                  <td className="py-3.5 px-6 font-medium text-[#0B1320]">{row.metric}</td>
                  <td className="py-3.5 px-6 text-stone-600 tabular-nums">{row.free}</td>
                  <td className="py-3.5 px-6 font-semibold text-[#0D3B2E] tabular-nums">
                    {row.pro}
                  </td>
                  <td className="py-3.5 px-6 text-stone-700 tabular-nums">{row.agency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
