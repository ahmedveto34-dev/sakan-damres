import React, { useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Edit3,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AREA_LABELS,
  PLAN_LABELS,
  STATUS_LABELS,
  SUB_REQUEST_LABELS,
  UNIT_TYPE_LABELS,
  cleanPhoneForWhatsApp,
  formatEgp,
  type AccountType,
  type BookingInquiry,
  type HousingListing,
  type InquiryStatus,
  type ListingStatus,
  type PlatformSettings,
  type SubRequestType,
  type SubscriptionRequest,
  type UserProfile,
} from '../types/housing';
import { SmartImage } from './SmartImage';

interface BrokerDashboardProps {
  settings: PlatformSettings;
  userProfile: UserProfile | null;
  brokerListings: HousingListing[];
  incomingInquiries: BookingInquiry[];
  studentInquiries: BookingInquiry[];
  subscriptionRequests: SubscriptionRequest[];
  loading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenNewListing: () => void;
  onEditListing: (listing: HousingListing) => void;
  onChangeListingStatus: (listingId: string, status: ListingStatus) => Promise<void>;
  onDeleteListing: (listingId: string) => Promise<void>;
  onRequestBoost: (listing: HousingListing) => void;
  onOpenPricing: () => void;
  onUpdateInquiryStatus: (inquiryId: string, status: InquiryStatus) => Promise<void>;
  onUpdateProfile: (updates: {
    displayName: string;
    phone: string;
    whatsapp: string;
    accountType: AccountType;
    officeName: string;
  }) => Promise<void>;
  onRequestPlan: (type: SubRequestType) => void;
}

type BrokerTab = 'listings' | 'incoming' | 'sent' | 'account';

