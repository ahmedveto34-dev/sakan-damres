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
import { AdminDashboard } from './components/AdminDashboard';
import { BrokerDashboard } from './components/BrokerDashboard';
import { ExploreView } from './components/ExploreView';
import { ListingDetailModal } from './components/ListingDetailModal';
import { ListingFormModal } from './components/ListingFormModal';
import { Navbar, type ActiveView } from './components/Navbar';
import { PasscodeGate } from './components/PasscodeGate';
import { PricingView } from './components/PricingView';
import { PropertyRequestView } from './components/PropertyRequestView';
import { UpgradeModal } from './components/UpgradeModal';
import { auth, googleProvider } from './lib/firebase';
import {
  bulkDeleteListingsAdmin,
  bulkUpdateListingsAdmin,
  checkIsAdmin,
  createInquiry,
  createListing,
  createPropertyRequest,
  createSubscriptionRequest,
  deleteListing,
  deletePropertyRequestAdmin,
  ensureUserProfile,
  fetchAllListingsAdmin,
  fetchAllPropertyRequestsAdmin,
  fetchAllSubscriptionRequestsAdmin,
  fetchAvailableListings,
  fetchBrokerInquiries,
  fetchBrokerListings,
  fetchPlatformSettings,
  fetchStudentInquiries,
  fetchUserFavorites,
  fetchUserPropertyRequests,
  fetchUserSubscriptionRequests,
  processSubscriptionRequestAdmin,
  replyToPropertyRequestAdmin,
  savePlatformSettingsAdmin,
  seedInitialDamareesListings,
  toggleListingFeaturedAdmin,
  toggleListingVerifiedAdmin,
  toggleUserFavorite,
  updateInquiryStatus,
  updateListing,
  updateUserProfile,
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
  DEFAULT_PLATFORM_SETTINGS,
  INITIAL_DAMAREES_TEMPLATES,
  PROPERTY_REQUEST_STATUS_LABELS,
  PROTECTED_PAGES_PIN,
  UNIT_TYPE_LABELS,
  type AccountType,
  type BookingInquiry,
  type HousingListing,
  type InquiryStatus,
  type ListingStatus,
  type PaymentMethod,
  type PlatformSettings,
  type PropertyRequest,
  type PropertyRequestStatus,
  type SubRequestType,
  type SubscriptionRequest,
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

  // Broker & client state
  const [brokerListings, setBrokerListings] = useState<HousingListing[]>([]);
  const [incomingInquiries, setIncomingInquiries] = useState<BookingInquiry[]>([]);
  const [studentInquiries, setStudentInquiries] = useState<BookingInquiry[]>([]);
  const [mySubRequests, setMySubRequests] = useState<SubscriptionRequest[]>([]);
  const [myPropertyRequests, setMyPropertyRequests] = useState<PropertyRequest[]>([]);
  const [guestPropertyRequests, setGuestPropertyRequests] = useState<PropertyRequest[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_GUEST_REQUESTS_KEY);
      return raw ? (JSON.parse(raw) as PropertyRequest[]) : [];
    } catch {
      return [];
    }
  });
  const [brokerLoading, setBrokerLoading] = useState(false);
  const [myRequestsLoading, setMyRequestsLoading] = useState(false);

  // Admin state
  const [adminListings, setAdminListings] = useState<HousingListing[]>([]);
  const [adminSubRequests, setAdminSubRequests] = useState<SubscriptionRequest[]>([]);
  const [adminPropertyRequests, setAdminPropertyRequests] = useState<PropertyRequest[]>([]);
  const [whatsappStatus, setWhatsappStatus] = useState<WhatsAppStatusResult>({
    configured: false,
    verified: false,
  });
  const [adminLoading, setAdminLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Passcode protection state for Pricing & Admin views
  const [pricingUnlocked, setPricingUnlocked] = useState(false);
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
  const [upgradeModal, setUpgradeModal] = useState<{
    type: SubRequestType;
    targetListing?: HousingListing | null;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const standalone = useMemo(() => isStandaloneWindow(), []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 6000);
  }, []);

  // Load public catalog & platform settings
  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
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

  useEffect(() => {
    void refreshCatalog();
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
        setBrokerListings([]);
        setIncomingInquiries([]);
        setStudentInquiries([]);
        setMySubRequests([]);
        setMyPropertyRequests([]);
        setAdminListings([]);
        setAdminSubRequests([]);
        setAdminPropertyRequests([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load broker workspace data
  const refreshBrokerData = useCallback(async () => {
    if (!user) return;
    setBrokerLoading(true);
    try {
      const [owned, incoming, sent, subs] = await Promise.all([
        fetchBrokerListings(user.uid),
        fetchBrokerInquiries(user.uid),
        fetchStudentInquiries(user.uid),
        fetchUserSubscriptionRequests(user.uid),
      ]);
      setBrokerListings(owned);
      setIncomingInquiries(incoming);
      setStudentInquiries(sent);
      setMySubRequests(subs);
    } finally {
      setBrokerLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user && (activeView === 'broker' || activeView === 'pricing')) {
      void refreshBrokerData();
    }
  }, [authReady, user, activeView, refreshBrokerData]);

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
      const [allL, allSubReqs, allPropReqs, waConfigured] = await Promise.all([
        fetchAllListingsAdmin(),
        fetchAllSubscriptionRequestsAdmin(),
        fetchAllPropertyRequestsAdmin(),
        fetchWhatsAppConfigStatus(),
      ]);
      allPropReqs.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      setAdminListings(allL);
      setAdminSubRequests(allSubReqs);
      setAdminPropertyRequests(allPropReqs);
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

  const previewSamples: HousingListing[] = useMemo(
    () =>
      INITIAL_DAMAREES_TEMPLATES.map((tpl, index) => ({
        ...tpl,
        id: `preview_damarees_${index + 1}`,
        ownerId: 'preview_owner',
        isPreviewSample: true,
      })),
    [],
  );

  const usingPreviewFallback = !catalogLoading && liveListings.length === 0;
  const displayedListings = usingPreviewFallback ? previewSamples : liveListings;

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
      // Automatic seamless redirect fallback when popups are blocked on standalone deployed sites (e.g. Vercel)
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
    setActiveView('explore');
    showToast('تم تسجيل الخروج.');
  };

  const handlePrimaryAction = () => {
    if (!user) {
      void handleSignIn();
      return;
    }
    setEditingListing(null);
    setFormOpen(true);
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
    if (!user) return;
    if (editingId) {
      await updateListing(editingId, payload);
      showToast('تم تحديث بيانات الوحدة بنجاح.');
    } else {
      const isPendingModeration = !isAdmin && platformSettings.defaultListingStatus === 'paused';
      await createListing(user.uid, payload, Boolean(userProfile?.isVerifiedBroker), {
        defaultStatus: isAdmin ? payload.status || 'available' : platformSettings.defaultListingStatus,
        isAdminOverride: isAdmin,
      });
      showToast(
        isPendingModeration
          ? 'تم إرسال إعلانك بنجاح، وسيظهر للجمهور فور تفعيله من إدارة المنصة.'
          : 'تم نشر إعلانك بنجاح في سكن دماريس.',
      );
    }
    await Promise.all([
      refreshCatalog(),
      refreshBrokerData(),
      isAdmin ? refreshAdminData() : Promise.resolve(),
    ]);
  };

  const handleChangeListingStatus = async (listingId: string, status: ListingStatus) => {
    await updateListing(listingId, { status });
    showToast('تم تحديث حالة الوحدة.');
    await Promise.all([
      refreshCatalog(),
      refreshBrokerData(),
      isAdmin ? refreshAdminData() : Promise.resolve(),
    ]);
  };

  const handleDeleteListing = async (listingId: string) => {
    await deleteListing(listingId);
    showToast('تم حذف الإعلان.');
    await Promise.all([
      refreshCatalog(),
      refreshBrokerData(),
      isAdmin ? refreshAdminData() : Promise.resolve(),
    ]);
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
    showToast('تم إرسال طلب المعاينة إلى السمسار.');
  };

  const handleUpdateInquiryStatus = async (inquiryId: string, status: InquiryStatus) => {
    await updateInquiryStatus(inquiryId, status);
    showToast('تم تحديث حالة طلب المعاينة.');
    await refreshBrokerData();
  };

  const handleUpdateProfile = async (updates: {
    displayName: string;
    phone: string;
    whatsapp: string;
    accountType: AccountType;
    officeName: string;
  }) => {
    if (!user) return;
    const updated = await updateUserProfile(user.uid, updates);
    setUserProfile(updated);
    showToast('تم تحديث ملفك الشخصي.');
  };

  const handleOpenUpgrade = (type: SubRequestType, targetListing?: HousingListing | null) => {
    if (!user) {
      void handleSignIn();
      return;
    }
    setUpgradeModal({ type, targetListing: targetListing || null });
  };

  const handleSubmitSubRequest = async (payload: {
    brokerName: string;
    contactPhone: string;
    requestType: SubRequestType;
    paymentMethod: PaymentMethod;
    transferReference: string;
    receiptImageUrl?: string;
    targetListingId?: string;
    targetListingTitle?: string;
  }) => {
    if (!user) return;
    await createSubscriptionRequest(user.uid, payload, platformSettings);
    await refreshBrokerData();
    if (isAdmin) {
      await refreshAdminData();
    }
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
      const count = await seedInitialDamareesListings(user.uid);
      showToast(`تم نشر ${count} وحدات نموذجية لمنطقة دماريس في قاعدة البيانات.`);
      await Promise.all([refreshCatalog(), refreshBrokerData(), refreshAdminData()]);
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleFeaturedAdmin = async (listingId: string, nextFeatured: boolean) => {
    await toggleListingFeaturedAdmin(listingId, nextFeatured);
    showToast(nextFeatured ? 'تم تمييز الإعلان في الصدارة.' : 'تم إلغاء تمييز الإعلان.');
    await Promise.all([refreshCatalog(), refreshAdminData()]);
  };

  const handleToggleVerifiedAdmin = async (listingId: string, nextVerified: boolean) => {
    await toggleListingVerifiedAdmin(listingId, nextVerified);
    showToast(nextVerified ? 'تم توثيق الإعلان بشارة سمسار موثّق.' : 'تم إلغاء توثيق الإعلان.');
    await Promise.all([refreshCatalog(), refreshAdminData()]);
  };

  const handleBulkUpdateListingsAdmin = async (
    listingIds: string[],
    updates: { isFeatured?: boolean; status?: ListingStatus; isBrokerVerified?: boolean },
  ) => {
    await bulkUpdateListingsAdmin(listingIds, updates);
    showToast(`تم تحديث ${listingIds.length} إعلان بنجاح.`);
    await Promise.all([refreshCatalog(), refreshBrokerData(), refreshAdminData()]);
  };

  const handleBulkDeleteListingsAdmin = async (listingIds: string[]) => {
    await bulkDeleteListingsAdmin(listingIds);
    showToast(`تم حذف ${listingIds.length} إعلان نهائياً.`);
    await Promise.all([refreshCatalog(), refreshBrokerData(), refreshAdminData()]);
  };

  const handleSavePlatformSettings = async (next: Omit<PlatformSettings, 'updatedAt'>) => {
    const saved = await savePlatformSettingsAdmin(next);
    setPlatformSettings(saved);
    showToast('تم حفظ وتطبيق إعدادات الباقات والتمييز والمنصة بنجاح.');
  };

  const handleProcessRequestAdmin = async (
    req: SubscriptionRequest,
    decision: 'approved' | 'rejected',
    note: string,
  ) => {
    await processSubscriptionRequestAdmin(req, decision, note, platformSettings);
    showToast(
      decision === 'approved' ? 'تم اعتماد الطلب وتفعيل الباقة/التمييز.' : 'تم رفض الطلب.',
    );
    await Promise.all([refreshCatalog(), refreshAdminData(), refreshBrokerData()]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#0B1320]" dir="rtl">
      <Navbar
        activeView={activeView}
        onNavigate={setActiveView}
        isSignedIn={Boolean(user)}
        onPrimaryAction={handlePrimaryAction}
      />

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
            maxFeaturedOnHome={platformSettings.maxFeaturedOnHome}
            usingPreviewFallback={usingPreviewFallback}
            loading={catalogLoading}
            isAdmin={isAdmin}
            seeding={seeding}
            favoriteIds={favoriteIds}
            onSelectListing={setSelectedListing}
            onToggleSave={handleToggleSave}
            onOpenPricing={() => setActiveView('pricing')}
            onOpenCustomRequest={() => setActiveView('request')}
            onPublishClick={handlePrimaryAction}
            onSeedSampleListings={handleSeedSampleListings}
          />
        )}

        {activeView === 'request' && (
          <PropertyRequestView
            isSignedIn={Boolean(user)}
            userProfile={userProfile}
            myRequests={myPropertyRequests}
            guestRequests={guestPropertyRequests}
            loading={myRequestsLoading}
            onSubmitRequest={handleSubmitPropertyRequest}
            onOpenMatchedListing={handleOpenMatchedListing}
          />
        )}

        {activeView === 'pricing' &&
          (pricingUnlocked ? (
            <PricingView
              settings={platformSettings}
              currentPlan={userProfile?.subscriptionPlan || 'free'}
              isSignedIn={Boolean(user)}
              onSelectPlan={(type) => handleOpenUpgrade(type)}
              onOpenBrokerDashboard={() => {
                if (!user) {
                  void handleSignIn();
                } else {
                  setActiveView('broker');
                }
              }}
            />
          ) : (
            <PasscodeGate
              title="صفحة باقات السماسرة محمية"
              subtitle="أدخل الرقم السري المخصص لعرض باقات السماسرة وأسعار الإعلانات المميزة."
              expectedPin={PROTECTED_PAGES_PIN}
              onUnlock={() => setPricingUnlocked(true)}
            />
          ))}

        {activeView === 'broker' && (
          <BrokerDashboard
            settings={platformSettings}
            userProfile={userProfile}
            brokerListings={brokerListings}
            incomingInquiries={incomingInquiries}
            studentInquiries={studentInquiries}
            subscriptionRequests={mySubRequests}
            loading={brokerLoading}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onOpenNewListing={() => {
              setEditingListing(null);
              setFormOpen(true);
            }}
            onEditListing={(listing) => {
              setEditingListing(listing);
              setFormOpen(true);
            }}
            onChangeListingStatus={handleChangeListingStatus}
            onDeleteListing={handleDeleteListing}
            onRequestBoost={(listing) => handleOpenUpgrade('featured_boost', listing)}
            onOpenPricing={() => setActiveView('pricing')}
            onUpdateInquiryStatus={handleUpdateInquiryStatus}
            onUpdateProfile={handleUpdateProfile}
            onRequestPlan={(type) => handleOpenUpgrade(type)}
          />
        )}

        {activeView === 'admin' &&
          (!adminUnlocked ? (
            <PasscodeGate
              title="صفحة إدارة المنصة محمية"
              subtitle="أدخل الرقم السري لصاحب المنصة للوصول إلى طلبات العملاء، الإيرادات، واعتماد المدفوعات."
              expectedPin={PROTECTED_PAGES_PIN}
              onUnlock={() => setAdminUnlocked(true)}
            />
          ) : isAdmin ? (
            <AdminDashboard
              allListings={adminListings}
              allSubRequests={adminSubRequests}
              allPropertyRequests={adminPropertyRequests}
              platformSettings={platformSettings}
              whatsappStatus={whatsappStatus}
              loading={adminLoading}
              seeding={seeding}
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
              onProcessRequest={handleProcessRequestAdmin}
              onReplyPropertyRequest={handleReplyPropertyRequestAdmin}
              onDeletePropertyRequest={handleDeletePropertyRequestAdmin}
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
      <footer className="bg-[#0B1320] text-slate-300 border-t border-[#C69B4B]/20 pb-16 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-9 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div>
            <div className="font-display text-base font-extrabold text-white">
              سكن دماريس <span className="text-[#D9B56D]">|</span> Sakan Damarees
            </div>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              منصة إسكان الطلاب والعائلات والسماسرة في منطقة دماريس بمحافظة المنيا — مصر.
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-x-5 gap-y-2.5 text-xs font-medium text-slate-300">
            <button
              type="button"
              onClick={() => setActiveView('explore')}
              className="hover:text-[#E5C787] py-1 cursor-pointer"
            >
              تصفح الوحدات
            </button>
            <button
              type="button"
              onClick={() => setActiveView('request')}
              className="hover:text-[#E5C787] py-1 cursor-pointer"
            >
              اطلب سكنك
            </button>
            <button
              type="button"
              onClick={() => setActiveView('pricing')}
              className="hover:text-[#E5C787] py-1 cursor-pointer"
            >
              باقات السماسرة
            </button>
            <button
              type="button"
              onClick={() => setActiveView('broker')}
              className="hover:text-[#E5C787] py-1 cursor-pointer"
            >
              لوحة السمسار
            </button>
            <span className="text-slate-500">© {new Date().getFullYear()} سكن دماريس</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {selectedListing && (
        <ListingDetailModal
          listing={selectedListing}
          isSaved={favoriteIds.has(selectedListing.id)}
          isSignedIn={Boolean(user)}
          userProfile={userProfile}
          onClose={() => setSelectedListing(null)}
          onToggleSave={handleToggleSave}
          onSignInPrompt={() => void handleSignIn()}
          onSubmitInquiry={handleSubmitInquiry}
        />
      )}

      {formOpen && user && (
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

      {upgradeModal && user && (
        <UpgradeModal
          settings={platformSettings}
          requestType={upgradeModal.type}
          targetListing={upgradeModal.targetListing}
          brokerListings={brokerListings}
          userProfile={userProfile}
          onClose={() => setUpgradeModal(null)}
          onSubmit={handleSubmitSubRequest}
        />
      )}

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
