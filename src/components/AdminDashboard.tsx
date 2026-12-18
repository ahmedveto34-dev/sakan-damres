import { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  CheckCircle2,
  Clock,
  Database,
  Edit3,
  Eye,
  ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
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
  UNIT_TYPE_LABELS,
  cleanPhoneForWhatsApp,
  formatEgp,
  formatRequestDateTime,
  getRequestLabelFromSettings,
  type DamareesArea,
  type HousingListing,
  type ListingStatus,
  type PlatformSettings,
  type PropertyRequest,
  type PropertyRequestStatus,
  type SubscriptionRequest,
  type UnitType,
} from '../types/housing';
import {
  buildAdminWelcomeReplyText,
  type WhatsAppDeliveryResult,
  type WhatsAppStatusResult,
} from '../lib/whatsappService';
import { AdminSettingsPanel } from './AdminSettingsPanel';
import { SmartImage } from './SmartImage';

interface AdminDashboardProps {
  allListings: HousingListing[];
  allSubRequests: SubscriptionRequest[];
  allPropertyRequests: PropertyRequest[];
  platformSettings: PlatformSettings;
  whatsappStatus: WhatsAppStatusResult;
  loading: boolean;
  seeding: boolean;
  onSeedSampleListings: () => Promise<void>;
  onOpenNewListing: () => void;
  onEditListing: (listing: HousingListing) => void;
  onPreviewListing: (listing: HousingListing) => void;
  onChangeListingStatus: (listingId: string, status: ListingStatus) => Promise<void>;
  onToggleFeatured: (listingId: string, nextFeatured: boolean) => Promise<void>;
  onToggleVerified: (listingId: string, nextVerified: boolean) => Promise<void>;
  onDeleteListing: (listingId: string) => Promise<void>;
  onBulkUpdateListings: (
    listingIds: string[],
    updates: { isFeatured?: boolean; status?: ListingStatus; isBrokerVerified?: boolean },
  ) => Promise<void>;
  onBulkDeleteListings: (listingIds: string[]) => Promise<void>;
  onSavePlatformSettings: (next: Omit<PlatformSettings, 'updatedAt'>) => Promise<void>;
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
    options?: { skipWhatsApp?: boolean },
  ) => Promise<WhatsAppDeliveryResult | null>;
  onDeletePropertyRequest: (requestId: string) => Promise<void>;
}

type AdminTab = 'property_requests' | 'sub_requests' | 'listings' | 'settings';
type ListingFilterMode = 'all' | 'available' | 'paused' | 'rented' | 'featured';

