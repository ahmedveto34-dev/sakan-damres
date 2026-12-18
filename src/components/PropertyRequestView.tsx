import React, { useEffect, useState } from 'react';
import {
  ArrowUpLeft,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  MessageCircle,
  Send,
} from 'lucide-react';
import {
  AMENITY_LABELS,
  AREA_LABELS,
  DEAL_TYPE_LABELS,
  GENDER_LABELS,
  PAYMENT_RECEIVER_PHONE,
  PHONE_REGEX,
  PROPERTY_REQUEST_STATUS_LABELS,
  UNIT_TYPE_LABELS,
  cleanPhoneForWhatsApp,
  formatEgp,
  formatRequestDateTime,
  type AmenityKey,
  type DamareesArea,
  type DealType,
  type PropertyRequest,
  type TenantGender,
  type UnitType,
  type UserProfile,
} from '../types/housing';
import type { PropertyRequestPayload } from '../lib/housingService';
import type { WhatsAppDeliveryResult } from '../lib/whatsappService';

interface PropertyRequestViewProps {
  adminContactPhone: string;
  isSignedIn: boolean;
  userProfile: UserProfile | null;
  myRequests: PropertyRequest[];
  guestRequests: PropertyRequest[];
  loading: boolean;
  onSubmitRequest: (
    payload: PropertyRequestPayload,
  ) => Promise<WhatsAppDeliveryResult | null>;
  onOpenMatchedListing: (listingId: string) => void;
}

const ALL_AMENITIES = Object.keys(AMENITY_LABELS) as AmenityKey[];

