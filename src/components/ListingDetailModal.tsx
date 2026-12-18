import React, { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  X,
} from 'lucide-react';
import {
  AMENITY_LABELS,
  AREA_LABELS,
  GENDER_LABELS,
  PHONE_REGEX,
  UNIT_TYPE_LABELS,
  cleanPhoneForWhatsApp,
  formatEgp,
  type HousingListing,
  type UserProfile,
} from '../types/housing';
import { SmartImage } from './SmartImage';

interface ListingDetailModalProps {
  listing: HousingListing;
  isSaved: boolean;
  isSignedIn: boolean;
  userProfile: UserProfile | null;
  onClose: () => void;
  onToggleSave: (listing: HousingListing) => void;
  onSignInPrompt: () => void;
  onSubmitInquiry: (payload: {
    listingId: string;
    listingTitle: string;
    brokerId: string;
    studentName: string;
    studentPhone: string;
    moveInDate: string;
    message: string;
  }) => Promise<void>;
}

export function ListingDetailModal({
  listing,
  isSaved,
  isSignedIn,
  userProfile,
  onClose,
  onToggleSave,
  onSignInPrompt,
  onSubmitInquiry,
}: ListingDetailModalProps) {
  const [studentName, setStudentName] = useState(userProfile?.displayName || '');
  const [studentPhone, setStudentPhone] = useState(userProfile?.phone || '');
  const [moveInDate, setMoveInDate] = useState('بداية الفصل الدراسي القادم');
  const [message, setMessage] = useState(
    `السلام عليكم، أرغب في الاستفسار ومعاينة "${listing.title}".`,
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  const waNumber = cleanPhoneForWhatsApp(listing.contactPhone);
  const waText = encodeURIComponent(
    `السلام عليكم، شاهدت إعلانك على منصة سكن دماريس: ${listing.title} (${formatEgp(listing.priceEgp)} ج.م/شهرياً). هل الوحدة متاحة للمعاينة؟`,
  );

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (listing.isPreviewSample) {
      setFormError('هذه وحدة عرض استرشادية. يمكنك التواصل المباشر أو نشر إعلانات حقيقية من لوحة السمسار أو الإدارة.');
      return;
    }

    if (!isSignedIn) {
      onSignInPrompt();
      return;
    }

    if (studentName.trim().length < 2) {
      setFormError('يرجى كتابة الاسم الكامل (حرفين على الأقل).');
      return;
    }
    if (!PHONE_REGEX.test(studentPhone.trim())) {
      setFormError('يرجى إدخال رقم هاتف مصري صحيح (8 إلى 20 رقماً).');
      return;
    }
    if (message.trim().length < 5) {
      setFormError('يرجى كتابة رسالة قصيرة للسمسار.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitInquiry({
        listingId: listing.id,
        listingTitle: listing.title,
        brokerId: listing.ownerId,
        studentName: studentName.trim(),
        studentPhone: studentPhone.trim(),
        moveInDate: moveInDate.trim() || 'فوراً',
        message: message.trim(),
      });
      setSubmitted(true);
    } catch {
      setFormError('تعذر إرسال الطلب حالياً. يرجى المحاولة مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs p-0 sm:p-6 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="listing-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[94dvh] sm:max-h-[90dvh] bg-white rounded-t-2xl sm:rounded-2xl border border-[#E5E0D5] overflow-hidden shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Sticky Top Strip */}
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-b border-[#E5E0D5] bg-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-slate-500 min-w-0 truncate">
            <span className="font-semibold text-[#0D3B2E] shrink-0">
              {UNIT_TYPE_LABELS[listing.unitType]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{GENDER_LABELS[listing.tenantGender]}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{AREA_LABELS[listing.area]}</span>
            {listing.isFeatured && (
              <>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline font-semibold text-amber-700 shrink-0">
                  إعلان مميز
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave(listing)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-[#0D3B2E] text-white'
                  : 'bg-[#EFECE4] text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
              {isSaved ? 'محفوظة' : 'حفظ'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center text-slate-500 hover:text-[#0B1320] hover:bg-[#EFECE4] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Contiguous 2-Column Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Primary Property Info Column */}
            <div className="lg:col-span-7 p-4 sm:p-6 lg:p-8 lg:border-l border-[#E5E0D5] space-y-5 sm:space-y-6">
            <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#EFECE4]">
              <SmartImage
                src={listing.imageUrl}
                alt={listing.title}
                fallbackTitle={listing.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div>
              <h2
                id="listing-detail-title"
                className="font-display text-2xl font-extrabold text-[#0B1320] leading-snug mb-2"
              >
                {listing.title}
              </h2>
              <p className="text-sm text-slate-600 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#0D3B2E] shrink-0" />
                <span>
                  {AREA_LABELS[listing.area]} — {listing.addressHint}
                </span>
              </p>
            </div>

            {/* Clean Architectural Specs Bar (No Nested Cards) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#E5E0D5] tabular-nums">
              <div>
                <div className="text-xs text-slate-500 mb-0.5">الغرف</div>
                <div className="text-base font-bold text-[#0B1320]">{listing.roomsCount} غرف</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-0.5">السعة</div>
                <div className="text-base font-bold text-[#0B1320]">{listing.bedsCount} سرير</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-0.5 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  الدور
                </div>
                <div className="text-base font-bold text-[#0B1320]">
                  {listing.floorNumber === 0 ? 'الأرضي' : `الدور ${listing.floorNumber}`}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-0.5 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  للجامعة
                </div>
                <div className="text-base font-bold text-[#0B1320]">
                  {listing.distanceMinutes} دقائق مشياً
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1320] mb-2">
                وصف الوحدة السكنية
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {listing.description}
              </p>
            </div>

            {/* Amenities List (Clean typographic grid, zero pill clutter) */}
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1320] mb-3">
                المرافق والتجهيزات المتوفرة
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-2.5 gap-x-4">
                {listing.amenities.map((amenity) => (
                  <div
                    key={amenity}
                    className="flex items-center gap-2 text-sm text-slate-700"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#0D3B2E] shrink-0" />
                    <span>{AMENITY_LABELS[amenity]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Contiguous Contact & Booking Sidebar */}
          <div className="lg:col-span-5 p-6 sm:p-8 bg-slate-50/70 flex flex-col gap-6">
            {/* Price & Broker Identity */}
            <div>
              <div className="text-xs text-slate-500 mb-1">الإيجار الشهري</div>
              <div className="flex items-baseline gap-1.5 mb-4">
                <span className="font-display text-3xl font-extrabold text-[#0B1320] tabular-nums">
                  {formatEgp(listing.priceEgp)}
                </span>
                <span className="text-sm font-medium text-slate-600">جنيه مصري / شهر</span>
              </div>

              <div className="py-3.5 border-y border-[#E5E0D5] flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#0B1320] flex items-center gap-1.5">
                    <span>{listing.brokerName}</span>
                    {listing.isBrokerVerified && (
                      <CheckCircle2 className="w-4 h-4 text-[#0D3B2E]" />
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {listing.brokerOffice || 'وسيط عقاري بمنطقة دماريس'}
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-600 tabular-nums" dir="ltr">
                  {listing.contactPhone}
                </span>
              </div>

              {/* Direct Call & WhatsApp Buttons */}
              <div className="grid grid-cols-2 gap-3 mt-4">
                <a
                  href={`tel:${listing.contactPhone}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" />
                  اتصال مباشر
                </a>
                <a
                  href={`https://wa.me/${waNumber}?text=${waText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B1320] bg-white border border-[#DDD7C9] hover:bg-[#EFECE4] rounded-lg transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-700" />
                  واتساب
                </a>
              </div>
            </div>

            {/* Inspection / Booking Request Form */}
            <div className="pt-2 border-t border-[#E5E0D5]">
              <h3 className="font-display text-base font-bold text-[#0B1320] mb-1">
                حجز موعد معاينة سريع
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                أرسل بياناتك للسمسار لتنسيق موعد معاينة الوحدة في دماريس.
              </p>

              {submitted ? (
                <div className="p-4 rounded-xl bg-[#ECF3F0] border border-[#0D3B2E]/20 text-sm text-[#082920]">
                  <div className="font-bold mb-1">تم إرسال طلب المعاينة بنجاح</div>
                  <p className="text-xs leading-relaxed">
                    وصل طلبك إلى {listing.brokerName} وسيتواصل معك على رقمك {studentPhone}. يمكنك متابعة طلباتك من حسابك.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleInquiry} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      اسم الطالب / المستأجر
                    </label>
                    <input
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      maxLength={80}
                      required
                      placeholder="مثال: أحمد محمد — كلية الهندسة"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        رقم الموبايل / واتساب
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={studentPhone}
                        onChange={(e) => setStudentPhone(e.target.value)}
                        maxLength={20}
                        required
                        placeholder="010XXXXXXXX"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#DDD7C9] rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        موعد الانتقال المتوقع
                      </label>
                      <input
                        type="text"
                        value={moveInDate}
                        onChange={(e) => setMoveInDate(e.target.value)}
                        maxLength={40}
                        required
                        className="w-full px-3 py-2 text-sm bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      ملاحظات للسمسار
                    </label>
                    <textarea
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      maxLength={500}
                      required
                      className="w-full px-3 py-2 text-sm bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E] resize-none"
                    />
                  </div>

                  {formError && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {formError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B1320] hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    {submitting
                      ? 'جارٍ الإرسال...'
                      : isSignedIn
                        ? 'إرسال طلب المعاينة'
                        : 'سجّل الدخول لإرسال طلب المعاينة'}
                  </button>
                </form>
              )}
            </div>
          </div>
          </div>
        </div>

        {/* Mobile Quick Contact Bar (Thumb-Zone Ergonomics) */}
        <div className="lg:hidden shrink-0 border-t border-[#E5E0D5] bg-white px-4 py-3 pb-safe flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-[11px] text-stone-500">الإيجار الشهري</div>
            <div className="font-display text-lg font-extrabold text-[#0B1320] tabular-nums leading-tight">
              {formatEgp(listing.priceEgp)}{' '}
              <span className="text-xs font-medium text-stone-500">ج.م</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`tel:${listing.contactPhone}`}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg whitespace-nowrap"
            >
              <Phone className="w-4 h-4" />
              اتصال
            </a>
            <a
              href={`https://wa.me/${waNumber}?text=${waText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#0B1320] bg-[#FAF5EA] border border-[#DFC793] hover:bg-[#F3E7CC] rounded-lg whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-emerald-700" />
              واتساب
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
