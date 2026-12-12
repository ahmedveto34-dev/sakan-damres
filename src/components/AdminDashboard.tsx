import { useState } from 'react';
import {
  Check,
  Database,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AMENITY_LABELS,
  AREA_LABELS,
  GENDER_LABELS,
  PROPERTY_REQUEST_STATUS_LABELS,
  STATUS_LABELS,
  SUB_REQUEST_LABELS,
  UNIT_TYPE_LABELS,
  cleanPhoneForWhatsApp,
  formatEgp,
  type HousingListing,
  type PropertyRequest,
  type PropertyRequestStatus,
  type SubscriptionRequest,
} from '../types/housing';
import type { WhatsAppDeliveryResult, WhatsAppStatusResult } from '../lib/whatsappService';

interface AdminDashboardProps {
  allListings: HousingListing[];
  allSubRequests: SubscriptionRequest[];
  allPropertyRequests: PropertyRequest[];
  whatsappStatus: WhatsAppStatusResult;
  loading: boolean;
  seeding: boolean;
  onSeedSampleListings: () => Promise<void>;
  onToggleFeatured: (listingId: string, nextFeatured: boolean) => Promise<void>;
  onDeleteListing: (listingId: string) => Promise<void>;
  onProcessRequest: (
    req: SubscriptionRequest,
    decision: 'approved' | 'rejected',
    note: string,
  ) => Promise<void>;
  onReplyPropertyRequest: (
    req: PropertyRequest,
    payload: {
      status: PropertyRequestStatus;
      adminReply: string;
      matchedListingId: string;
      matchedListingTitle: string;
    },
  ) => Promise<WhatsAppDeliveryResult | null>;
  onDeletePropertyRequest: (requestId: string) => Promise<void>;
}

type AdminTab = 'property_requests' | 'sub_requests' | 'listings';