export function BrokerDashboard({
  settings,
  userProfile,
  brokerListings,
  incomingInquiries,
  studentInquiries,
  subscriptionRequests,
  loading,
  onSignIn,
  onSignOut,
  onOpenNewListing,
  onEditListing,
  onChangeListingStatus,
  onDeleteListing,
  onRequestBoost,
  onOpenPricing,
  onUpdateInquiryStatus,
  onUpdateProfile,
  onRequestPlan,
}: BrokerDashboardProps) {
  const [activeTab, setActiveTab] = useState<BrokerTab>('listings');
  const [incomingFilter, setIncomingFilter] = useState<'active' | 'archived'>('active');
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [whatsapp, setWhatsapp] = useState(userProfile?.whatsapp || '');
  const [accountType, setAccountType] = useState<AccountType>(
    userProfile?.accountType || 'broker',
  );
  const [officeName, setOfficeName] = useState(userProfile?.officeName || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  useEffect(() => {
    if (!userProfile) return;
    setDisplayName(userProfile.displayName || '');
    setPhone(userProfile.phone || '');
    setWhatsapp(userProfile.whatsapp || '');
    setAccountType(userProfile.accountType || 'broker');
    setOfficeName(userProfile.officeName || '');
  }, [userProfile]);

  if (!userProfile) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="bg-white border border-[#E5E0D5] rounded-2xl p-10">
          <h1 className="font-display text-2xl font-extrabold text-[#0B1320] mb-3">
            سجّل الدخول لإدارة وحداتك وطلبات المعاينة
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-7 max-w-md mx-auto">
            تتيح لك لوحة السمسار نشر الشقق والغرف في دماريس، متابعة استفسارات طلاب جامعة المنيا، وطلب تمييز إعلاناتك في الصدارة.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg transition-colors cursor-pointer"
          >
            تسجيل الدخول بحساب Google
          </button>
        </div>
      </section>
    );
  }

  const activeCount = brokerListings.filter((l) => l.status === 'available').length;
  const newInquiriesCount = incomingInquiries.filter((i) => i.status === 'new').length;
  const reachedQuota = brokerListings.length >= userProfile.maxListings;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSavedMsg('');
    try {
      await onUpdateProfile({
        displayName,
        phone,
        whatsapp,
        accountType,
        officeName,
      });
      setProfileSavedMsg('تم حفظ بيانات حسابك بنجاح.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
      {/* Top Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 sm:pb-6 border-b border-[#E5E0D5]">
        <div>
          <div className="text-xs font-medium text-slate-500 mb-1">
            لوحة التحكم — {PLAN_LABELS[userProfile.subscriptionPlan]}
          </div>
          <h1 className="font-display text-xl sm:text-3xl font-extrabold text-[#0B1320] flex items-center gap-2">
            <span>مرحباً، {userProfile.displayName}</span>
            {userProfile.isVerifiedBroker && (
              <CheckCircle2 className="w-5 h-5 text-[#0D3B2E] shrink-0" aria-label="سمسار موثّق" />
            )}
          </h1>
        </div>

        <div className="flex items-center flex-wrap gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenNewListing}
            disabled={reachedQuota || !settings.allowBrokerPublishing}
            title={
              !settings.allowBrokerPublishing
                ? 'تم إيقاف نشر الإعلانات الجديدة مؤقتاً من قبل الإدارة'
                : reachedQuota
                  ? 'وصلت للحد الأقصى لباقتك الحالية'
                  : 'نشر إعلان جديد'
            }
            className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            نشر وحدة جديدة
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:text-[#0B1320] bg-white border border-[#E5E0D5] hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            خروج
          </button>
        </div>
      </div>

      {!settings.allowBrokerPublishing && (
        <div className="bg-[#FAF5EA] border border-[#DFC793] rounded-xl px-4 sm:px-5 py-3.5 text-xs sm:text-sm text-[#8A611C] leading-relaxed">
          النشر الجديد للإعلانات متوقف مؤقتاً من إعدادات إدارة المنصة. يمكنك الاستمرار في تعديل وحداتك الحالية أو متابعة طلبات المعاينة.
        </div>
      )}

      {/* Quota Warning Banner if limit reached */}
      {reachedQuota && settings.proEnabled && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
            وصلت إلى الحد الأقصى لباقتك الحالية ({userProfile.maxListings} وحدات). قم بالترقية إلى {settings.proPlanName} لنشر حتى {settings.proMaxListings} وحدة والحصول على {settings.proFeaturedCredits} إعلانات مميزة.
          </p>
          <button
            type="button"
            onClick={() => onRequestPlan('plan_pro')}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            ترقية الباقة الآن
          </button>
        </div>
      )}

      {/* Flat Architectural KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E0D5] border border-[#E5E0D5] rounded-xl overflow-hidden tabular-nums">
        <div className="p-4 sm:p-5 bg-white">
          <div className="text-[11px] sm:text-xs text-slate-500 mb-1">الوحدات المنشورة</div>
          <div className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1320]">
            {brokerListings.length}{' '}
            <span className="text-sm font-normal text-slate-400">/ {userProfile.maxListings}</span>
          </div>
        </div>
        <div className="p-4 sm:p-5 bg-white">
          <div className="text-[11px] sm:text-xs text-slate-500 mb-1">المتاحة حالياً</div>
          <div className="font-display text-xl sm:text-2xl font-extrabold text-[#0D3B2E]">{activeCount}</div>
        </div>
        <div className="p-4 sm:p-5 bg-white">
          <div className="text-[11px] sm:text-xs text-slate-500 mb-1">طلبات معاينة جديدة</div>
          <div className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1320]">
            {newInquiriesCount}
          </div>
        </div>
        <div className="p-4 sm:p-5 bg-white">
          <div className="text-[11px] sm:text-xs text-slate-500 mb-1">الباقة الحالية</div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-base sm:text-lg font-bold text-[#0B1320] truncate">
              {PLAN_LABELS[userProfile.subscriptionPlan]}
            </span>
            {userProfile.subscriptionPlan === 'free' && (
              <button
                type="button"
                onClick={onOpenPricing}
                className="text-xs font-semibold text-[#0D3B2E] hover:underline whitespace-nowrap cursor-pointer"
              >
                ترقية
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'listings', label: `وحداتي (${brokerListings.length})` },
            { id: 'incoming', label: `طلبات المعاينة (${incomingInquiries.length})` },
            { id: 'sent', label: `طلباتي كطالب (${studentInquiries.length})` },
            { id: 'account', label: 'الحساب والاشتراكات' },
          ] as { id: BrokerTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white text-[#0B1320] font-semibold shadow-xs'
                : 'text-slate-600 hover:text-[#0B1320]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: My Listings */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 text-center text-sm text-slate-500">
              جارٍ تحميل وحداتك...
            </div>
          ) : brokerListings.length === 0 ? (
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-12 text-center">
              <h2 className="font-display text-lg font-bold text-[#0B1320] mb-2">
                لم تقم بنشر أي وحدة سكنية بعد
              </h2>
              <p className="text-sm text-slate-500 mb-6 max-w-md mx-auto">
                ابدأ بإضافة شقتك أو غرفتك في دماريس ليصل إليها طلاب جامعة المنيا مباشرة بدون عمولات إضافية.
              </p>
              <button
                type="button"
                onClick={onOpenNewListing}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                أضف أول إعلان مجاناً
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[#E5E0D5] rounded-xl divide-y divide-[#E5E0D5]">
              {brokerListings.map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-24 h-18 rounded-lg overflow-hidden bg-[#EFECE4] shrink-0">
                      <SmartImage
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                        <span className="font-semibold text-[#0D3B2E]">
                          {UNIT_TYPE_LABELS[item.unitType]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{AREA_LABELS[item.area]}</span>
                        {item.isFeatured && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-amber-700">إعلان مميز</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-base font-bold text-[#0B1320] truncate">
                        {item.title}
                      </h3>
                      <div className="text-sm font-bold text-[#0B1320] mt-1 tabular-nums">
                        {formatEgp(item.priceEgp)} ج.م{' '}
                        <span className="text-xs font-normal text-slate-500">
                          / شهرياً · الحالة: {STATUS_LABELS[item.status]}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center flex-wrap gap-2 shrink-0">
                    <select
                      aria-label="تغيير حالة الإعلان"
                      value={item.status}
                      onChange={(e) =>
                        void onChangeListingStatus(item.id, e.target.value as ListingStatus)
                      }
                      className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    >
                      <option value="available">متاح للإيجار</option>
                      <option value="rented">تم التأجير</option>
                      <option value="paused">موقوف مؤقتاً</option>
                    </select>

                    {!item.isFeatured && item.status === 'available' && settings.featuredBoostEnabled && (
                      <button
                        type="button"
                        onClick={() => onRequestBoost(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5" />
                        تمييز ({formatEgp(settings.featuredBoostPriceEgp)} ج.م)
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditListing(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-[#EFECE4] hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      تعديل
                    </button>

                    <button
                      type="button"
                      onClick={() => void onDeleteListing(item.id)}
                      aria-label="حذف الإعلان"
                      className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Incoming Student Inquiries */}
      {activeTab === 'incoming' && (() => {
        const activeInquiries = incomingInquiries.filter((i) => i.status !== 'closed');
        const archivedInquiries = incomingInquiries.filter((i) => i.status === 'closed');
        const displayedInquiries =
          incomingFilter === 'archived' ? archivedInquiries : activeInquiries;

        return (
          <div className="space-y-4">
            <div className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-xl w-full sm:w-fit">
              <button
                type="button"
                onClick={() => setIncomingFilter('active')}
                className={`flex-1 sm:flex-none min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  incomingFilter === 'active'
                    ? 'bg-[#0B1320] text-[#E5C787]'
                    : 'text-stone-700 hover:text-[#0B1320]'
                }`}
              >
                الطلبات النشطة ({activeInquiries.length})
              </button>
              <button
                type="button"
                onClick={() => setIncomingFilter('archived')}
                className={`flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  incomingFilter === 'archived'
                    ? 'bg-[#0B1320] text-[#E5C787]'
                    : 'text-stone-700 hover:text-[#0B1320]'
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                الأرشيف — المكتملة ({archivedInquiries.length})
              </button>
            </div>

            <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden">
              {displayedInquiries.length === 0 ? (
                <div className="p-10 sm:p-12 text-center text-sm text-slate-500">
                  {incomingFilter === 'archived'
                    ? 'لا توجد طلبات معاينة مؤرشفة بعد.'
                    : 'لا توجد طلبات معاينة نشطة حالياً. الطلبات المكتملة تُنقل تلقائياً إلى الأرشيف.'}
                </div>
              ) : (
                <div className="divide-y divide-[#E5E0D5]">
                  {displayedInquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-[#0B1320]">{inq.studentName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums" dir="ltr">
                            {inq.studentPhone}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>الانتقال: {inq.moveInDate}</span>
                        </div>
                        <div className="text-sm font-bold text-[#0D3B2E]">{inq.listingTitle}</div>
                        <p className="text-sm text-slate-600">{inq.message}</p>
                      </div>

                      <div className="flex items-center flex-wrap gap-2 shrink-0">
                        <a
                          href={`tel:${inq.studentPhone}`}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg whitespace-nowrap"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          اتصال
                        </a>
                        <a
                          href={`https://wa.me/${cleanPhoneForWhatsApp(inq.studentPhone)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-[#DDD7C9] hover:bg-slate-50 rounded-lg whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                          واتساب
                        </a>
                        {inq.status !== 'closed' ? (
                          <>
                            <select
                              aria-label="حالة الطلب"
                              value={inq.status}
                              onChange={(e) =>
                                void onUpdateInquiryStatus(inq.id, e.target.value as InquiryStatus)
                              }
                              className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DDD7C9] rounded-lg"
                            >
                              <option value="new">طلب جديد</option>
                              <option value="contacted">تم التواصل</option>
                              <option value="closed">مكتمل ومؤرشف</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => void onUpdateInquiryStatus(inq.id, 'closed')}
                              className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0D3B2E] bg-[#ECF3F0] hover:bg-[#0D3B2E] hover:text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              إتمام وأرشفة
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void onUpdateInquiryStatus(inq.id, 'contacted')}
                            className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-stone-700 bg-[#FAF9F6] hover:bg-[#EFECE4] border border-[#DDD7C9] rounded-lg whitespace-nowrap cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            استعادة
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Tab 3: Student Sent Inquiries */}
      {activeTab === 'sent' && (
        <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden">
          {studentInquiries.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              لم ترسل أي طلبات معاينة بعد. تصفح الوحدات في دماريس واضغط على "التفاصيل والتواصل" لحجز معاينة.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E0D5]">
              {studentInquiries.map((inq) => (
                <div key={inq.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#0B1320]">{inq.listingTitle}</div>
                    <p className="text-sm text-slate-600">{inq.message}</p>
                    <div className="text-xs text-slate-500">
                      موعد الانتقال المتوقع: {inq.moveInDate}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#0D3B2E] whitespace-nowrap">
                    {inq.status === 'new'
                      ? 'بانتظار رد السمسار'
                      : inq.status === 'contacted'
                        ? 'تم التواصل معك'
                        : 'مكتمل / مغلق'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Profile & Subscriptions */}
      {activeTab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-6 bg-white border border-[#E5E0D5] rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0B1320]">
              بيانات الحساب والتواصل
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                الاسم المعروض
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={80}
                required
                className="w-full px-3.5 py-2 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                نوع الحساب
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAccountType('broker')}
                  className={`py-2 px-3 rounded-lg border text-sm font-medium cursor-pointer ${
                    accountType === 'broker'
                      ? 'bg-[#ECF3F0] border-[#0D3B2E] text-[#082920] font-semibold'
                      : 'bg-white border-[#E5E0D5] text-slate-600'
                  }`}
                >
                  سمسار / مالك عقار
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType('student')}
                  className={`py-2 px-3 rounded-lg border text-sm font-medium cursor-pointer ${
                    accountType === 'student'
                      ? 'bg-[#ECF3F0] border-[#0D3B2E] text-[#082920] font-semibold'
                      : 'bg-white border-[#E5E0D5] text-slate-600'
                  }`}
                >
                  طالب / مستأجر
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  رقم الهاتف
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={20}
                  placeholder="010XXXXXXXX"
                  className="w-full px-3.5 py-2 text-sm border border-[#DDD7C9] rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  رقم الواتساب
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  maxLength={20}
                  placeholder="010XXXXXXXX"
                  className="w-full px-3.5 py-2 text-sm border border-[#DDD7C9] rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                اسم المكتب العقاري (للسماسرة)
              </label>
              <input
                type="text"
                value={officeName}
                onChange={(e) => setOfficeName(e.target.value)}
                maxLength={80}
                placeholder="مثال: مكتب النيل للتسويق العقاري بدماريس"
                className="w-full px-3.5 py-2 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>

            {profileSavedMsg && (
              <p className="text-xs font-semibold text-[#0D3B2E]">{profileSavedMsg}</p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg transition-colors cursor-pointer"
            >
              {savingProfile ? 'جارٍ الحفظ...' : 'حفظ البيانات'}
            </button>
          </form>

          {/* Subscription Requests History */}
          <div className="lg:col-span-6 bg-white border border-[#E5E0D5] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#0B1320]">
                سجل طلبات الاشتراكات والتمييز
              </h2>
              <button
                type="button"
                onClick={onOpenPricing}
                className="text-xs font-semibold text-[#0D3B2E] hover:underline cursor-pointer"
              >
                عرض الباقات
              </button>
            </div>

            {subscriptionRequests.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                لا توجد طلبات اشتراك أو تمييز سابقة في حسابك.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E0D5]">
                {subscriptionRequests.map((req) => (
                  <div key={req.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#0B1320]">
                        {SUB_REQUEST_LABELS[req.requestType]}
                      </div>
                      {req.targetListingTitle && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          الوحدة: {req.targetListingTitle}
                        </div>
                      )}
                      <div className="text-xs text-slate-500 mt-1 tabular-nums flex items-center flex-wrap gap-1.5">
                        <span>{formatEgp(req.amountEgp)} ج.م</span>
                        {req.transferReference && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>مرجع: {req.transferReference}</span>
                          </>
                        )}
                        {req.receiptImageUrl && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#0D3B2E] font-medium">مرفق صورة إيصال الدفع</span>
                          </>
                        )}
                      </div>
                      {req.adminNote && (
                        <div className="text-xs text-slate-600 mt-1">
                          ملاحظة الإدارة: {req.adminNote}
                        </div>
                      )}
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        req.status === 'approved'
                          ? 'text-emerald-700'
                          : req.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {req.status === 'approved'
                        ? 'تم التفعيل'
                        : req.status === 'rejected'
                          ? 'مرفوض'
                          : 'قيد المراجعة'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
