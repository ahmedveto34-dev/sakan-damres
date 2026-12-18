import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { Timestamp } from 'firebase/firestore';
import { MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { BrandLogo } from './components/BrandLogo';
import { ExploreView } from './components/ExploreView';
import { ListingDetailModal } from './components/ListingDetailModal';
import { ListingFormModal } from './components/ListingFormModal';
import { Navbar, type ActiveView } from './components/Navbar';
import { PasscodeGate } from './components/PasscodeGate';
import { PropertyRequestView } from './components/PropertyRequestView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { auth, googleProvider } from './lib/firebase';
import {
  bulkDeleteListingsAdmin,
  bulkUpdateListingsAdmin,
  checkIsAdmin,
  createInquiry,
  createListing,
  createPropertyRequest,
  deleteInquiryAdmin,
  deleteListing,
  deletePropertyRequestAdmin,
  ensureUserProfile,
  fetchAllInquiriesAdmin,
  fetchAllListingsAdmin,
  fetchAllPropertyRequestsAdmin,
  fetchAvailableListings,
  fetchPlatformSettings,
  fetchUserFavorites,
  fetchUserPropertyRequests,
  replyToPropertyRequestAdmin,
  savePlatformSettingsAdmin,
  seedInitialDamareesListings,
  subscribeAvailableListings,
  toggleListingFeaturedAdmin,
  toggleListingVerifiedAdmin,
  toggleUserFavorite,
  updateInquiryStatus,
  updateListing,
  type ListingFormPayload,
  type PropertyRequestPayload,
} from './lib/housingService';
import {
  fetchWhatsAppConfigStatus,
  sendWhatsAppAdminReply,
  sendWhatsAppWelcomeMessage,
  type WhatsAppDeliveryResult,
  type WhatsAppStatusResult,
} from './lib/whatsappService';
import {
  AREA_LABELS,
  DEAL_TYPE_LABELS,
  DEFAULT_PLATFORM_SETTINGS,
  PAYMENT_RECEIVER_PHONE,
  PROPERTY_REQUEST_STATUS_LABELS,
  PROTECTED_PAGES_PIN,
  UNIT_TYPE_LABELS,
  cleanPhoneForWhatsApp,
  type BookingInquiry,
  type HousingListing,
  type InquiryStatus,
  type ListingStatus,
  type PlatformSettings,
  type PropertyRequest,
  type PropertyRequestStatus,
  type UserProfile,
} from './types/housing';

const LOCAL_FAVS_KEY = 'sakan_damarees_favs_v1';
const LOCAL_GUEST_REQUESTS_KEY = 'sakan_damarees_guest_requests_v1';
const POST_AUTH_VIEW_KEY = 'sakan_damarees_post_auth_view';

function isStandaloneWindow(): boolean {
  try {
    return typeof window !== 'undefined' && window.self === window.top;
  } catch {
    return false;
  }
}

function formatAuthErrorArabic(code?: string): string {
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  if (code === 'auth/unauthorized-domain') {
    return `النطاق الحالي (${host}) غير مضاف بعد في قائمة النطاقات المصرح بها داخل Firebase Authentication. أضف "${host}" في Firebase Console ← Authentication ← Settings ← Authorized domains.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'المتصفح منع النافذة المنبثقة. اضغط "الدخول بدون نافذة منبثقة" أو اسمح بالنوافذ المنبثقة لهذا الموقع.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return 'هذا المتصفح لا يدعم نافذة تسجيل الدخول المنبثقة. استخدم زر الدخول بالتوجيه المباشر.';
  }
  return `تعذر إتمام تسجيل الدخول${code ? ` (${code})` : ''}. حاول مجدداً أو استخدم الدخول بالتوجيه المباشر.`;
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('explore');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Public catalog & platform settings state
  const [liveListings, setLiveListings] = useState<HousingListing[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(
    DEFAULT_PLATFORM_SETTINGS,
  );

  // Client custom property requests state
  const [myPropertyRequests, setMyPropertyRequests] = useState<PropertyRequest[]>([]);
  const [guestPropertyRequests, setGuestPropertyRequests] = useState<PropertyRequest[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_GUEST_REQUESTS_KEY);
      return raw ? (JSON.parse(raw) as PropertyRequest[]) : [];
    } catch {
      return [];
    }
  });
  const [myRequestsLoading, setMyRequestsLoading] = useState(false);

  // Admin state
  const [adminListings, setAdminListings] = useState<HousingListing[]>([]);
  const [adminPropertyRequests, setAdminPropertyRequests] = useState<PropertyRequest[]>([]);
  const [adminInquiries, setAdminInquiries] = useState<BookingInquiry[]>([]);
  const [whatsappStatus, setWhatsappStatus] = useState<WhatsAppStatusResult>({
    configured: false,
    verified: false,
  });
  const [adminLoading, setAdminLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Passcode protection state for Admin view
  const [adminUnlocked, setAdminUnlocked] = useState(false);

  // Saved favorites
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_FAVS_KEY);
      return raw ? new Set<string>(JSON.parse(raw) as string[]) : new Set<string>();
    } catch {
      return new Set<string>();
    }
  });

  // Modals & toast
  const [selectedListing, setSelectedListing] = useState<HousingListing | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<HousingListing | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const standalone = useMemo(() => isStandaloneWindow(), []);

  const adminContactPhone = useMemo(
    () => (platformSettings.paymentReceiverPhone || PAYMENT_RECEIVER_PHONE).trim(),
    [platformSettings.paymentReceiverPhone],
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 6000);
  }, []);

  // Load public catalog & platform settings
  const refreshCatalog = useCallback(async () => {
    try {
      const [items, settings] = await Promise.all([
        fetchAvailableListings(60),
        fetchPlatformSettings(),
      ]);
      setLiveListings(items);
      setPlatformSettings(settings);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  // Real-time subscription to available public listings so any delete/pause/update reflects immediately on Explore
  useEffect(() => {
    let active = true;
    void fetchPlatformSettings().then((settings) => {
      if (active) setPlatformSettings(settings);
    });
    const unsubscribe = subscribeAvailableListings(
      (items) => {
        if (!active) return;
        setLiveListings(items);
        setCatalogLoading(false);
      },
      () => {
        if (active) void refreshCatalog();
      },
      60,
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [refreshCatalog]);

  // Complete redirect sign-in if returning from Google OAuth redirect
  useEffect(() => {
    void getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          setAuthError(null);
          showToast('تم تسجيل الدخول بنجاح.');
          try {
            const targetView = sessionStorage.getItem(POST_AUTH_VIEW_KEY);
            sessionStorage.removeItem(POST_AUTH_VIEW_KEY);
            if (targetView === 'admin') {
              setAdminUnlocked(true);
              setActiveView('admin');
            }
          } catch {
            // Ignore sessionStorage restrictions
          }
        }
      })
      .catch((err: unknown) => {
        const code = (err as { code?: string })?.code;
        const msg = formatAuthErrorArabic(code);
        setAuthError(msg);
        showToast(msg);
      });
  }, [showToast]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const currentSettings = await fetchPlatformSettings();
          setPlatformSettings(currentSettings);
          const [profile, adminFlag, favs] = await Promise.all([
            ensureUserProfile(currentUser, currentSettings.freeMaxListings),
            checkIsAdmin(currentUser),
            fetchUserFavorites(currentUser.uid),
          ]);
          setUserProfile(profile);
          setIsAdmin(adminFlag);
          setFavoriteIds(new Set(favs));
        } catch {
          setUserProfile(null);
          setIsAdmin(false);
        }
      } else {
        setUserProfile(null);
        setIsAdmin(false);
        setMyPropertyRequests([]);
        setAdminListings([]);
        setAdminPropertyRequests([]);
        setAdminInquiries([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load client's custom property requests
  const refreshMyPropertyRequests = useCallback(async () => {
    if (!user) return;
    setMyRequestsLoading(true);
    try {
      const list = await fetchUserPropertyRequests(user.uid);
      list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      setMyPropertyRequests(list);
    } finally {
      setMyRequestsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user && activeView === 'request') {
      void refreshMyPropertyRequests();
    }
  }, [authReady, user, activeView, refreshMyPropertyRequests]);

  // Load admin data
  const refreshAdminData = useCallback(async () => {
    if (!user || !isAdmin) return;
    setAdminLoading(true);
    try {
      const [allL, allPropReqs, allInqs, waConfigured] = await Promise.all([
        fetchAllListingsAdmin(),
        fetchAllPropertyRequestsAdmin(),
        fetchAllInquiriesAdmin(),
        fetchWhatsAppConfigStatus(),
      ]);
      allPropReqs.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      allInqs.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      setAdminListings(allL);
      setAdminPropertyRequests(allPropReqs);
      setAdminInquiries(allInqs);
      setWhatsappStatus(waConfigured);
    } finally {
      setAdminLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (authReady && user && isAdmin && activeView === 'admin') {
      void refreshAdminData();
    }
  }, [authReady, user, isAdmin, activeView, refreshAdminData]);

  const displayedListings = liveListings;

  // Handlers
  const handleSignIn = async (preferRedirect = false) => {
    setAuthError(null);
    if (activeView === 'admin' && adminUnlocked) {
      try {
        sessionStorage.setItem(POST_AUTH_VIEW_KEY, 'admin');
      } catch {
        // Ignore sessionStorage restrictions
      }
    }

    if (preferRedirect && standalone) {
      try {
        await signInWithRedirect(auth, googleProvider);
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        const msg = formatAuthErrorArabic(code);
        setAuthError(msg);
        showToast(msg);
      }
      return;
    }

    try {
      await signInWithPopup(auth, googleProvider);
      setAuthError(null);
      showToast('تم تسجيل الدخول بنجاح.');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') &&
        standalone
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr: unknown) {
          const rCode = (redirectErr as { code?: string })?.code;
          const rMsg = formatAuthErrorArabic(rCode);
          setAuthError(rMsg);
          showToast(rMsg);
          return;
        }
      }
      const msg = formatAuthErrorArabic(code);
      setAuthError(msg);
      showToast(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAdminUnlocked(false);
    setActiveView('explore');
    showToast('تم تسجيل الخروج.');
  };

  const handleToggleSave = async (listing: HousingListing) => {
    const currentlySaved = favoriteIds.has(listing.id);
    const next = new Set(favoriteIds);
    if (currentlySaved) {
      next.delete(listing.id);
    } else {
      next.add(listing.id);
    }
    setFavoriteIds(next);

    if (user && !listing.isPreviewSample) {
      await toggleUserFavorite(user.uid, listing.id, currentlySaved);
    } else {
      try {
        localStorage.setItem(LOCAL_FAVS_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const handleSaveListing = async (payload: ListingFormPayload, editingId?: string) => {
    if (!user || !isAdmin) return;
    if (editingId) {
      await updateListing(editingId, payload);
      showToast('تم تحديث بيانات الوحدة بنجاح.');
    } else {
      await createListing(user.uid, payload, true, {
        defaultStatus: payload.status || platformSettings.defaultListingStatus,
        isAdminOverride: true,
      });
      showToast('تم نشر الوحدة بنجاح في سكن دماريس.');
    }
    await Promise.all([refreshCatalog(), refreshAdminData()]);
  };

  const handleChangeListingStatus = async (listingId: string, status: ListingStatus) => {
    try {
      await updateListing(listingId, { status });
      setAdminListings((prev) =>
        prev.map((item) => (item.id === listingId ? { ...item, status } : item)),
      );
      if (status !== 'available') {
        setLiveListings((prev) => prev.filter((item) => item.id !== listingId));
      }
      showToast('تم تحديث حالة الوحدة.');
      await Promise.all([refreshCatalog(), refreshAdminData()]);
    } catch {
      showToast('تعذر تحديث حالة الوحدة حالياً. يرجى المحاولة مجدداً.');
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    try {
      await deleteListing(listingId);
      setLiveListings((prev) => prev.filter((item) => item.id !== listingId));
      setAdminListings((prev) => prev.filter((item) => item.id !== listingId));
      setSelectedListing((curr) => (curr?.id === listingId ? null : curr));
      setFavoriteIds((prev) => {
        if (!prev.has(listingId)) return prev;
        const next = new Set(prev);
        next.delete(listingId);
        return next;
      });
      showToast('تم حذف الوحدة نهائياً من الإدارة وصفحة التصفح.');
      await Promise.all([refreshCatalog(), refreshAdminData()]);
    } catch {
      showToast('تعذر حذف الوحدة حالياً. تأكد من تسجيل الدخول بحساب الإدارة وحاول مجدداً.');
    }
  };

  const handleSubmitInquiry = async (payload: {
    listingId: string;
    listingTitle: string;
    brokerId: string;
    studentName: string;
    studentPhone: string;
    moveInDate: string;
    message: string;
  }) => {
    if (!user) return;
    await createInquiry(user.uid, payload);
    showToast('تم إرسال طلب المعاينة إلى إدارة سكن دماريس بنجاح.');
    if (isAdmin) {
      await refreshAdminData();
    }
  };

  const handleUpdateInquiryStatus = async (inquiryId: string, status: InquiryStatus) => {
    await updateInquiryStatus(inquiryId, status);
    showToast(
      status === 'closed'
        ? 'تم إتمام طلب المعاينة وأرشفته تلقائياً.'
        : 'تم تحديث حالة طلب المعاينة.',
    );
    await refreshAdminData();
  };

  const handleDeleteInquiryAdmin = async (inquiryId: string) => {
    await deleteInquiryAdmin(inquiryId);
    showToast('تم حذف طلب المعاينة.');
    await refreshAdminData();
  };

  const handleSubmitPropertyRequest = async (
    payload: PropertyRequestPayload,
  ): Promise<WhatsAppDeliveryResult | null> => {
    const requesterId = user?.uid || 'guest';
    const createdId = await createPropertyRequest(requesterId, payload);

    if (!user) {
      const localEntry: PropertyRequest = {
        id: createdId,
        userId: 'guest',
        clientName: payload.clientName,
        clientPhone: payload.clientPhone,
        clientWhatsapp: payload.clientWhatsapp || payload.clientPhone,
        clientEmail: payload.clientEmail,
        clientCollegeOrJob: payload.clientCollegeOrJob,
        clientCity: payload.clientCity,
        dealType: payload.dealType,
        unitType: payload.unitType,
        tenantGender: payload.tenantGender,
        preferredArea: payload.preferredArea,
        maxBudgetEgp: payload.maxBudgetEgp,
        roomsNeeded: payload.roomsNeeded,
        moveInDate: payload.moveInDate,
        requiredAmenities: payload.requiredAmenities,
        notes: payload.notes,
        status: 'pending',
        adminReply: '',
        matchedListingId: '',
        matchedListingTitle: '',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };
      setGuestPropertyRequests((prev) => {
        const updated = [localEntry, ...prev].slice(0, 15);
        try {
          localStorage.setItem(LOCAL_GUEST_REQUESTS_KEY, JSON.stringify(updated));
        } catch {
          // Ignore storage quota errors
        }
        return updated;
      });
    }

    let waResult: WhatsAppDeliveryResult | null = null;
    try {
      waResult = await sendWhatsAppWelcomeMessage({
        clientName: payload.clientName,
        clientWhatsapp: payload.clientWhatsapp || payload.clientPhone,
        dealTypeLabel: DEAL_TYPE_LABELS[payload.dealType],
        unitTypeLabel: UNIT_TYPE_LABELS[payload.unitType],
        areaLabel: AREA_LABELS[payload.preferredArea],
        maxBudgetEgp: payload.maxBudgetEgp,
        roomsNeeded: payload.roomsNeeded,
        moveInDate: payload.moveInDate,
      });
    } catch {
      waResult = null;
    }

    showToast(
      waResult?.delivered
        ? 'تم إرسال طلبك ووصول رسالة الترحيب على الواتساب تلقائياً.'
        : 'تم إرسال طلبك لإدارة سكن دماريس بنجاح.',
    );
    if (user) {
      await refreshMyPropertyRequests();
    }
    if (isAdmin) {
      await refreshAdminData();
    }
    return waResult;
  };

  const handleOpenMatchedListing = (listingId: string) => {
    const found =
      displayedListings.find((l) => l.id === listingId) ||
      adminListings.find((l) => l.id === listingId);
    if (found) {
      setSelectedListing(found);
    } else {
      setActiveView('explore');
      showToast('تم توجيهك إلى قائمة الوحدات المتاحة.');
    }
  };

  const handleReplyPropertyRequestAdmin = async (
    req: PropertyRequest,
    payload: {
      status: PropertyRequestStatus;
      adminReply: string;
      matchedListingId: string;
      matchedListingTitle: string;
    },
    options?: { skipWhatsApp?: boolean },
  ): Promise<WhatsAppDeliveryResult | null> => {
    await replyToPropertyRequestAdmin(req.id, payload);

    let waResult: WhatsAppDeliveryResult | null = null;
    if (!options?.skipWhatsApp) {
      try {
        waResult = await sendWhatsAppAdminReply({
          clientName: req.clientName,
          clientWhatsapp: req.clientWhatsapp || req.clientPhone,
          dealTypeLabel: DEAL_TYPE_LABELS[req.dealType || 'rent'],
          unitTypeLabel: UNIT_TYPE_LABELS[req.unitType],
          areaLabel: AREA_LABELS[req.preferredArea],
          statusLabel: PROPERTY_REQUEST_STATUS_LABELS[payload.status],
          adminReply: payload.adminReply,
          matchedListingTitle: payload.matchedListingTitle,
        });
      } catch {
        waResult = null;
      }
    }

    if (payload.status === 'closed') {
      showToast(
        waResult?.delivered
          ? 'تم إتمام الطلب وأرشفته تلقائياً وإرسال التحديث عبر واتساب.'
          : 'تم اكتمال الطلب وأرشفته تلقائياً في الأرشيف.',
      );
    } else if (options?.skipWhatsApp) {
      showToast('تمت استعادة الطلب إلى قائمة الطلبات النشطة.');
    } else {
      showToast(
        waResult?.delivered
          ? 'تم الحفظ وإرسال رسالة الترحيب والرد تلقائياً إلى واتساب العميل.'
          : 'تم الحفظ وتجهيز رسالة الترحيب للعميل عبر واتساب.',
      );
    }

    await Promise.all([refreshAdminData(), refreshMyPropertyRequests()]);
    return waResult;
  };

  const handleDeletePropertyRequestAdmin = async (requestId: string) => {
    await deletePropertyRequestAdmin(requestId);
    showToast('تم حذف الطلب.');
    await refreshAdminData();
  };

  const handleSeedSampleListings = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      const count = await seedInitialDamareesListings(user.uid, adminContactPhone);
      showToast(`تم نشر ${count} وحدات نموذجية لمنطقة دماريس في قاعدة البيانات.`);
      await Promise.all([refreshCatalog(), refreshAdminData()]);
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleFeaturedAdmin = async (listingId: string, nextFeatured: boolean) => {
    await toggleListingFeaturedAdmin(listingId, nextFeatured);
    showToast(nextFeatured ? 'تم تمييز الوحدة في الصدارة.' : 'تم إلغاء تمييز الوحدة.');
    await Promise.all([refreshCatalog(), refreshAdminData()]);
  };

  const handleToggleVerifiedAdmin = async (listingId: string, nextVerified: boolean) => {
    await toggleListingVerifiedAdmin(listingId, nextVerified);
    showToast(nextVerified ? 'تم توثيق الوحدة من الإدارة.' : 'تم إلغاء توثيق الوحدة.');
    await Promise.all([refreshCatalog(), refreshAdminData()]);
  };

  const handleBulkUpdateListingsAdmin = async (
    listingIds: string[],
    updates: { isFeatured?: boolean; status?: ListingStatus; isBrokerVerified?: boolean },
  ) => {
    await bulkUpdateListingsAdmin(listingIds, updates);
    showToast(`تم تحديث ${listingIds.length} وحدة بنجاح.`);
    await Promise.all([refreshCatalog(), refreshAdminData()]);
  };

  const handleBulkDeleteListingsAdmin = async (listingIds: string[]) => {
    try {
      await bulkDeleteListingsAdmin(listingIds);
      const deletedSet = new Set(listingIds);
      setLiveListings((prev) => prev.filter((item) => !deletedSet.has(item.id)));
      setAdminListings((prev) => prev.filter((item) => !deletedSet.has(item.id)));
      setSelectedListing((curr) => (curr && deletedSet.has(curr.id) ? null : curr));
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        listingIds.forEach((id) => next.delete(id));
        return next;
      });
      showToast(`تم حذف ${listingIds.length} وحدة نهائياً من الإدارة وصفحة التصفح.`);
      await Promise.all([refreshCatalog(), refreshAdminData()]);
    } catch {
      showToast('تعذر حذف الوحدات المحددة حالياً. يرجى المحاولة مجدداً.');
    }
  };

  const handleSavePlatformSettings = async (next: Omit<PlatformSettings, 'updatedAt'>) => {
    const saved = await savePlatformSettingsAdmin(next);
    setPlatformSettings(saved);
    showToast('تم حفظ وتطبيق إعدادات المنصة بنجاح.');
  };

  const footerWaDigits = cleanPhoneForWhatsApp(adminContactPhone);
  const footerClientWaHref = `https://wa.me/${footerWaDigits}?text=${encodeURIComponent(
    'مرحباً، أتواصل معكم من منصة سكن دماريس للاستفسار عن السكن المتاح.',
  )}`;
  const footerBrokerWaHref = `https://wa.me/${footerWaDigits}?text=${encodeURIComponent(
    'مرحباً إدارة سكن دماريس، أنا سمسار وأرغب في التواصل معكم لإضافة وحدات سكنية على المنصة.',
  )}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#0B1320]" dir="rtl">
      <Navbar activeView={activeView} onNavigate={setActiveView} />

      {authError && activeView !== 'admin' && (
        <div className="bg-[#FAF5EA] border-b border-[#DFC793]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4 text-xs text-[#8A611C]">
            <span className="leading-relaxed">{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="font-bold text-[#0B1320] hover:underline shrink-0 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'explore' && (
          <ExploreView
            listings={displayedListings}
            adminContactPhone={adminContactPhone}
            maxFeaturedOnHome={platformSettings.maxFeaturedOnHome}
            loading={catalogLoading}
            isAdmin={isAdmin}
            seeding={seeding}
            favoriteIds={favoriteIds}
            onSelectListing={setSelectedListing}
            onToggleSave={handleToggleSave}
            onOpenCustomRequest={() => setActiveView('request')}
            onSeedSampleListings={handleSeedSampleListings}
          />
        )}

        {activeView === 'request' && (
          <PropertyRequestView
            adminContactPhone={adminContactPhone}
            isSignedIn={Boolean(user)}
            userProfile={userProfile}
            myRequests={myPropertyRequests}
            guestRequests={guestPropertyRequests}
            loading={myRequestsLoading}
            onSubmitRequest={handleSubmitPropertyRequest}
            onOpenMatchedListing={handleOpenMatchedListing}
          />
        )}

        {activeView === 'admin' &&
          (!adminUnlocked ? (
            <PasscodeGate
              title="صفحة إدارة المنصة محمية"
              subtitle="أدخل الرقم السري لصاحب المنصة للوصول إلى لوحة التحكم الكاملة في الوحدات، الطلبات، المعاينات، والإعدادات."
              expectedPin={PROTECTED_PAGES_PIN}
              onUnlock={() => setAdminUnlocked(true)}
            />
          ) : isAdmin ? (
            <AdminDashboard
              allListings={adminListings}
              allPropertyRequests={adminPropertyRequests}
              allInquiries={adminInquiries}
              platformSettings={platformSettings}
              whatsappStatus={whatsappStatus}
              loading={adminLoading}
              seeding={seeding}
              onSignOut={() => void handleSignOut()}
              onSeedSampleListings={handleSeedSampleListings}
              onOpenNewListing={() => {
                setEditingListing(null);
                setFormOpen(true);
              }}
              onEditListing={(listing) => {
                setEditingListing(listing);
                setFormOpen(true);
              }}
              onPreviewListing={setSelectedListing}
              onChangeListingStatus={handleChangeListingStatus}
              onToggleFeatured={handleToggleFeaturedAdmin}
              onToggleVerified={handleToggleVerifiedAdmin}
              onDeleteListing={handleDeleteListing}
              onBulkUpdateListings={handleBulkUpdateListingsAdmin}
              onBulkDeleteListings={handleBulkDeleteListingsAdmin}
              onSavePlatformSettings={handleSavePlatformSettings}
              onReplyPropertyRequest={handleReplyPropertyRequestAdmin}
              onDeletePropertyRequest={handleDeletePropertyRequestAdmin}
              onUpdateInquiryStatus={handleUpdateInquiryStatus}
              onDeleteInquiry={handleDeleteInquiryAdmin}
            />
          ) : (
            <section className="max-w-lg mx-auto px-4 sm:px-6 py-20 text-center">
              <div className="bg-white border border-[#E5E0D5] rounded-2xl p-8 space-y-5">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-[#0B1320] mb-2">
                    مطلوب تسجيل الدخول بحساب الإدارة
                  </h1>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    {user
                      ? `أنت مسجل حالياً بالبريد (${user.email || 'غير معروف'})، لكن لوحة الإدارة مخصصة لحساب صاحب المنصة المعتمد فقط.`
                      : 'تم التحقق من الرقم السري بنجاح. لحماية بيانات العملاء وقاعدة البيانات، يرجى تسجيل الدخول بحساب Google المعتمد لصاحب المنصة.'}
                  </p>
                </div>

                {authError && (
                  <div className="text-right text-xs text-[#8A611C] bg-[#FAF5EA] border border-[#DFC793] rounded-xl p-3.5 leading-relaxed">
                    {authError}
                  </div>
                )}

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleSignIn(false)}
                    className="w-full px-6 py-3 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg transition-colors cursor-pointer"
                  >
                    تسجيل الدخول بحساب Google
                  </button>

                  {standalone ? (
                    <button
                      type="button"
                      onClick={() => void handleSignIn(true)}
                      className="w-full px-6 py-2.5 text-xs font-semibold text-[#0B1320] bg-[#FAF9F6] hover:bg-[#EFECE4] border border-[#DDD7C9] rounded-lg transition-colors cursor-pointer"
                    >
                      الدخول بدون نافذة منبثقة (توجيه مباشر)
                    </button>
                  ) : (
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center px-6 py-2.5 text-xs font-semibold text-[#0B1320] bg-[#FAF9F6] hover:bg-[#EFECE4] border border-[#DDD7C9] rounded-lg transition-colors"
                    >
                      فتح المنصة في تبويب مستقل لتسجيل الدخول
                    </a>
                  )}

                  {user && (
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="w-full px-4 py-2 text-xs font-medium text-stone-600 hover:text-[#0B1320] cursor-pointer"
                    >
                      تسجيل الخروج وتبديل الحساب
                    </button>
                  )}
                </div>
              </div>
            </section>
          ))}
      </main>

      {/* Luxury Midnight Obsidian Footer */}
      <footer className="bg-[#0B1320] text-slate-300 border-t border-[#C69B4B]/20 pb-20 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6">
            <div className="max-w-md flex items-start gap-3">
              <BrandLogo size="lg" className="mt-0.5" />
              <div>
                <div className="font-display text-lg font-extrabold text-white">
                  سكن دماريس <span className="text-[#D9B56D]">|</span> Sakan Damarees
                </div>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                  منصة إسكان الطلاب والعائلات في منطقة دماريس بمحافظة المنيا — مصر، بإدارة وتواصل مباشر.
                </p>
              </div>
            </div>

            {/* Direct Contact Block */}
            <div className="bg-[#121D30] border border-[#C69B4B]/30 rounded-2xl p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold text-[#D9B56D] mb-0.5">
                  للتواصل المباشر مع إدارة سكن دماريس
                </div>
                <a
                  href={`tel:${adminContactPhone.replace(/\s+/g, '')}`}
                  dir="ltr"
                  className="inline-block font-mono text-lg sm:text-xl font-extrabold text-white tracking-wider tabular-nums hover:text-[#E5C787] transition-colors"
                >
                  {adminContactPhone}
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <a
                  href={`tel:${adminContactPhone.replace(/\s+/g, '')}`}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-bold text-[#0B1320] bg-[#E5C787] hover:bg-[#D9B56D] rounded-xl transition-colors whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" />
                  اتصال مباشر
                </a>
                <a
                  href={footerClientWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-bold text-white bg-[#0D3B2E] hover:bg-[#114D3C] border border-[#1B6650] rounded-xl transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  واتساب
                </a>
              </div>
            </div>
          </div>

          {/* Dedicated Broker Notice & Contact Button at Bottom of Page */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="font-display text-sm sm:text-base font-bold text-[#E5C787]">
                إذا كنت سمسار تواصل مع الإدارة
              </div>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                لديك وحدات أو شقق متاحة للإيجار في دماريس؟ تواصل مع إدارة المنصة مباشرة للتنسيق وعرض وحداتك.
              </p>
            </div>
            <a
              href={footerBrokerWaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0B1320] bg-[#D9B56D] hover:bg-[#E5C787] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              تواصل مع الإدارة
            </a>
          </div>

          <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs font-medium text-slate-300">
            <div className="flex items-center flex-wrap gap-x-5 gap-y-2">
              <button
                type="button"
                onClick={() => {
                  setActiveView('explore');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#E5C787] py-1 cursor-pointer"
              >
                تصفح الوحدات
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('request');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-[#E5C787] py-1 cursor-pointer"
              >
                اطلب سكنك
              </button>
              <span className="text-slate-500">© {new Date().getFullYear()} سكن دماريس</span>
            </div>

            <div className="flex items-center flex-wrap gap-2.5">
              <PWAInstallButton variant="footer" />
              <button
                type="button"
                onClick={() => {
                  setActiveView('admin');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                  activeView === 'admin'
                    ? 'bg-[#D9B56D] text-[#0B1320] border-[#D9B56D]'
                    : 'bg-white/5 hover:bg-white/10 text-slate-200 hover:text-[#E5C787] border-white/15'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                إدارة المنصة
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {selectedListing && (
        <ListingDetailModal
          listing={selectedListing}
          adminContactPhone={adminContactPhone}
          isSaved={favoriteIds.has(selectedListing.id)}
          isSignedIn={Boolean(user)}
          userProfile={userProfile}
          onClose={() => setSelectedListing(null)}
          onToggleSave={handleToggleSave}
          onSignInPrompt={() => void handleSignIn()}
          onSubmitInquiry={handleSubmitInquiry}
        />
      )}

      {formOpen && user && isAdmin && (
        <ListingFormModal
          initialListing={editingListing}
          userProfile={userProfile}
          settings={platformSettings}
          isAdmin={isAdmin}
          onClose={() => {
            setFormOpen(false);
            setEditingListing(null);
          }}
          onSave={handleSaveListing}
        />
      )}

      <OfflineIndicator />

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 md:bottom-5 left-4 right-4 sm:left-5 sm:right-auto sm:max-w-md z-50 bg-[#0B1320] text-[#E5C787] text-xs sm:text-sm font-semibold px-4 py-3 rounded-xl shadow-lg border border-[#C69B4B]/40 text-center sm:text-right leading-relaxed"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