export function AdminDashboard({
  allListings,
  allSubRequests,
  allPropertyRequests,
  whatsappStatus,
  loading,
  seeding,
  onSeedSampleListings,
  onToggleFeatured,
  onDeleteListing,
  onProcessRequest,
  onReplyPropertyRequest,
  onDeletePropertyRequest,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('property_requests');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Per-property-request draft state for Admin replies
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, PropertyRequestStatus>>({});
  const [matchedListingDrafts, setMatchedListingDrafts] = useState<Record<string, string>>({});
  const [waDeliveries, setWaDeliveries] = useState<Record<string, WhatsAppDeliveryResult>>({});

  const confirmedRevenue = allSubRequests
    .filter((r) => r.status === 'approved')
    .reduce((acc, r) => acc + r.amountEgp, 0);
  const pendingSubCount = allSubRequests.filter((r) => r.status === 'pending').length;
  const openPropReqCount = allPropertyRequests.filter(
    (r) => r.status === 'pending' || r.status === 'searching',
  ).length;
  const featuredCount = allListings.filter((l) => l.isFeatured).length;

  const handleDecision = async (req: SubscriptionRequest, decision: 'approved' | 'rejected') => {
    setProcessingId(req.id);
    try {
      await onProcessRequest(req, decision, notes[req.id] || '');
    } finally {
      setProcessingId(null);
    }
  };

  const handleSavePropertyReply = async (req: PropertyRequest) => {
    const replyText = (replyDrafts[req.id] ?? req.adminReply).trim();
    const nextStatus: PropertyRequestStatus =
      statusDrafts[req.id] ?? (replyText ? 'fulfilled' : req.status);
    const listingId = matchedListingDrafts[req.id] ?? req.matchedListingId;
    const matchedListing = allListings.find((l) => l.id === listingId);

    setProcessingId(req.id);
    try {
      const waResult = await onReplyPropertyRequest(req, {
        status: nextStatus,
        adminReply: replyText,
        matchedListingId: listingId,
        matchedListingTitle: matchedListing ? matchedListing.title : req.matchedListingTitle,
      });
      if (waResult) {
        setWaDeliveries((prev) => ({ ...prev, [req.id]: waResult }));
      }
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E0D5]">
        <div>
          <div className="text-xs font-semibold text-[#8A611C] mb-1">
            لوحة صاحب المنصة · إدارة الطلبات والإيرادات
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1320]">
            إدارة منصة سكن دماريس
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void onSeedSampleListings()}
          disabled={seeding}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B1320] bg-white border border-[#DDD7C9] hover:bg-[#FAF5EA] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <Database className="w-4 h-4 text-[#0D3B2E]" />
          {seeding ? 'جارٍ النشر...' : 'نشر 6 وحدات نموذجية لدماريس'}
        </button>
      </div>

      {/* Platform KPIs Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E0D5] rounded-xl divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#E5E0D5] tabular-nums">
        <div className="p-5">
          <div className="text-xs text-stone-500 mb-1">إجمالي الإيرادات المؤكدة</div>
          <div className="font-display text-2xl font-extrabold text-[#0D3B2E]">
            {formatEgp(confirmedRevenue)}{' '}
            <span className="text-xs font-medium text-stone-500">ج.م</span>
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-stone-500 mb-1">طلبات عقار مفتوحة</div>
          <div className="font-display text-2xl font-extrabold text-[#9A7028]">
            {openPropReqCount}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-stone-500 mb-1">طلبات دفع قيد المراجعة</div>
          <div className="font-display text-2xl font-extrabold text-[#0B1320]">
            {pendingSubCount}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-stone-500 mb-1">الوحدات / المميزة</div>
          <div className="font-display text-2xl font-extrabold text-[#0B1320]">
            {allListings.length}{' '}
            <span className="text-xs font-medium text-stone-500">({featuredCount} مميز)</span>
          </div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-xl w-fit overflow-x-auto max-w-full">
        <button
          type="button"
          onClick={() => setTab('property_requests')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'property_requests'
              ? 'bg-[#0B1320] text-[#E5C787] font-semibold'
              : 'text-stone-700 hover:text-[#0B1320]'
          }`}
        >
          طلبات العقار بالمواصفات ({allPropertyRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('sub_requests')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'sub_requests'
              ? 'bg-[#0B1320] text-[#E5C787] font-semibold'
              : 'text-stone-700 hover:text-[#0B1320]'
          }`}
        >
          طلبات الاشتراكات والتمييز ({allSubRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('listings')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'listings'
              ? 'bg-[#0B1320] text-[#E5C787] font-semibold'
              : 'text-stone-700 hover:text-[#0B1320]'
          }`}
        >
          جميع الوحدات السكنية ({allListings.length})
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 text-center text-sm text-stone-500">
          جارٍ تحميل بيانات الإدارة...
        </div>
      ) : tab === 'property_requests' ? (
        <div className="space-y-5">
          <div className="bg-[#FAF5EA] border border-[#DFC793] rounded-xl px-5 py-3.5 text-xs text-[#0B1320] leading-relaxed">
            {whatsappStatus.verified
              ? `الربط التلقائي عبر Meta WhatsApp Cloud API مفعّل ومتصل بنجاح${whatsappStatus.displayPhone ? ` (${whatsappStatus.displayPhone})` : ''}: تصل رسالة الترحيب وردود الإدارة تلقائياً إلى واتساب العميل.`
              : whatsappStatus.hint ||
                'ملاحظة: لتفعيل الإرسال الصامت التلقائي 100% عبر واتساب، أضف مفاتيح WHATSAPP_ACCESS_TOKEN و WHATSAPP_PHONE_NUMBER_ID في إعدادات Secrets. وحتى ذلك الحين تُجهَّز الرسالة الاحترافية تلقائياً للإرسال بضغطة واحدة عبر واتساب.'}
          </div>

          {allPropertyRequests.length === 0 ? (
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-12 text-center text-sm text-stone-500">
              لا توجد طلبات عقار مخصصة من العملاء حتى الآن. عندما يقدم عميل طلباً من صفحة "اطلب سكنك" سيظهر هنا بكامل بياناته للرد الفوري.
            </div>
          ) : (
            allPropertyRequests.map((req) => {
              const currentReply = replyDrafts[req.id] ?? req.adminReply;
              const currentStatus = statusDrafts[req.id] ?? req.status;
              const currentMatchedId = matchedListingDrafts[req.id] ?? req.matchedListingId;
              const waNum = cleanPhoneForWhatsApp(req.clientWhatsapp || req.clientPhone);
              const waMsg = encodeURIComponent(
                `السلام عليكم أ. ${req.clientName}، معك إدارة منصة سكن دماريس بخصوص طلبك (${UNIT_TYPE_LABELS[req.unitType]} في ${AREA_LABELS[req.preferredArea]}):\n${currentReply || 'تم توفير سكن مطابق لمواصفاتك المطلوبة، يرجى التواصل لتحديد موعد المعاينة.'}`,
              );

              return (
                <div
                  key={req.id}
                  className="bg-white border border-[#E5E0D5] rounded-2xl overflow-hidden"
                >
                  {/* Request Top Header */}
                  <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center flex-wrap gap-2 text-sm">
                      <span className="font-display font-extrabold text-[#0B1320]">
                        {req.clientName}
                      </span>
                      <span aria-hidden="true" className="text-stone-300">·</span>
                      <span className="font-semibold text-[#0D3B2E]">
                        {UNIT_TYPE_LABELS[req.unitType]} — {GENDER_LABELS[req.tenantGender]}
                      </span>
                      <span aria-hidden="true" className="text-stone-300">·</span>
                      <span className="text-stone-600 tabular-nums">
                        ميزانية حتى {formatEgp(req.maxBudgetEgp)} ج.م
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-xs font-bold ${
                          req.status === 'fulfilled'
                            ? 'text-[#0D3B2E]'
                            : req.status === 'searching'
                              ? 'text-[#9A7028]'
                              : req.status === 'closed'
                                ? 'text-stone-500'
                                : 'text-[#0B1320]'
                        }`}
                      >
                        {PROPERTY_REQUEST_STATUS_LABELS[req.status]}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeletePropertyRequest(req.id)}
                        aria-label="حذف الطلب"
                        className="p-1.5 text-stone-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Full Client Data + Desired Specs + Admin Reply Form */}
                  <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Column 1: Complete Client Profile & Desired Specs */}
                    <div className="lg:col-span-6 space-y-4">
                      <div>
                        <div className="text-xs font-bold text-[#8A611C] mb-2">
                          بيانات العميل الكاملة
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-4 text-xs text-stone-700">
                          <div className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-[#0D3B2E] shrink-0" />
                            <span>الهاتف:</span>
                            <a
                              href={`tel:${req.clientPhone}`}
                              dir="ltr"
                              className="font-mono font-semibold text-[#0B1320] hover:underline tabular-nums"
                            >
                              {req.clientPhone}
                            </a>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span>واتساب:</span>
                            <span dir="ltr" className="font-mono font-semibold text-[#0B1320] tabular-nums">
                              {req.clientWhatsapp}
                            </span>
                          </div>
                          {req.clientEmail && (
                            <div className="flex items-center gap-1.5 sm:col-span-2">
                              <Mail className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span>البريد:</span>
                              <span dir="ltr" className="font-mono text-stone-800 truncate">
                                {req.clientEmail}
                              </span>
                            </div>
                          )}
                          {req.clientCollegeOrJob && (
                            <div className="flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span>الكلية / الوظيفة: {req.clientCollegeOrJob}</span>
                            </div>
                          )}
                          {req.clientCity && (
                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span>المحافظة / المركز: {req.clientCity}</span>
                            </div>
                          )}
                          {req.userId === 'guest' && (
                            <div className="text-[11px] font-semibold text-[#8A611C] sm:col-span-2">
                              طلب مباشر برقم الهاتف (بدون حساب بريد)
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#E5E0D5] space-y-2">
                        <div className="text-xs font-bold text-[#0D3B2E]">
                          المواصفات المطلوبة في دماريس
                        </div>
                        <div className="text-xs text-stone-700 flex flex-wrap gap-x-2.5 gap-y-1 tabular-nums">
                          <span>النطاق: {AREA_LABELS[req.preferredArea]}</span>
                          <span aria-hidden="true" className="text-stone-300">·</span>
                          <span>الغرف: {req.roomsNeeded}</span>
                          <span aria-hidden="true" className="text-stone-300">·</span>
                          <span>موعد السكن: {req.moveInDate}</span>
                        </div>
                        {req.requiredAmenities.length > 0 && (
                          <div className="text-xs text-stone-600">
                            المرافق:{' '}
                            {req.requiredAmenities.map((a) => AMENITY_LABELS[a]).join('، ')}
                          </div>
                        )}
                        {req.notes && (
                          <p className="text-xs text-stone-700 bg-[#FAF9F6] border border-[#E5E0D5] rounded-lg p-3 leading-relaxed">
                            {req.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Column 2: Admin Fulfillment & Instant Reply */}
                    <div className="lg:col-span-6 lg:border-r lg:border-[#E5E0D5] lg:pr-6 space-y-3">
                      <div className="text-xs font-bold text-[#0B1320]">
                        الرد على العميل فور التوفير
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            حالة الطلب
                          </label>
                          <select
                            value={currentStatus}
                            onChange={(e) =>
                              setStatusDrafts((prev) => ({
                                ...prev,
                                [req.id]: e.target.value as PropertyRequestStatus,
                              }))
                            }
                            className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                          >
                            <option value="pending">طلب جديد قيد المراجعة</option>
                            <option value="searching">جاري توفير العقار</option>
                            <option value="fulfilled">تم التوفير والرد من الإدارة</option>
                            <option value="closed">مكتمل / مغلق</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            إرفاق وحدة من المنصة (اختياري)
                          </label>
                          <select
                            value={currentMatchedId}
                            onChange={(e) =>
                              setMatchedListingDrafts((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                          >
                            <option value="">بدون إرفاق إعلان محدد</option>
                            {allListings.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.title} ({formatEgp(item.priceEgp)} ج.م)
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                          رسالة الرد للعميل (تظهر في حسابه فوراً)
                        </label>
                        <textarea
                          rows={3}
                          value={currentReply}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          maxLength={1000}
                          placeholder="اكتب تفاصيل العقار الذي تم توفيره، السعر، العنوان في دماريس، وموعد المعاينة..."
                          className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E] resize-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          disabled={processingId === req.id}
                          onClick={() => void handleSavePropertyReply(req)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {processingId === req.id
                            ? 'جارٍ الحفظ والإرسال...'
                            : whatsappStatus.verified
                              ? 'حفظ وإرسال تلقائي عبر واتساب'
                              : 'حفظ وتجهيز رد واتساب'}
                        </button>

                        <a
                          href={waDeliveries[req.id]?.whatsappUrl || `https://wa.me/${waNum}?text=${waMsg}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1320] bg-[#FAF5EA] hover:bg-[#F3E7CC] border border-[#DFC793] rounded-lg transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#0D3B2E]" />
                          فتح وإرسال عبر واتساب
                        </a>

                        <a
                          href={`tel:${req.clientPhone}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 bg-white border border-[#DDD7C9] hover:bg-stone-50 rounded-lg transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          اتصال
                        </a>
                      </div>

                      {waDeliveries[req.id] && (
                        <div className="p-3 rounded-lg bg-[#ECF3F0] border border-[#0D3B2E]/20 text-xs text-[#082920] space-y-1">
                          <div className="font-bold">
                            {waDeliveries[req.id].delivered
                              ? 'تم إرسال الرد تلقائياً إلى واتساب العميل بنجاح.'
                              : 'تم حفظ الرد وتجهيز رسالة واتساب — اضغط "فتح وإرسال عبر واتساب" لإرسالها فوراً.'}
                          </div>
                          {!waDeliveries[req.id].delivered && waDeliveries[req.id].hint && (
                            <p className="text-[11px] text-[#8A611C] leading-relaxed">
                              السبب التقني: {waDeliveries[req.id].hint}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : tab === 'sub_requests' ? (
        <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden">
          {allSubRequests.length === 0 ? (
            <div className="p-12 text-center text-sm text-stone-500">
              لا توجد طلبات اشتراك أو تمييز من السماسرة حتى الآن.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E0D5]">
              {allSubRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center flex-wrap gap-2 text-xs text-stone-500">
                      <span className="font-bold text-[#0B1320]">{req.brokerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums" dir="ltr">
                        {req.contactPhone}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {req.paymentMethod === 'vodafone_cash' ? 'كاش (محفظة إلكترونية)' : 'إنستاباي'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#0B1320]">
                        مرجع: {req.transferReference}
                      </span>
                    </div>

                    <div className="text-sm font-bold text-[#0D3B2E]">
                      {SUB_REQUEST_LABELS[req.requestType]} —{' '}
                      <span className="tabular-nums">{formatEgp(req.amountEgp)} ج.م</span>
                    </div>

                    {req.targetListingTitle && (
                      <div className="text-xs text-stone-600">
                        الإعلان المستهدف: {req.targetListingTitle}
                      </div>
                    )}
                  </div>

                  {req.status === 'pending' ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                      <input
                        type="text"
                        value={notes[req.id] || ''}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        maxLength={200}
                        placeholder="ملاحظة اختيارية للسمسار"
                        className="px-3 py-1.5 text-xs border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                      />
                      <button
                        type="button"
                        disabled={processingId === req.id}
                        onClick={() => void handleDecision(req, 'approved')}
                        className="inline-flex items-center justify-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        اعتماد وتفعيل
                      </button>
                      <button
                        type="button"
                        disabled={processingId === req.id}
                        onClick={() => void handleDecision(req, 'rejected')}
                        className="inline-flex items-center justify-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        رفض
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`text-xs font-bold whitespace-nowrap ${
                        req.status === 'approved' ? 'text-[#0D3B2E]' : 'text-red-700'
                      }`}
                    >
                      {req.status === 'approved' ? 'معتمد ومفعّل' : 'مرفوض'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-x-auto">
          {allListings.length === 0 ? (
            <div className="p-12 text-center text-sm text-stone-500">
              قاعدة البيانات لا تحتوي على إعلانات منشورة بعد. يمكنك الضغط على "نشر 6 وحدات نموذجية لدماريس" أعلاه لبدء التشغيل الفوري.
            </div>
          ) : (
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-[#E5E0D5] bg-[#FAF9F6] text-xs font-semibold text-stone-600">
                  <th className="py-3.5 px-5">الوحدة</th>
                  <th className="py-3.5 px-4">النطاق</th>
                  <th className="py-3.5 px-4">الإيجار</th>
                  <th className="py-3.5 px-4">الحالة</th>
                  <th className="py-3.5 px-4">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5] text-sm">
                {allListings.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#0B1320]">{item.title}</div>
                      <div className="text-xs text-stone-500">
                        {UNIT_TYPE_LABELS[item.unitType]} · {item.brokerName}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-stone-600 whitespace-nowrap">
                      {AREA_LABELS[item.area]}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#0B1320] tabular-nums whitespace-nowrap">
                      {formatEgp(item.priceEgp)} ج.م
                    </td>
                    <td className="py-3.5 px-4 text-xs text-stone-700 whitespace-nowrap">
                      {STATUS_LABELS[item.status]}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void onToggleFeatured(item.id, !item.isFeatured)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                            item.isFeatured
                              ? 'bg-[#FAF5EA] text-[#8A611C] border-[#DFC793]'
                              : 'bg-white text-stone-600 border-[#DDD7C9] hover:bg-[#FAF9F6]'
                          }`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              item.isFeatured ? 'fill-[#C69B4B] text-[#9A7028]' : ''
                            }`}
                          />
                          {item.isFeatured ? 'مميز' : 'تمييز'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteListing(item.id)}
                          aria-label="حذف"
                          className="p-1.5 text-stone-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