export function PropertyRequestView({
  adminContactPhone,
  isSignedIn,
  userProfile,
  myRequests,
  guestRequests,
  loading,
  onSubmitRequest,
  onOpenMatchedListing,
}: PropertyRequestViewProps) {
  const [clientName, setClientName] = useState(userProfile?.displayName || '');
  const [clientPhone, setClientPhone] = useState(userProfile?.phone || '');
  const [clientWhatsapp, setClientWhatsapp] = useState(
    userProfile?.whatsapp || userProfile?.phone || '',
  );
  const [clientEmail, setClientEmail] = useState(userProfile?.email || '');
  const [clientCollegeOrJob, setClientCollegeOrJob] = useState('');
  const [clientCity, setClientCity] = useState('');

  const [dealType, setDealType] = useState<DealType>('rent');
  const [unitType, setUnitType] = useState<UnitType>('apartment');
  const [tenantGender, setTenantGender] = useState<TenantGender>('male');
  const [preferredArea, setPreferredArea] = useState<DamareesArea>('gate');
  const [maxBudgetEgp, setMaxBudgetEgp] = useState('3000');
  const [roomsNeeded, setRoomsNeeded] = useState('2');
  const [moveInDate, setMoveInDate] = useState('بداية الفصل الدراسي القادم');
  const [requiredAmenities, setRequiredAmenities] = useState<AmenityKey[]>([
    'wifi',
    'gas',
    'furnished',
  ]);
  const [notes, setNotes] = useState('');

  const handleDealTypeChange = (nextDealType: DealType) => {
    setDealType(nextDealType);
    setErrorMsg('');
    const currentBudget = Number(maxBudgetEgp);
    if (nextDealType === 'sale') {
      if (!currentBudget || currentBudget < 50000) {
        setMaxBudgetEgp('1200000');
      }
      if (moveInDate === 'بداية الفصل الدراسي القادم') {
        setMoveInDate('في أقرب وقت');
      }
      if (unitType === 'bed' || unitType === 'room') {
        setUnitType('apartment');
      }
    } else {
      if (!currentBudget || currentBudget > 50000) {
        setMaxBudgetEgp('3000');
      }
      if (moveInDate === 'في أقرب وقت') {
        setMoveInDate('بداية الفصل الدراسي القادم');
      }
    }
  };

  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [welcomeDelivery, setWelcomeDelivery] = useState<WhatsAppDeliveryResult | null>(null);
  const [lastSubmittedSummary, setLastSubmittedSummary] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!userProfile) return;
    setClientName((prev) => prev || userProfile.displayName || '');
    setClientPhone((prev) => prev || userProfile.phone || '');
    setClientWhatsapp((prev) => prev || userProfile.whatsapp || userProfile.phone || '');
    setClientEmail((prev) => prev || userProfile.email || '');
  }, [userProfile]);

  const toggleAmenity = (key: AmenityKey) => {
    setRequiredAmenities((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key].slice(0, 10),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanPhone = clientPhone.trim();
    const cleanWhatsapp = clientWhatsapp.trim() || cleanPhone;
    const cleanEmail = clientEmail.trim();

    if (clientName.trim().length < 2) {
      setErrorMsg('يرجى إدخال اسم العميل (حرفين على الأقل).');
      return;
    }
    if (!PHONE_REGEX.test(cleanPhone)) {
      setErrorMsg('يرجى إدخال رقم هاتف صحيح للتواصل (مثال: 010XXXXXXXX).');
      return;
    }
    if (!PHONE_REGEX.test(cleanWhatsapp)) {
      setErrorMsg('يرجى إدخال رقم واتساب صحيح أو تركه فارغاً لاستخدام رقم الهاتف.');
      return;
    }
    if (cleanEmail && (cleanEmail.length < 5 || !cleanEmail.includes('@'))) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح أو تركه فارغاً.');
      return;
    }
    const budget = Math.round(Number(maxBudgetEgp));
    if (dealType === 'sale') {
      if (Number.isNaN(budget) || budget < 50000 || budget > 50000000) {
        setErrorMsg('ميزانية الشراء (تمليك) يجب أن تكون بين 50,000 و 50,000,000 جنيه مصري.');
        return;
      }
    } else if (Number.isNaN(budget) || budget < 200 || budget > 100000) {
      setErrorMsg('الميزانية الشهرية للإيجار يجب أن تكون بين 200 و 100,000 جنيه مصري.');
      return;
    }

    setSubmitting(true);
    setWelcomeDelivery(null);
    try {
      const payload: PropertyRequestPayload = {
        clientName: clientName.trim(),
        clientPhone: cleanPhone,
        clientWhatsapp: cleanWhatsapp,
        clientEmail: cleanEmail,
        clientCollegeOrJob: clientCollegeOrJob.trim(),
        clientCity: clientCity.trim(),
        dealType,
        unitType,
        tenantGender,
        preferredArea,
        maxBudgetEgp: budget,
        roomsNeeded: Math.max(1, Math.min(10, Math.round(Number(roomsNeeded) || 1))),
        moveInDate: moveInDate.trim() || 'فوراً',
        requiredAmenities,
        notes: notes.trim(),
      };
      const waResult = await onSubmitRequest(payload);
      setWelcomeDelivery(waResult);
      setLastSubmittedSummary(
        `السلام عليكم إدارة سكن دماريس، قدّمت طلب عقار (${DEAL_TYPE_LABELS[payload.dealType]}) باسم ${payload.clientName} (${UNIT_TYPE_LABELS[payload.unitType]} - ${AREA_LABELS[payload.preferredArea]} - ميزانية حتى ${formatEgp(payload.maxBudgetEgp)} ج.م).`,
      );
      setSuccessMsg(
        waResult?.delivered
          ? 'تم تسجيل طلبك وإرسال رسالة الترحيب التلقائية إلى رقم الواتساب الخاص بك بنجاح.'
          : 'تم تسجيل طلبك بنجاح وتجهيز رسالة الترحيب والتأكيد عبر واتساب.',
      );
      setNotes('');
    } catch {
      setErrorMsg('تعذر إرسال الطلب حالياً. يرجى مراجعة البيانات والمحاولة مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-14 space-y-6 sm:space-y-10">
      {/* Executive Header */}
      <div className="bg-[#0B1320] text-white rounded-2xl p-5 sm:p-8 lg:p-10 border border-[#C69B4B]/25 space-y-5">
        <div>
          <p className="text-xs font-semibold text-[#D9B56D] tracking-wide mb-2">
            خدمة التوفير الخاص · سكن دماريس
          </p>
          <h1 className="font-display text-xl sm:text-3xl lg:text-4xl font-extrabold leading-tight mb-2.5 max-w-3xl">
            اطلب عقارك (إيجار أو تمليك) بمواصفاتك الدقيقة
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            سواء كنت تبحث عن سكن للإيجار أو شقة للتمليك في دماريس، سجّل بياناتك ومواصفات العقار المطلوب، وسيتولى فريق إدارة المنصة البحث وتوفير أنسب الخيارات والرد عليك فوراً.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-white/10 border border-white/10 rounded-xl overflow-hidden">
          <div className="bg-[#101929] px-4 py-3">
            <div className="text-xs font-bold text-[#E5C787]">1. سجّل مواصفاتك</div>
            <p className="text-xs text-slate-300 mt-0.5">
              بدون تسجيل دخول — يكفي الاسم ورقم الواتساب والميزانية.
            </p>
          </div>
          <div className="bg-[#101929] px-4 py-3">
            <div className="text-xs font-bold text-[#E5C787]">2. نبحث لك في دماريس</div>
            <p className="text-xs text-slate-300 mt-0.5">
              تراجع إدارة المنصة طلبك وتجهّز لك أنسب الوحدات المتاحة.
            </p>
          </div>
          <div className="bg-[#101929] px-4 py-3">
            <div className="text-xs font-bold text-[#E5C787]">3. رد مباشر على واتساب</div>
            <p className="text-xs text-slate-300 mt-0.5">
              تصلك تفاصيل الوحدة الأنسب وتحديد موعد المعاينة فوراً.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Request Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-[#E5E0D5] rounded-2xl p-5 sm:p-8 space-y-6"
        >
          {/* Group 1: Full Client Information */}
          <div className="space-y-4">
            <div className="pb-3 border-b border-[#E5E0D5]">
              <h2 className="font-display text-lg font-extrabold text-[#0B1320]">
                1. بيانات التواصل والعميل
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                لا يلزم تسجيل الدخول — يكفي كتابة اسمك ورقم هاتفك للتواصل والرد عليك عبر واتساب فوراً.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  الاسم الكامل <span className="text-[#9A7028]">*</span>
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  maxLength={80}
                  required
                  placeholder="الاسم الثلاثي أو الرباعي"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  رقم الهاتف للتواصل <span className="text-[#9A7028]">*</span>
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  maxLength={20}
                  required
                  placeholder="010XXXXXXXX"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg text-left focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  رقم الواتساب (اختياري إذا كان نفس الهاتف)
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={clientWhatsapp}
                  onChange={(e) => setClientWhatsapp(e.target.value)}
                  maxLength={20}
                  placeholder="011XXXXXXXX"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg text-left focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  البريد الإلكتروني (اختياري)
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  maxLength={120}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg text-left focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  الكلية والفرقة / الوظيفة (اختياري)
                </label>
                <input
                  type="text"
                  value={clientCollegeOrJob}
                  onChange={(e) => setClientCollegeOrJob(e.target.value)}
                  maxLength={100}
                  placeholder="مثال: كلية الطب — الفرقة الثانية"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  المحافظة / المركز القادم منه (اختياري)
                </label>
                <input
                  type="text"
                  value={clientCity}
                  onChange={(e) => setClientCity(e.target.value)}
                  maxLength={80}
                  placeholder="مثال: مركز ملوي — محافظة المنيا"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>
            </div>
          </div>

          {/* Group 2: Desired Unit Specs */}
          <div className="space-y-4 pt-2">
            <div className="pb-3 border-b border-[#E5E0D5]">
              <h2 className="font-display text-lg font-extrabold text-[#0B1320]">
                2. مواصفات العقار المطلوب في دماريس
              </h2>
            </div>

            {/* Deal Type Segmented Selector: Rent vs Sale */}
            <div>
              <div className="text-xs font-semibold text-stone-700 mb-2">
                نوع الطلب <span className="text-[#9A7028]">*</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 p-1 bg-[#EFECE4] rounded-xl">
                <button
                  type="button"
                  onClick={() => handleDealTypeChange('rent')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    dealType === 'rent'
                      ? 'bg-[#0D3B2E] text-white shadow-xs'
                      : 'text-stone-700 hover:text-[#0B1320] hover:bg-white/60'
                  }`}
                >
                  <span>إيجار</span>
                  <span
                    className={`text-[11px] font-medium hidden sm:inline ${
                      dealType === 'rent' ? 'text-white/80' : 'text-stone-500'
                    }`}
                  >
                    (شهري / طلابي / عائلي)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDealTypeChange('sale')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    dealType === 'sale'
                      ? 'bg-[#0B1320] text-[#E5C787] shadow-xs'
                      : 'text-stone-700 hover:text-[#0B1320] hover:bg-white/60'
                  }`}
                >
                  <span>تمليك</span>
                  <span
                    className={`text-[11px] font-medium hidden sm:inline ${
                      dealType === 'sale' ? 'text-[#E5C787]/80' : 'text-stone-500'
                    }`}
                  >
                    (شراء شقة أو وحدة)
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  نوع الوحدة
                </label>
                <select
                  value={unitType}
                  onChange={(e) => setUnitType(e.target.value as UnitType)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                >
                  {(Object.keys(UNIT_TYPE_LABELS) as UnitType[]).map((key) => (
                    <option key={key} value={key}>
                      {dealType === 'sale' && key === 'apartment'
                        ? 'شقة سكنية'
                        : UNIT_TYPE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  فئة السكن
                </label>
                <select
                  value={tenantGender}
                  onChange={(e) => setTenantGender(e.target.value as TenantGender)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                >
                  {(Object.keys(GENDER_LABELS) as TenantGender[]).map((key) => (
                    <option key={key} value={key}>
                      {GENDER_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  النطاق المفضل
                </label>
                <select
                  value={preferredArea}
                  onChange={(e) => setPreferredArea(e.target.value as DamareesArea)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                >
                  {(Object.keys(AREA_LABELS) as DamareesArea[]).map((key) => (
                    <option key={key} value={key}>
                      {AREA_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {dealType === 'sale'
                    ? 'أقصى ميزانية للشراء / التمليك (ج.م)'
                    : 'أقصى ميزانية شهرية (ج.م)'}
                </label>
                <input
                  type="number"
                  min={dealType === 'sale' ? 50000 : 200}
                  max={dealType === 'sale' ? 50000000 : 100000}
                  step={dealType === 'sale' ? 10000 : 50}
                  value={maxBudgetEgp}
                  onChange={(e) => setMaxBudgetEgp(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  عدد الغرف المطلوبة
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={roomsNeeded}
                  onChange={(e) => setRoomsNeeded(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {dealType === 'sale' ? 'موعد الشراء / الاستلام' : 'موعد السكن المطلوب'}
                </label>
                <input
                  type="text"
                  value={moveInDate}
                  onChange={(e) => setMoveInDate(e.target.value)}
                  maxLength={40}
                  required
                  className="w-full px-3 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-stone-700 mb-2">
                المرافق والتجهيزات المطلوبة
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ALL_AMENITIES.map((key) => {
                  const active = requiredAmenities.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleAmenity(key)}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#ECF3F0] border-[#0D3B2E] text-[#082920]'
                          : 'bg-[#FAF9F6] border-[#E5E0D5] text-stone-600 hover:bg-white'
                      }`}
                    >
                      <span>{AMENITY_LABELS[key]}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#0D3B2E]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                تفاصيل وشروط إضافية للعقار (اختياري)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={1000}
                placeholder="مثال: أرغب في دور منخفض أو وجود أسانسير، قرب بوابة كلية الطب، شقة هادئة للمذاكرة..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E] resize-none"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          {successMsg && (
            <div className="rounded-xl bg-[#ECF3F0] border border-[#0D3B2E]/25 p-4 space-y-3">
              <div className="text-xs font-bold text-[#082920] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#0D3B2E] mt-0.5 shrink-0" />
                <span>{successMsg}</span>
              </div>

              {welcomeDelivery?.messageText && (
                <div className="bg-white border border-[#E5E0D5] rounded-lg p-3.5 text-xs text-stone-700 leading-relaxed whitespace-pre-line">
                  <div className="text-[11px] font-bold text-[#8A611C] mb-1.5">
                    {welcomeDelivery.delivered
                      ? 'نسخة رسالة الترحيب المرسلة تلقائياً على واتساب:'
                      : 'رسالة الترحيب الاحترافية الجاهزة على واتساب:'}
                  </div>
                  {welcomeDelivery.messageText}
                </div>
              )}

              {welcomeDelivery && !welcomeDelivery.delivered && (
                <a
                  href={`https://wa.me/${cleanPhoneForWhatsApp(adminContactPhone || PAYMENT_RECEIVER_PHONE)}?text=${encodeURIComponent(lastSubmittedSummary)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  تأكيد واستلام الرد عبر واتساب الإدارة الآن
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'جارٍ إرسال الطلب...' : 'إرسال طلب العقار الآن'}
          </button>
        </form>

        {/* Client's Previous Requests & Admin Replies */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E5E0D5] rounded-2xl p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E5E0D5]">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#0B1320]">
                  طلباتي السابقة وردود الإدارة
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  يصل رد إدارة سكن دماريس مباشرةً إلى رقم الواتساب والهاتف المسجّل في طلبك.
                </p>
              </div>
              <FileText className="w-5 h-5 text-[#B3873B] shrink-0" />
            </div>

            {isSignedIn && loading ? (
              <div className="py-10 text-center text-sm text-stone-500">
                جارٍ تحميل طلباتك...
              </div>
            ) : (isSignedIn ? myRequests : guestRequests).length === 0 ? (
              <div className="py-10 text-center text-sm text-stone-500 leading-relaxed">
                لم تقدّم أي طلب عقار مخصص حتى الآن. املأ اسمك ورقم هاتفك ومواصفات السكن في النموذج المقابل بدون الحاجة لتسجيل الدخول، وسنتواصل معك فوراً عبر واتساب.
              </div>
            ) : (
              <div className="divide-y divide-[#E5E0D5]">
                {(isSignedIn ? myRequests : guestRequests).map((req) => (
                  <div key={req.id} className="py-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center flex-wrap gap-1.5 text-sm font-bold text-[#0B1320]">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              req.dealType === 'sale'
                                ? 'bg-[#FAF5EA] text-[#8A611C] border border-[#DFC793]'
                                : 'bg-[#ECF3F0] text-[#0D3B2E]'
                            }`}
                          >
                            {DEAL_TYPE_LABELS[req.dealType || 'rent']}
                          </span>
                          <span>
                            {UNIT_TYPE_LABELS[req.unitType]} · {AREA_LABELS[req.preferredArea]}
                          </span>
                        </div>
                        <div className="text-xs text-stone-500 mt-0.5 tabular-nums">
                          {GENDER_LABELS[req.tenantGender]} · حتى {formatEgp(req.maxBudgetEgp)} ج.م
                          {req.dealType === 'sale' ? ' (تمليك)' : ' / شهرياً'} · {req.roomsNeeded} غرف
                        </div>
                        {formatRequestDateTime(req.createdAt) && (
                          <div className="text-[11px] text-stone-400 mt-0.5 tabular-nums">
                            {formatRequestDateTime(req.createdAt)}
                          </div>
                        )}
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          req.status === 'fulfilled'
                            ? 'text-[#0D3B2E]'
                            : req.status === 'searching'
                              ? 'text-[#9A7028]'
                              : req.status === 'closed'
                                ? 'text-stone-500'
                                : 'text-slate-700'
                        }`}
                      >
                        {PROPERTY_REQUEST_STATUS_LABELS[req.status]}
                      </span>
                    </div>

                    {req.notes && (
                      <p className="text-xs text-stone-600 leading-relaxed">{req.notes}</p>
                    )}

                    {req.adminReply ? (
                      <div className="p-3.5 rounded-xl bg-[#FAF5EA] border border-[#DFC793] space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#8A611C]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>رد إدارة سكن دماريس:</span>
                        </div>
                        <p className="text-xs text-[#0B1320] leading-relaxed whitespace-pre-line">
                          {req.adminReply}
                        </p>
                        {req.matchedListingId && (
                          <button
                            type="button"
                            onClick={() => onOpenMatchedListing(req.matchedListingId)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#0D3B2E] hover:underline cursor-pointer"
                          >
                            عرض الوحدة المقترحة: {req.matchedListingTitle || 'فتح الإعلان'}
                            <ArrowUpLeft className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-stone-500">
                        <Clock className="w-3.5 h-3.5 text-[#B3873B]" />
                        <span>
                          تم إرسال الطلب للإدارة — سيصلك الرد على رقم{' '}
                          <span dir="ltr" className="font-mono font-semibold text-[#0B1320]">
                            {req.clientWhatsapp || req.clientPhone}
                          </span>
                          .
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