export function AdminDashboard({
  allListings,
  allSubRequests,
  allPropertyRequests,
  platformSettings,
  whatsappStatus,
  loading,
  seeding,
  onSeedSampleListings,
  onOpenNewListing,
  onEditListing,
  onPreviewListing,
  onChangeListingStatus,
  onToggleFeatured,
  onToggleVerified,
  onDeleteListing,
  onBulkUpdateListings,
  onBulkDeleteListings,
  onSavePlatformSettings,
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
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);
  const [propReqFilter, setPropReqFilter] = useState<'active' | 'archived'>('active');
  const [propReqSearch, setPropReqSearch] = useState('');
  const [confirmDeleteReqId, setConfirmDeleteReqId] = useState<string | null>(null);
  const [subReqFilter, setSubReqFilter] = useState<'pending' | 'archived'>('pending');

  // Full Listings Control state
  const [listingSearch, setListingSearch] = useState('');
  const [listingFilter, setListingFilter] = useState<ListingFilterMode>('all');
  const [listingAreaFilter, setListingAreaFilter] = useState<DamareesArea | 'all'>('all');
  const [listingTypeFilter, setListingTypeFilter] = useState<UnitType | 'all'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const confirmedRevenue = allSubRequests
    .filter((r) => r.status === 'approved')
    .reduce((acc, r) => acc + r.amountEgp, 0);
  const pendingSubRequests = useMemo(
    () => allSubRequests.filter((r) => r.status === 'pending'),
    [allSubRequests],
  );
  const archivedSubRequests = useMemo(
    () => allSubRequests.filter((r) => r.status !== 'pending'),
    [allSubRequests],
  );
  const pendingSubCount = pendingSubRequests.length;
  const activePropertyRequests = useMemo(
    () => allPropertyRequests.filter((r) => r.status !== 'closed'),
    [allPropertyRequests],
  );
  const archivedPropertyRequests = useMemo(
    () => allPropertyRequests.filter((r) => r.status === 'closed'),
    [allPropertyRequests],
  );
  const visiblePropertyRequests = useMemo(() => {
    const source =
      propReqFilter === 'archived' ? archivedPropertyRequests : activePropertyRequests;
    const q = propReqSearch.trim().toLowerCase();
    if (!q) return source;
    return source.filter((req) => {
      const hay =
        `${req.clientName} ${req.clientPhone} ${req.clientWhatsapp} ${req.clientEmail} ${AREA_LABELS[req.preferredArea]} ${UNIT_TYPE_LABELS[req.unitType]} ${req.notes} ${req.adminReply}`.toLowerCase();
      return hay.includes(q);
    });
  }, [activePropertyRequests, archivedPropertyRequests, propReqFilter, propReqSearch]);
  const visibleSubRequests =
    subReqFilter === 'archived' ? archivedSubRequests : pendingSubRequests;
  const openPropReqCount = allPropertyRequests.filter(
    (r) => r.status === 'pending' || r.status === 'searching',
  ).length;
  const featuredCount = allListings.filter((l) => l.isFeatured).length;
  const pausedListingsCount = allListings.filter((l) => l.status === 'paused').length;

  const filteredListings = useMemo(() => {
    const q = listingSearch.trim().toLowerCase();
    return allListings
      .filter((item) => {
        if (listingFilter === 'available' && item.status !== 'available') return false;
        if (listingFilter === 'paused' && item.status !== 'paused') return false;
        if (listingFilter === 'rented' && item.status !== 'rented') return false;
        if (listingFilter === 'featured' && !item.isFeatured) return false;
        if (listingAreaFilter !== 'all' && item.area !== listingAreaFilter) return false;
        if (listingTypeFilter !== 'all' && item.unitType !== listingTypeFilter) return false;
        if (q) {
          const hay =
            `${item.title} ${item.brokerName} ${item.brokerOffice} ${item.contactPhone} ${item.addressHint} ${AREA_LABELS[item.area]}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
      });
  }, [allListings, listingSearch, listingFilter, listingAreaFilter, listingTypeFilter]);

  const allFilteredSelected =
    filteredListings.length > 0 && filteredListings.every((l) => selectedIds.has(l.id));

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filteredListings.forEach((l) => next.delete(l.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filteredListings.forEach((l) => next.add(l.id));
        return next;
      });
    }
  };

  const runBulkUpdate = async (updates: {
    isFeatured?: boolean;
    status?: ListingStatus;
    isBrokerVerified?: boolean;
  }) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      await onBulkUpdateListings(ids, updates);
      setSelectedIds(new Set());
      setConfirmBulkDelete(false);
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      await onBulkDeleteListings(ids);
      setSelectedIds(new Set());
      setConfirmBulkDelete(false);
    } finally {
      setBulkBusy(false);
    }
  };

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
      if (waResult && nextStatus !== 'closed') {
        setWaDeliveries((prev) => ({ ...prev, [req.id]: waResult }));
      }
      if (nextStatus === 'closed') {
        setStatusDrafts((prev) => {
          const copy = { ...prev };
          delete copy[req.id];
          return copy;
        });
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleQuickArchivePropertyRequest = async (req: PropertyRequest) => {
    const replyText = (replyDrafts[req.id] ?? req.adminReply).trim();
    const listingId = matchedListingDrafts[req.id] ?? req.matchedListingId;
    const matchedListing = allListings.find((l) => l.id === listingId);

    setProcessingId(req.id);
    try {
      await onReplyPropertyRequest(
        req,
        {
          status: 'closed',
          adminReply: replyText,
          matchedListingId: listingId,
          matchedListingTitle: matchedListing ? matchedListing.title : req.matchedListingTitle,
        },
        { skipWhatsApp: true },
      );
      setStatusDrafts((prev) => {
        const copy = { ...prev };
        delete copy[req.id];
        return copy;
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleRestorePropertyRequest = async (req: PropertyRequest) => {
    setProcessingId(req.id);
    try {
      await onReplyPropertyRequest(
        req,
        {
          status: 'searching',
          adminReply: req.adminReply,
          matchedListingId: req.matchedListingId,
          matchedListingTitle: req.matchedListingTitle,
        },
        { skipWhatsApp: true },
      );
      setStatusDrafts((prev) => {
        const copy = { ...prev };
        delete copy[req.id];
        return copy;
      });
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 sm:pb-6 border-b border-[#E5E0D5]">
        <div>
          <div className="text-xs font-semibold text-[#8A611C] mb-1">
            لوحة صاحب المنصة · إدارة الطلبات والإعلانات وإعدادات الباقات
          </div>
          <h1 className="font-display text-xl sm:text-3xl font-extrabold text-[#0B1320]">
            إدارة منصة سكن دماريس
          </h1>
        </div>

        <div className="flex items-center flex-wrap gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenNewListing}
            className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إضافة إعلان جديد
          </button>
          <button
            type="button"
            onClick={() => void onSeedSampleListings()}
            disabled={seeding}
            className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B1320] bg-white border border-[#DDD7C9] hover:bg-[#FAF5EA] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Database className="w-4 h-4 text-[#0D3B2E]" />
            {seeding ? 'جارٍ النشر...' : 'نشر 6 وحدات نموذجية'}
          </button>
        </div>
      </div>

      {/* Platform KPIs Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E0D5] border border-[#E5E0D5] rounded-xl overflow-hidden tabular-nums">
        <div className="p-4 sm:p-5 bg-white">
          <div className="text-[11px] sm:text-xs text-stone-500 mb-1">إجمالي الإيرادات المؤكدة</div>
          <div className="font-display text-xl sm:text-2xl font-extrabold text-[#0D3B2E]">
            {formatEgp(confirmedRevenue)}{' '}
            <span className="text-xs font-medium text-stone-500">ج.م</span>
          </div>
        </div>
        <div className="p-4 sm:p-5 bg-white">
          <div className="text-[11px] sm:text-xs text-stone-500 mb-1">طلبات عقار مفتوحة</div>
          <div className="font-display text-xl sm:text-2xl font-extrabold text-[#9A7028]">
            {openPropReqCount}
          </div>
        </div>
        <div className="p-4 sm:p-5 bg-white">
          <div className="text-[11px] sm:text-xs text-stone-500 mb-1">طلبات دفع قيد المراجعة</div>
          <div className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1320]">
            {pendingSubCount}
          </div>
        </div>
        <div className="p-4 sm:p-5 bg-white">
          <div className="text-[11px] sm:text-xs text-stone-500 mb-1">الوحدات / المميزة</div>
          <div className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1320]">
            {allListings.length}{' '}
            <span className="text-xs font-medium text-stone-500">
              ({featuredCount} مميز{pausedListingsCount > 0 ? ` · ${pausedListingsCount} موقوف` : ''})
            </span>
          </div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setTab('property_requests')}
          className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'property_requests'
              ? 'bg-[#0B1320] text-[#E5C787] font-semibold'
              : 'text-stone-700 hover:text-[#0B1320]'
          }`}
        >
          طلبات العقار ({activePropertyRequests.length})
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
          الاشتراكات والتمييز ({pendingSubCount})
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
          إدارة الإعلانات ({allListings.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'settings'
              ? 'bg-[#0B1320] text-[#E5C787] font-semibold'
              : 'text-stone-700 hover:text-[#0B1320]'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          إعدادات الباقات والمنصة
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 text-center text-sm text-stone-500">
          جارٍ تحميل بيانات الإدارة...
        </div>
      ) : tab === 'settings' ? (
        <AdminSettingsPanel
          settings={platformSettings}
          onSaveSettings={onSavePlatformSettings}
        />
      ) : tab === 'property_requests' ? (
        <div className="space-y-5">
          <div className="bg-[#FAF5EA] border border-[#DFC793] rounded-xl px-5 py-3.5 text-xs text-[#0B1320] leading-relaxed">
            {whatsappStatus.verified
              ? `الربط التلقائي عبر Meta WhatsApp Cloud API مفعّل ومتصل بنجاح${whatsappStatus.displayPhone ? ` (${whatsappStatus.displayPhone})` : ''}: تصل رسالة الترحيب وردود الإدارة تلقائياً إلى واتساب العميل.`
              : whatsappStatus.hint ||
                'ملاحظة: لتفعيل الإرسال الصامت التلقائي 100% عبر واتساب، أضف مفاتيح WHATSAPP_ACCESS_TOKEN و WHATSAPP_PHONE_NUMBER_ID في متغيرات البيئة (Vercel → Settings → Environment Variables أو Secrets). وحتى ذلك الحين تُجهَّز الرسالة الاحترافية تلقائياً للإرسال بضغطة واحدة عبر واتساب.'}
          </div>

          {/* Active / Archive Sub-Filter + Search Bar */}
          <div className="bg-white border border-[#E5E0D5] rounded-xl p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-lg w-full md:w-fit">
              <button
                type="button"
                onClick={() => setPropReqFilter('active')}
                className={`flex-1 md:flex-none min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  propReqFilter === 'active'
                    ? 'bg-[#0B1320] text-[#E5C787]'
                    : 'text-stone-700 hover:text-[#0B1320]'
                }`}
              >
                الطلبات النشطة ({activePropertyRequests.length})
              </button>
              <button
                type="button"
                onClick={() => setPropReqFilter('archived')}
                className={`flex-1 md:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  propReqFilter === 'archived'
                    ? 'bg-[#0B1320] text-[#E5C787]'
                    : 'text-stone-700 hover:text-[#0B1320]'
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                الأرشيف — المكتملة ({archivedPropertyRequests.length})
              </button>
            </div>

            <div className="relative flex-1 md:max-w-xs">
              <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={propReqSearch}
                onChange={(e) => setPropReqSearch(e.target.value)}
                placeholder="بحث باسم العميل أو الهاتف أو النطاق..."
                className="w-full min-h-[40px] pr-9 pl-3 py-1.5 text-xs bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
          </div>

          {visiblePropertyRequests.length === 0 ? (
            <div className="bg-white border border-[#E5E0D5] rounded-xl p-10 sm:p-12 text-center text-sm text-stone-500">
              {propReqFilter === 'archived'
                ? 'لا توجد طلبات مؤرشفة في الأرشيف بعد. عند اكتمال أي طلب يتم نقله تلقائياً إلى هنا.'
                : allPropertyRequests.length === 0
                  ? 'لا توجد طلبات عقار مخصصة من العملاء حتى الآن. عندما يقدم عميل طلباً من صفحة "اطلب سكنك" سيظهر هنا بكامل بياناته للرد الفوري.'
                  : 'جميع الطلبات الحالية مكتملة ومؤرشفة، أو لا توجد نتائج مطابقة للبحث.'}
            </div>
          ) : (
            visiblePropertyRequests.map((req) => {
              const isArchived = req.status === 'closed';
              const currentReply = replyDrafts[req.id] ?? req.adminReply;
              const currentStatus = statusDrafts[req.id] ?? req.status;
              const currentMatchedId = matchedListingDrafts[req.id] ?? req.matchedListingId;
              const matchedItem = allListings.find((l) => l.id === currentMatchedId);
              const waNum = cleanPhoneForWhatsApp(req.clientWhatsapp || req.clientPhone);
              const waMsg = encodeURIComponent(
                buildAdminWelcomeReplyText({
                  clientName: req.clientName,
                  unitTypeLabel: UNIT_TYPE_LABELS[req.unitType],
                  areaLabel: AREA_LABELS[req.preferredArea],
                  statusLabel: PROPERTY_REQUEST_STATUS_LABELS[currentStatus],
                  adminReply: currentReply,
                  matchedListingTitle: matchedItem ? matchedItem.title : req.matchedListingTitle,
                }),
              );

              return (
                <div
                  key={req.id}
                  className={`bg-white border rounded-2xl overflow-hidden ${
                    isArchived ? 'border-[#E5E0D5] opacity-95' : 'border-[#E5E0D5]'
                  }`}
                >
                  {/* Request Top Header */}
                  <div className="px-4 sm:px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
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
                      <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500 tabular-nums">
                        {formatRequestDateTime(req.createdAt) && (
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#B3873B] shrink-0" />
                            <span>تاريخ الطلب:</span>
                            <span className="font-semibold text-[#0B1320]">
                              {formatRequestDateTime(req.createdAt)}
                            </span>
                          </span>
                        )}
                        {isArchived && formatRequestDateTime(req.updatedAt) && (
                          <span className="inline-flex items-center gap-1.5 text-[#0D3B2E]">
                            <Archive className="w-3.5 h-3.5 shrink-0" />
                            <span>تاريخ الأرشفة:</span>
                            <span className="font-semibold">
                              {formatRequestDateTime(req.updatedAt)}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center flex-wrap gap-2 shrink-0">
                      <span
                        className={`text-xs font-bold ${
                          req.status === 'fulfilled'
                            ? 'text-[#0D3B2E]'
                            : req.status === 'searching'
                              ? 'text-[#9A7028]'
                              : req.status === 'closed'
                                ? 'text-stone-600'
                                : 'text-[#0B1320]'
                        }`}
                      >
                        {PROPERTY_REQUEST_STATUS_LABELS[req.status]}
                      </span>

                      {!isArchived ? (
                        <button
                          type="button"
                          disabled={processingId === req.id}
                          onClick={() => void handleQuickArchivePropertyRequest(req)}
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0D3B2E] bg-[#ECF3F0] hover:bg-[#0D3B2E] hover:text-white border border-[#0D3B2E]/20 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          إتمام وأرشفة
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={processingId === req.id}
                          onClick={() => void handleRestorePropertyRequest(req)}
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1320] bg-white hover:bg-[#FAF5EA] border border-[#DDD7C9] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-[#8A611C]" />
                          استعادة للنشطة
                        </button>
                      )}

                      {confirmDeleteReqId === req.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteReqId(null);
                              void onDeletePropertyRequest(req.id);
                            }}
                            className="px-2.5 py-1.5 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteReqId(null)}
                            className="px-2 py-1.5 text-xs font-medium text-stone-600 hover:text-[#0B1320] cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteReqId(req.id)}
                          aria-label="حذف الطلب"
                          className="p-2 text-stone-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Full Client Data + Desired Specs + Admin Reply Form / Archived Summary */}
                  <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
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

                    {/* Column 2: Admin Fulfillment (Active) OR Clean Archive Summary (Archived) */}
                    {isArchived ? (
                      <div className="lg:col-span-6 lg:border-r lg:border-[#E5E0D5] lg:pr-6 space-y-3">
                        <div className="text-xs font-bold text-[#0D3B2E] flex items-center gap-1.5">
                          <Archive className="w-3.5 h-3.5" />
                          ملخص الطلب المكتمل والمؤرشف
                        </div>

                        {req.matchedListingTitle && (
                          <div className="text-xs text-stone-700">
                            <span className="font-semibold text-[#0B1320]">الوحدة المقترحة: </span>
                            {req.matchedListingTitle}
                          </div>
                        )}

                        {req.adminReply ? (
                          <div className="text-xs text-stone-700 bg-[#FAF9F6] border border-[#E5E0D5] rounded-lg p-3 leading-relaxed whitespace-pre-line">
                            <div className="text-[11px] font-semibold text-stone-500 mb-1">
                              رد الإدارة المسجل:
                            </div>
                            {req.adminReply}
                          </div>
                        ) : (
                          <p className="text-xs text-stone-500">
                            تم إغلاق الطلب وأرشفته بدون ملاحظات إضافية.
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <a
                            href={`https://wa.me/${waNum}?text=${waMsg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1320] bg-[#FAF5EA] hover:bg-[#F3E7CC] border border-[#DFC793] rounded-lg transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-[#0D3B2E]" />
                            تواصل عبر واتساب
                          </a>
                          <a
                            href={`tel:${req.clientPhone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 bg-white border border-[#DDD7C9] hover:bg-stone-50 rounded-lg transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            اتصال
                          </a>
                        </div>
                      </div>
                    ) : (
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
                              <option value="closed">مكتمل ومؤرشف (نقل للأرشيف تلقائياً)</option>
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
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {processingId === req.id
                              ? 'جارٍ الحفظ...'
                              : currentStatus === 'closed'
                                ? 'حفظ وأرشفة الطلب وإرسال واتساب'
                                : whatsappStatus.verified
                                  ? 'حفظ وإرسال رسالة ترحيب عبر واتساب'
                                  : 'حفظ وتجهيز رسالة ترحيب واتساب'}
                          </button>

                          <a
                            href={waDeliveries[req.id]?.whatsappUrl || `https://wa.me/${waNum}?text=${waMsg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1320] bg-[#FAF5EA] hover:bg-[#F3E7CC] border border-[#DFC793] rounded-lg transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-[#0D3B2E]" />
                            إرسال الترحيب عبر واتساب
                          </a>

                          <a
                            href={`tel:${req.clientPhone}`}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 bg-white border border-[#DDD7C9] hover:bg-stone-50 rounded-lg transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            اتصال
                          </a>
                        </div>

                        {waDeliveries[req.id] && (
                          <div className="p-3.5 rounded-xl bg-[#ECF3F0] border border-[#0D3B2E]/20 text-xs text-[#082920] space-y-2.5">
                            <div className="font-bold">
                              {waDeliveries[req.id].delivered
                                ? 'تم إرسال رسالة الترحيب والرد تلقائياً إلى واتساب العميل بنجاح.'
                                : 'تم الحفظ وتجهيز رسالة الترحيب الاحترافية للعميل:'}
                            </div>
                            {waDeliveries[req.id].messageText && (
                              <div className="bg-white border border-[#E5E0D5] rounded-lg p-3 text-[11px] text-stone-700 leading-relaxed whitespace-pre-line">
                                {waDeliveries[req.id].messageText}
                              </div>
                            )}
                            {!waDeliveries[req.id].delivered && (
                              <div className="space-y-1.5">
                                <a
                                  href={waDeliveries[req.id].whatsappUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg transition-colors"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  إرسال رسالة الترحيب للعميل عبر واتساب الآن
                                </a>
                                {waDeliveries[req.id].hint && (
                                  <p className="text-[11px] text-[#8A611C] leading-relaxed">
                                    ملاحظة الربط التلقائي: {waDeliveries[req.id].hint}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : tab === 'sub_requests' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-xl w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setSubReqFilter('pending')}
              className={`flex-1 sm:flex-none min-h-[38px] px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subReqFilter === 'pending'
                  ? 'bg-[#0B1320] text-[#E5C787]'
                  : 'text-stone-700 hover:text-[#0B1320]'
              }`}
            >
              قيد المراجعة ({pendingSubRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setSubReqFilter('archived')}
              className={`flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                subReqFilter === 'archived'
                  ? 'bg-[#0B1320] text-[#E5C787]'
                  : 'text-stone-700 hover:text-[#0B1320]'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              الأرشيف — المكتملة ({archivedSubRequests.length})
            </button>
          </div>

          <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden">
            {visibleSubRequests.length === 0 ? (
              <div className="p-10 sm:p-12 text-center text-sm text-stone-500">
                {subReqFilter === 'archived'
                  ? 'لا توجد طلبات اشتراك أو تمييز مؤرشفة بعد.'
                  : 'لا توجد طلبات دفع قيد المراجعة حالياً. كل الطلبات المكتملة محفوظة في الأرشيف.'}
              </div>
            ) : (
              <div className="divide-y divide-[#E5E0D5]">
                {visibleSubRequests.map((req) => {
                  const hasSafeReceipt =
                    typeof req.receiptImageUrl === 'string' &&
                    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(req.receiptImageUrl);
                  return (
                    <div
                      key={req.id}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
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
                          {req.transferReference && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[#0B1320]">
                                الرقم / المرجع: {req.transferReference}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="text-sm font-bold text-[#0D3B2E]">
                          {getRequestLabelFromSettings(req.requestType, platformSettings)} —{' '}
                          <span className="tabular-nums">{formatEgp(req.amountEgp)} ج.م</span>
                        </div>

                        <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-500 tabular-nums">
                          {formatRequestDateTime(req.createdAt) && (
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="w-3 h-3 text-[#B3873B]" />
                              <span>تاريخ الطلب: {formatRequestDateTime(req.createdAt)}</span>
                            </span>
                          )}
                          {req.status !== 'pending' && formatRequestDateTime(req.updatedAt) && (
                            <span className="inline-flex items-center gap-1.5 text-[#0D3B2E]">
                              <Archive className="w-3 h-3" />
                              <span>تاريخ الأرشفة: {formatRequestDateTime(req.updatedAt)}</span>
                            </span>
                          )}
                        </div>

                        {req.targetListingTitle && (
                          <div className="text-xs text-stone-600">
                            الإعلان المستهدف: {req.targetListingTitle}
                          </div>
                        )}

                        {req.adminNote && req.status !== 'pending' && (
                          <div className="text-xs text-stone-600">
                            ملاحظة الإدارة: {req.adminNote}
                          </div>
                        )}

                        {hasSafeReceipt && req.receiptImageUrl && (
                          <div className="pt-1 flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setPreviewReceiptUrl(req.receiptImageUrl || null)}
                              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#0B1320] bg-[#FAF5EA] hover:bg-[#F3E7CC] border border-[#DFC793] rounded-lg transition-colors cursor-pointer"
                            >
                              <ImageIcon className="w-3.5 h-3.5 text-[#8A611C]" />
                              عرض صورة إيصال الدفع
                            </button>
                            <img
                              src={req.receiptImageUrl}
                              alt="صورة إيصال التحويل"
                              onClick={() => setPreviewReceiptUrl(req.receiptImageUrl || null)}
                              className="w-10 h-10 rounded-md object-cover border border-[#DDD7C9] cursor-pointer hover:opacity-85"
                            />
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
                            className="min-h-[38px] px-3 py-1.5 text-xs border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                          />
                          <button
                            type="button"
                            disabled={processingId === req.id}
                            onClick={() => void handleDecision(req, 'approved')}
                            className="min-h-[38px] inline-flex items-center justify-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg whitespace-nowrap cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            اعتماد وأرشفة
                          </button>
                          <button
                            type="button"
                            disabled={processingId === req.id}
                            onClick={() => void handleDecision(req, 'rejected')}
                            className="min-h-[38px] inline-flex items-center justify-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg whitespace-nowrap cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            رفض وأرشفة
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`text-xs font-bold whitespace-nowrap ${
                            req.status === 'approved' ? 'text-[#0D3B2E]' : 'text-red-700'
                          }`}
                        >
                          {req.status === 'approved' ? 'معتمد ومؤرشف' : 'مرفوض ومؤرشف'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Full Listings Control Suite */
        <div className="space-y-4">
          {/* Toolbar: Search, Filters & Quick Create */}
          <div className="bg-white border border-[#E5E0D5] rounded-xl p-4 space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={listingSearch}
                  onChange={(e) => setListingSearch(e.target.value)}
                  placeholder="ابحث بالعنوان، اسم السمسار، المكتب، رقم الهاتف، أو النطاق..."
                  className="w-full pr-10 pl-3.5 py-2 text-sm bg-[#FAF9F6] border border-[#DDD7C9] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>

              <div className="flex items-center flex-wrap gap-2">
                <select
                  aria-label="تصفية حسب النطاق"
                  value={listingAreaFilter}
                  onChange={(e) => setListingAreaFilter(e.target.value as DamareesArea | 'all')}
                  className="px-3 py-2 text-xs font-medium bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                >
                  <option value="all">كل نطاقات دماريس</option>
                  {(Object.keys(AREA_LABELS) as DamareesArea[]).map((key) => (
                    <option key={key} value={key}>
                      {AREA_LABELS[key]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="تصفية حسب النوع"
                  value={listingTypeFilter}
                  onChange={(e) => setListingTypeFilter(e.target.value as UnitType | 'all')}
                  className="px-3 py-2 text-xs font-medium bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                >
                  <option value="all">كل أنواع الوحدات</option>
                  {(Object.keys(UNIT_TYPE_LABELS) as UnitType[]).map((key) => (
                    <option key={key} value={key}>
                      {UNIT_TYPE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-lg w-fit overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'all', label: `الكل (${allListings.length})` },
                    {
                      id: 'available',
                      label: `متاح (${allListings.filter((l) => l.status === 'available').length})`,
                    },
                    {
                      id: 'paused',
                      label: `موقوف / مراجعة (${pausedListingsCount})`,
                    },
                    {
                      id: 'rented',
                      label: `تم التأجير (${allListings.filter((l) => l.status === 'rented').length})`,
                    },
                    { id: 'featured', label: `المميزة (${featuredCount})` },
                  ] as Array<{ id: ListingFilterMode; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setListingFilter(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      listingFilter === item.id
                        ? 'bg-white text-[#0B1320] font-semibold shadow-xs'
                        : 'text-stone-600 hover:text-[#0B1320]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="text-xs text-stone-500 tabular-nums">
                عرض {filteredListings.length} من أصل {allListings.length} إعلان
              </div>
            </div>
          </div>

          {/* Bulk Actions Bar when rows selected */}
          {selectedIds.size > 0 && (
            <div className="bg-[#0B1320] text-white rounded-xl px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm font-semibold text-[#E5C787] tabular-nums">
                تم تحديد {selectedIds.size} إعلان للتحكم الجماعي
              </div>

              <div className="flex items-center flex-wrap gap-2">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkUpdate({ isFeatured: true })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#D9B56D] hover:bg-[#E5C787] text-[#0B1320] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Star className="w-3.5 h-3.5" />
                  تمييز المحدد
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkUpdate({ isFeatured: false })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/15 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  إلغاء التمييز
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkUpdate({ status: 'available' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0D3B2E] hover:bg-[#134F3E] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  تفعيل وإتاحة
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkUpdate({ status: 'paused' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/15 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  إيقاف مؤقت
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkUpdate({ isBrokerVerified: true })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/15 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  توثيق
                </button>

                {confirmBulkDelete ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void runBulkDelete()}
                      className="px-3 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      تأكيد الحذف النهائي
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(false)}
                      className="px-2.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      تراجع
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => setConfirmBulkDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-red-600/20 hover:bg-red-600/35 text-red-200 border border-red-400/30 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف المحدد
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds(new Set());
                    setConfirmBulkDelete(false);
                  }}
                  className="px-2 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  إلغاء التحديد
                </button>
              </div>
            </div>
          )}

          {/* High-Density Listings Table */}
          <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-x-auto">
            {allListings.length === 0 ? (
              <div className="p-12 text-center space-y-4">
                <p className="text-sm text-stone-500">
                  قاعدة البيانات لا تحتوي على إعلانات منشورة بعد. يمكنك إضافة إعلان جديد أو نشر 6 وحدات نموذجية لدماريس.
                </p>
                <button
                  type="button"
                  onClick={onOpenNewListing}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  إضافة أول إعلان
                </button>
              </div>
            ) : filteredListings.length === 0 ? (
              <div className="p-12 text-center text-sm text-stone-500">
                لا توجد إعلانات مطابقة لخيارات البحث أو التصفية الحالية.
              </div>
            ) : (
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E0D5] bg-[#FAF9F6] text-xs font-semibold text-stone-600">
                    <th className="py-3.5 px-4 w-10">
                      <input
                        type="checkbox"
                        aria-label="تحديد كل الإعلانات الظاهرة"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAllFiltered}
                        className="w-4 h-4 accent-[#0D3B2E] rounded cursor-pointer"
                      />
                    </th>
                    <th className="py-3.5 px-4">الوحدة السكنية</th>
                    <th className="py-3.5 px-4">المعلن / التواصل</th>
                    <th className="py-3.5 px-4">الإيجار</th>
                    <th className="py-3.5 px-4">الحالة</th>
                    <th className="py-3.5 px-4">التحكم الكامل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D5] text-sm">
                  {filteredListings.map((item) => {
                    const checked = selectedIds.has(item.id);
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          checked ? 'bg-[#FAF5EA]/55' : 'hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <td className="py-3.5 px-4 align-middle">
                          <input
                            type="checkbox"
                            aria-label={`تحديد ${item.title}`}
                            checked={checked}
                            onChange={() => toggleSelectOne(item.id)}
                            className="w-4 h-4 accent-[#0D3B2E] rounded cursor-pointer"
                          />
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-[240px]">
                            <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#EFECE4] shrink-0">
                              <SmartImage
                                src={item.imageUrl}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-[#0B1320] truncate max-w-[260px]">
                                {item.title}
                              </div>
                              <div className="text-xs text-stone-500 mt-0.5 flex items-center flex-wrap gap-1.5">
                                <span>{UNIT_TYPE_LABELS[item.unitType]}</span>
                                <span aria-hidden="true">·</span>
                                <span>{GENDER_LABELS[item.tenantGender]}</span>
                                <span aria-hidden="true">·</span>
                                <span>{AREA_LABELS[item.area]}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-xs font-semibold text-[#0B1320]">
                            {item.brokerName}
                            {item.brokerOffice ? ` · ${item.brokerOffice}` : ''}
                          </div>
                          <div className="text-xs font-mono text-stone-500 tabular-nums mt-0.5" dir="ltr">
                            {item.contactPhone}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-bold text-[#0B1320] tabular-nums">
                            {formatEgp(item.priceEgp)} ج.م
                          </div>
                          {formatRequestDateTime(item.createdAt) && (
                            <div className="text-[11px] text-stone-400 tabular-nums mt-0.5">
                              {formatRequestDateTime(item.createdAt)}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <select
                            aria-label={`حالة الإعلان ${item.title}`}
                            value={item.status}
                            onChange={(e) =>
                              void onChangeListingStatus(item.id, e.target.value as ListingStatus)
                            }
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#0D3B2E] cursor-pointer ${
                              item.status === 'available'
                                ? 'bg-[#ECF3F0] border-[#0D3B2E]/25 text-[#0D3B2E]'
                                : item.status === 'paused'
                                  ? 'bg-[#FAF5EA] border-[#DFC793] text-[#8A611C]'
                                  : 'bg-stone-100 border-stone-200 text-stone-600'
                            }`}
                          >
                            <option value="available">{STATUS_LABELS.available}</option>
                            <option value="paused">{STATUS_LABELS.paused}</option>
                            <option value="rented">{STATUS_LABELS.rented}</option>
                          </select>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void onToggleFeatured(item.id, !item.isFeatured)}
                              title={item.isFeatured ? 'إلغاء التمييز' : 'تمييز الإعلان في الصدارة'}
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
                              onClick={() =>
                                void onToggleVerified(item.id, !item.isBrokerVerified)
                              }
                              title={
                                item.isBrokerVerified
                                  ? 'إلغاء شارة التوثيق'
                                  : 'منح شارة التوثيق لهذا الإعلان'
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                                item.isBrokerVerified
                                  ? 'bg-[#ECF3F0] text-[#0D3B2E] border-[#0D3B2E]/25'
                                  : 'bg-white text-stone-500 border-[#DDD7C9] hover:bg-[#FAF9F6]'
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {item.isBrokerVerified ? 'موثّق' : 'توثيق'}
                            </button>

                            <button
                              type="button"
                              onClick={() => onPreviewListing(item)}
                              aria-label="معاينة الإعلان"
                              title="معاينة الإعلان"
                              className="p-1.5 text-stone-500 hover:text-[#0B1320] hover:bg-[#EFECE4] rounded-lg cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onEditListing(item)}
                              aria-label="تعديل الإعلان بالكامل"
                              title="تعديل الإعلان بالكامل"
                              className="p-1.5 text-stone-500 hover:text-[#0D3B2E] hover:bg-[#ECF3F0] rounded-lg cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            {confirmDeleteId === item.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    void onDeleteListing(item.id);
                                  }}
                                  className="px-2 py-1 text-[11px] font-bold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                                >
                                  تأكيد
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-1 text-[11px] text-stone-500 hover:text-[#0B1320] cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label="حذف الإعلان"
                                title="حذف الإعلان"
                                className="p-1.5 text-stone-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {previewReceiptUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewReceiptUrl(null)}
        >
          <div
            className="max-w-2xl w-full bg-white rounded-2xl border border-[#E5E0D5] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E5E0D5] flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[#0B1320]">
                معاينة صورة إيصال الدفع
              </span>
              <button
                type="button"
                onClick={() => setPreviewReceiptUrl(null)}
                aria-label="إغلاق"
                className="p-1.5 text-stone-500 hover:text-[#0B1320] hover:bg-[#EFECE4] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#FAF9F6] flex items-center justify-center max-h-[80vh] overflow-auto">
              <img
                src={previewReceiptUrl}
                alt="إيصال التحويل"
                className="max-w-full max-h-[72vh] rounded-lg object-contain border border-[#E5E0D5]"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
