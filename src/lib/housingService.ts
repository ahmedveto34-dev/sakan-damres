import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  DEFAULT_PLATFORM_SETTINGS,
  INITIAL_DAMAREES_TEMPLATES,
  LISTING_IMAGE_PRESETS,
  PHONE_REGEX,
  getRequestPriceFromSettings,
  sanitizeStr,
  type AccountType,
  type AmenityKey,
  type BookingInquiry,
  type DamareesArea,
  type DealType,
  type HousingListing,
  type InquiryStatus,
  type ListingStatus,
  type PaymentMethod,
  type PlatformSettings,
  type PropertyRequest,
  type PropertyRequestStatus,
  type SubRequestStatus,
  type SubRequestType,
  type SubscriptionRequest,
  type TenantGender,
  type UnitType,
  type UserProfile,
} from '../types/housing';
import { db, handleFirestoreError, OperationType } from './firebase';
import { isSafeListingImageValue } from './imageUpload';

const VALID_AMENITIES: AmenityKey[] = [
  'wifi',
  'ac',
  'gas',
  'elevator',
  'furnished',
  'washing_machine',
  'balcony',
  'water_heater',
];

function clampInt(val: number, min: number, max: number): number {
  const num = Math.round(Number(val));
  if (Number.isNaN(num)) return min;
  return Math.min(max, Math.max(min, num));
}

function sanitizeAmenities(list: AmenityKey[]): AmenityKey[] {
  const allowed = new Set<AmenityKey>(VALID_AMENITIES);
  return Array.from(new Set(list.filter((a) => allowed.has(a)))).slice(0, 10);
}

function sanitizeListingImageUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (isSafeListingImageValue(trimmed)) {
    return trimmed;
  }
  return LISTING_IMAGE_PRESETS[0].url;
}

function sanitizeGalleryImages(coverUrl: string, rawGallery?: string[]): string[] {
  if (!Array.isArray(rawGallery)) return [];
  const seen = new Set<string>([coverUrl]);
  const clean: string[] = [];
  for (const item of rawGallery) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed) || !isSafeListingImageValue(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
    if (clean.length >= 5) break;
  }
  return clean;
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === ADMIN_BOOTSTRAP_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  const path = 'platformSettings/config';
  try {
    const snap = await getDoc(doc(db, 'platformSettings', 'config'));
    if (!snap.exists()) {
      return { ...DEFAULT_PLATFORM_SETTINGS };
    }
    return {
      ...DEFAULT_PLATFORM_SETTINGS,
      ...(snap.data() as Partial<PlatformSettings>),
    };
  } catch {
    return { ...DEFAULT_PLATFORM_SETTINGS };
  }
}

export async function savePlatformSettingsAdmin(
  draft: Omit<PlatformSettings, 'updatedAt'>,
): Promise<PlatformSettings> {
  const path = 'platformSettings/config';
  const minPriceEgp = clampInt(draft.minPriceEgp, 100, 50000);
  const maxPriceEgp = Math.max(minPriceEgp, clampInt(draft.maxPriceEgp, 500, 100000));
  const rawPhone = sanitizeStr(draft.paymentReceiverPhone, 20);
  const safePhone = PHONE_REGEX.test(rawPhone)
    ? rawPhone
    : DEFAULT_PLATFORM_SETTINGS.paymentReceiverPhone;
  const freePlanName = sanitizeStr(draft.freePlanName, 60);
  const proPlanName = sanitizeStr(draft.proPlanName, 60);
  const agencyPlanName = sanitizeStr(draft.agencyPlanName, 60);

  const sanitized: Omit<PlatformSettings, 'updatedAt'> = {
    freePlanName: freePlanName.length >= 2 ? freePlanName : DEFAULT_PLATFORM_SETTINGS.freePlanName,
    freeMaxListings: clampInt(draft.freeMaxListings, 1, 50),
    proPlanName: proPlanName.length >= 2 ? proPlanName : DEFAULT_PLATFORM_SETTINGS.proPlanName,
    proPriceEgp: clampInt(draft.proPriceEgp, 0, 50000),
    proMaxListings: clampInt(draft.proMaxListings, 1, 500),
    proFeaturedCredits: clampInt(draft.proFeaturedCredits, 0, 100),
    proVerifiedBadge: Boolean(draft.proVerifiedBadge),
    proEnabled: Boolean(draft.proEnabled),
    agencyPlanName:
      agencyPlanName.length >= 2 ? agencyPlanName : DEFAULT_PLATFORM_SETTINGS.agencyPlanName,
    agencyPriceEgp: clampInt(draft.agencyPriceEgp, 0, 100000),
    agencyMaxListings: clampInt(draft.agencyMaxListings, 1, 500),
    agencyFeaturedCredits: clampInt(draft.agencyFeaturedCredits, 0, 100),
    agencyVerifiedBadge: Boolean(draft.agencyVerifiedBadge),
    agencyEnabled: Boolean(draft.agencyEnabled),
    featuredBoostEnabled: Boolean(draft.featuredBoostEnabled),
    featuredBoostPriceEgp: clampInt(draft.featuredBoostPriceEgp, 0, 50000),
    featuredDurationDays: clampInt(draft.featuredDurationDays, 1, 365),
    maxFeaturedOnHome: clampInt(draft.maxFeaturedOnHome, 1, 50),
    paymentReceiverPhone: safePhone,
    vodafoneCashEnabled: Boolean(draft.vodafoneCashEnabled),
    instapayEnabled: Boolean(draft.instapayEnabled),
    requirePaymentProof: Boolean(draft.requirePaymentProof),
    allowBrokerPublishing: Boolean(draft.allowBrokerPublishing),
    defaultListingStatus: draft.defaultListingStatus === 'paused' ? 'paused' : 'available',
    minPriceEgp,
    maxPriceEgp,
  };

  try {
    const ref = doc(db, 'platformSettings', 'config');
    await setDoc(ref, {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    return {
      ...DEFAULT_PLATFORM_SETTINGS,
      ...(snap.data() as Partial<PlatformSettings>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureUserProfile(
  user: User,
  defaultFreeMaxListings = DEFAULT_PLATFORM_SETTINGS.freeMaxListings,
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = sanitizeStr(user.displayName || 'مستخدم سكن دماريس', 80);
    const safeName = displayName.length >= 2 ? displayName : 'مستخدم سكن دماريس';
    const email = sanitizeStr(user.email || '', 120);

    const newProfile = {
      uid: user.uid,
      displayName: safeName,
      email,
      phone: '',
      whatsapp: '',
      accountType: 'student' as AccountType,
      officeName: '',
      subscriptionPlan: 'free' as const,
      maxListings: clampInt(defaultFreeMaxListings, 1, 50),
      featuredCredits: 0,
      isVerifiedBroker: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, newProfile);
    const createdSnap = await getDoc(ref);
    return (createdSnap.data() as UserProfile) ?? (newProfile as unknown as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    phone: string;
    whatsapp: string;
    accountType: AccountType;
    officeName: string;
  },
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const displayName = sanitizeStr(updates.displayName, 80);
    await updateDoc(ref, {
      displayName: displayName.length >= 2 ? displayName : 'مستخدم سكن دماريس',
      phone: sanitizeStr(updates.phone, 20),
      whatsapp: sanitizeStr(updates.whatsapp, 20),
      accountType: updates.accountType,
      officeName: sanitizeStr(updates.officeName, 80),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(ref);
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAvailableListings(maxCount = 60): Promise<HousingListing[]> {
  const path = 'listings';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'available'),
      limit(maxCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<HousingListing, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAvailableListings(
  onUpdate: (listings: HousingListing[]) => void,
  onError?: () => void,
  maxCount = 60,
): Unsubscribe {
  const q = query(
    collection(db, 'listings'),
    where('status', '==', 'available'),
    limit(maxCount),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<HousingListing, 'id'>),
      }));
      onUpdate(items);
    },
    () => {
      onError?.();
    },
  );
}

export async function fetchBrokerListings(uid: string): Promise<HousingListing[]> {
  const path = 'listings';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<HousingListing, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllListingsAdmin(): Promise<HousingListing[]> {
  const path = 'listings';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<HousingListing, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface ListingFormPayload {
  title: string;
  description: string;
  unitType: UnitType;
  tenantGender: TenantGender;
  area: DamareesArea;
  addressHint: string;
  distanceMinutes: number;
  priceEgp: number;
  roomsCount: number;
  bedsCount: number;
  floorNumber: number;
  amenities: AmenityKey[];
  imageUrl: string;
  galleryImages?: string[];
  brokerName: string;
  brokerOffice: string;
  contactPhone: string;
  status?: ListingStatus;
  isFeatured?: boolean;
  isBrokerVerified?: boolean;
}

export async function createListing(
  ownerId: string,
  payload: ListingFormPayload,
  isBrokerVerified: boolean,
  options?: {
    defaultStatus?: ListingStatus;
    isAdminOverride?: boolean;
  },
): Promise<string> {
  const ref = doc(collection(db, 'listings'));
  const path = `listings/${ref.id}`;
  const adminMode = Boolean(options?.isAdminOverride);
  const safeCoverImage = sanitizeListingImageUrl(payload.imageUrl);
  const safeGallery = sanitizeGalleryImages(safeCoverImage, payload.galleryImages);
  try {
    await setDoc(ref, {
      ownerId,
      title: sanitizeStr(payload.title, 120),
      description: sanitizeStr(payload.description, 1500),
      unitType: payload.unitType,
      tenantGender: payload.tenantGender,
      area: payload.area,
      addressHint: sanitizeStr(payload.addressHint, 120),
      distanceMinutes: clampInt(payload.distanceMinutes, 1, 60),
      priceEgp: clampInt(payload.priceEgp, 100, 100000),
      roomsCount: clampInt(payload.roomsCount, 1, 10),
      bedsCount: clampInt(payload.bedsCount, 1, 16),
      floorNumber: clampInt(payload.floorNumber, 0, 20),
      amenities: sanitizeAmenities(payload.amenities),
      imageUrl: safeCoverImage,
      galleryImages: safeGallery,
      brokerName: sanitizeStr(payload.brokerName, 80),
      brokerOffice: sanitizeStr(payload.brokerOffice, 80),
      contactPhone: sanitizeStr(payload.contactPhone, 20),
      isFeatured: adminMode ? Boolean(payload.isFeatured) : false,
      isBrokerVerified: adminMode
        ? Boolean(payload.isBrokerVerified ?? isBrokerVerified)
        : Boolean(isBrokerVerified),
      status: (adminMode && payload.status
        ? payload.status
        : options?.defaultStatus ?? 'available') as ListingStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateListing(
  listingId: string,
  payload: Partial<ListingFormPayload> & {
    status?: ListingStatus;
    isFeatured?: boolean;
    isBrokerVerified?: boolean;
  },
): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (payload.title !== undefined) cleanUpdates.title = sanitizeStr(payload.title, 120);
    if (payload.description !== undefined)
      cleanUpdates.description = sanitizeStr(payload.description, 1500);
    if (payload.unitType !== undefined) cleanUpdates.unitType = payload.unitType;
    if (payload.tenantGender !== undefined) cleanUpdates.tenantGender = payload.tenantGender;
    if (payload.area !== undefined) cleanUpdates.area = payload.area;
    if (payload.addressHint !== undefined)
      cleanUpdates.addressHint = sanitizeStr(payload.addressHint, 120);
    if (payload.distanceMinutes !== undefined)
      cleanUpdates.distanceMinutes = clampInt(payload.distanceMinutes, 1, 60);
    if (payload.priceEgp !== undefined)
      cleanUpdates.priceEgp = clampInt(payload.priceEgp, 100, 100000);
    if (payload.roomsCount !== undefined)
      cleanUpdates.roomsCount = clampInt(payload.roomsCount, 1, 10);
    if (payload.bedsCount !== undefined)
      cleanUpdates.bedsCount = clampInt(payload.bedsCount, 1, 16);
    if (payload.floorNumber !== undefined)
      cleanUpdates.floorNumber = clampInt(payload.floorNumber, 0, 20);
    if (payload.amenities !== undefined)
      cleanUpdates.amenities = sanitizeAmenities(payload.amenities);
    if (payload.imageUrl !== undefined) {
      cleanUpdates.imageUrl = sanitizeListingImageUrl(payload.imageUrl);
    }
    if (payload.galleryImages !== undefined) {
      const coverForDedup =
        typeof cleanUpdates.imageUrl === 'string' ? cleanUpdates.imageUrl : '';
      cleanUpdates.galleryImages = sanitizeGalleryImages(coverForDedup, payload.galleryImages);
    }
    if (payload.brokerName !== undefined)
      cleanUpdates.brokerName = sanitizeStr(payload.brokerName, 80);
    if (payload.brokerOffice !== undefined)
      cleanUpdates.brokerOffice = sanitizeStr(payload.brokerOffice, 80);
    if (payload.contactPhone !== undefined)
      cleanUpdates.contactPhone = sanitizeStr(payload.contactPhone, 20);
    if (payload.status !== undefined) cleanUpdates.status = payload.status;
    if (payload.isFeatured !== undefined) cleanUpdates.isFeatured = Boolean(payload.isFeatured);
    if (payload.isBrokerVerified !== undefined)
      cleanUpdates.isBrokerVerified = Boolean(payload.isBrokerVerified);

    await updateDoc(doc(db, 'listings', listingId), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleListingFeaturedAdmin(
  listingId: string,
  isFeatured: boolean,
): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      isFeatured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleListingVerifiedAdmin(
  listingId: string,
  isBrokerVerified: boolean,
): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await updateDoc(doc(db, 'listings', listingId), {
      isBrokerVerified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkUpdateListingsAdmin(
  listingIds: string[],
  updates: {
    isFeatured?: boolean;
    status?: ListingStatus;
    isBrokerVerified?: boolean;
  },
): Promise<void> {
  if (listingIds.length === 0) return;
  const path = 'listings';
  try {
    const cleanUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.isFeatured !== undefined) cleanUpdates.isFeatured = Boolean(updates.isFeatured);
    if (updates.status !== undefined) cleanUpdates.status = updates.status;
    if (updates.isBrokerVerified !== undefined)
      cleanUpdates.isBrokerVerified = Boolean(updates.isBrokerVerified);

    for (let i = 0; i < listingIds.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = listingIds.slice(i, i + 400);
      chunk.forEach((id) => {
        batch.update(doc(db, 'listings', id), cleanUpdates);
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkDeleteListingsAdmin(listingIds: string[]): Promise<void> {
  if (listingIds.length === 0) return;
  const path = 'listings';
  try {
    for (let i = 0; i < listingIds.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = listingIds.slice(i, i + 400);
      chunk.forEach((id) => {
        batch.delete(doc(db, 'listings', id));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteListing(listingId: string): Promise<void> {
  const path = `listings/${listingId}`;
  try {
    await deleteDoc(doc(db, 'listings', listingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createInquiry(
  studentId: string,
  payload: {
    listingId: string;
    listingTitle: string;
    brokerId: string;
    studentName: string;
    studentPhone: string;
    moveInDate: string;
    message: string;
  },
): Promise<string> {
  const ref = doc(collection(db, 'inquiries'));
  const path = `inquiries/${ref.id}`;
  try {
    await setDoc(ref, {
      listingId: payload.listingId,
      listingTitle: sanitizeStr(payload.listingTitle, 120),
      brokerId: payload.brokerId,
      studentId,
      studentName: sanitizeStr(payload.studentName, 80),
      studentPhone: sanitizeStr(payload.studentPhone, 20),
      moveInDate: sanitizeStr(payload.moveInDate, 40),
      message: sanitizeStr(payload.message, 500),
      status: 'new' as InquiryStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchBrokerInquiries(brokerId: string): Promise<BookingInquiry[]> {
  const path = 'inquiries';
  try {
    const q = query(collection(db, path), where('brokerId', '==', brokerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BookingInquiry, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentInquiries(studentId: string): Promise<BookingInquiry[]> {
  const path = 'inquiries';
  try {
    const q = query(collection(db, path), where('studentId', '==', studentId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BookingInquiry, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllInquiriesAdmin(): Promise<BookingInquiry[]> {
  const path = 'inquiries';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BookingInquiry, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateInquiryStatus(
  inquiryId: string,
  status: InquiryStatus,
): Promise<void> {
  const path = `inquiries/${inquiryId}`;
  try {
    await updateDoc(doc(db, 'inquiries', inquiryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInquiryAdmin(inquiryId: string): Promise<void> {
  const path = `inquiries/${inquiryId}`;
  try {
    await deleteDoc(doc(db, 'inquiries', inquiryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSubscriptionRequest(
  userId: string,
  payload: {
    brokerName: string;
    contactPhone: string;
    requestType: SubRequestType;
    paymentMethod: PaymentMethod;
    transferReference: string;
    receiptImageUrl?: string;
    targetListingId?: string;
    targetListingTitle?: string;
  },
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
): Promise<string> {
  const ref = doc(collection(db, 'subscriptionRequests'));
  const path = `subscriptionRequests/${ref.id}`;
  const isBoost = payload.requestType === 'featured_boost';
  const rawReceipt = (payload.receiptImageUrl || '').trim();
  const safeReceipt =
    rawReceipt.length <= 260000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(rawReceipt)
      ? rawReceipt
      : '';
  try {
    await setDoc(ref, {
      userId,
      brokerName: sanitizeStr(payload.brokerName, 80),
      contactPhone: sanitizeStr(payload.contactPhone, 20),
      requestType: payload.requestType,
      amountEgp: getRequestPriceFromSettings(payload.requestType, settings),
      paymentMethod: payload.paymentMethod,
      transferReference: sanitizeStr(payload.transferReference, 60),
      receiptImageUrl: safeReceipt,
      targetListingId: isBoost ? sanitizeStr(payload.targetListingId || '', 128) : '',
      targetListingTitle: isBoost ? sanitizeStr(payload.targetListingTitle || '', 120) : '',
      status: 'pending' as SubRequestStatus,
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserSubscriptionRequests(
  userId: string,
): Promise<SubscriptionRequest[]> {
  const path = 'subscriptionRequests';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubscriptionRequest, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllSubscriptionRequestsAdmin(): Promise<SubscriptionRequest[]> {
  const path = 'subscriptionRequests';
  try {
    const q = query(collection(db, path), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SubscriptionRequest, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function processSubscriptionRequestAdmin(
  req: SubscriptionRequest,
  decision: 'approved' | 'rejected',
  adminNote: string,
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
): Promise<void> {
  const path = `subscriptionRequests/${req.id}`;
  try {
    const batch = writeBatch(db);
    const reqRef = doc(db, 'subscriptionRequests', req.id);
    batch.update(reqRef, {
      status: decision,
      adminNote: sanitizeStr(adminNote, 200),
      updatedAt: serverTimestamp(),
    });

    if (decision === 'approved') {
      if (req.requestType === 'plan_pro') {
        batch.update(doc(db, 'users', req.userId), {
          subscriptionPlan: 'pro',
          maxListings: settings.proMaxListings,
          featuredCredits: settings.proFeaturedCredits,
          isVerifiedBroker: settings.proVerifiedBadge,
          updatedAt: serverTimestamp(),
        });
      } else if (req.requestType === 'plan_agency') {
        batch.update(doc(db, 'users', req.userId), {
          subscriptionPlan: 'agency',
          maxListings: settings.agencyMaxListings,
          featuredCredits: settings.agencyFeaturedCredits,
          isVerifiedBroker: settings.agencyVerifiedBadge,
          updatedAt: serverTimestamp(),
        });
      } else if (req.requestType === 'featured_boost' && req.targetListingId) {
        batch.update(doc(db, 'listings', req.targetListingId), {
          isFeatured: true,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserFavorites(uid: string): Promise<string[]> {
  const path = `users/${uid}/favorites`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'favorites'), limit(50)));
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleUserFavorite(
  uid: string,
  listingId: string,
  currentlySaved: boolean,
): Promise<void> {
  const path = `users/${uid}/favorites/${listingId}`;
  try {
    const ref = doc(db, 'users', uid, 'favorites', listingId);
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        listingId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedInitialDamareesListings(
  adminUid: string,
  adminPhone = DEFAULT_PLATFORM_SETTINGS.paymentReceiverPhone,
): Promise<number> {
  const path = 'listings';
  const safePhone = PHONE_REGEX.test(adminPhone.trim())
    ? adminPhone.trim()
    : DEFAULT_PLATFORM_SETTINGS.paymentReceiverPhone;
  try {
    const batch = writeBatch(db);
    INITIAL_DAMAREES_TEMPLATES.forEach((tpl) => {
      const ref = doc(collection(db, 'listings'));
      batch.set(ref, {
        ...tpl,
        brokerName: 'إدارة سكن دماريس',
        brokerOffice: 'الإدارة المركزية',
        contactPhone: safePhone,
        ownerId: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return INITIAL_DAMAREES_TEMPLATES.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface PropertyRequestPayload {
  clientName: string;
  clientPhone: string;
  clientWhatsapp: string;
  clientEmail: string;
  clientCollegeOrJob: string;
  clientCity: string;
  dealType: DealType;
  unitType: UnitType;
  tenantGender: TenantGender;
  preferredArea: DamareesArea;
  maxBudgetEgp: number;
  roomsNeeded: number;
  moveInDate: string;
  requiredAmenities: AmenityKey[];
  notes: string;
}

export async function createPropertyRequest(
  userId: string,
  payload: PropertyRequestPayload,
): Promise<string> {
  const ref = doc(collection(db, 'propertyRequests'));
  const path = `propertyRequests/${ref.id}`;
  const cleanPhone = sanitizeStr(payload.clientPhone, 20);
  const cleanWhatsapp = sanitizeStr(payload.clientWhatsapp, 20) || cleanPhone;
  const cleanMoveIn = sanitizeStr(payload.moveInDate, 40) || 'فوراً';
  const safeDealType: DealType = payload.dealType === 'sale' ? 'sale' : 'rent';
  try {
    await setDoc(ref, {
      userId: userId || 'guest',
      clientName: sanitizeStr(payload.clientName, 80),
      clientPhone: cleanPhone,
      clientWhatsapp: cleanWhatsapp,
      clientEmail: sanitizeStr(payload.clientEmail, 120),
      clientCollegeOrJob: sanitizeStr(payload.clientCollegeOrJob, 100),
      clientCity: sanitizeStr(payload.clientCity, 80),
      dealType: safeDealType,
      unitType: payload.unitType,
      tenantGender: payload.tenantGender,
      preferredArea: payload.preferredArea,
      maxBudgetEgp: clampInt(payload.maxBudgetEgp, 200, 50000000),
      roomsNeeded: clampInt(payload.roomsNeeded, 1, 10),
      moveInDate: cleanMoveIn.length >= 2 ? cleanMoveIn : 'فوراً',
      requiredAmenities: sanitizeAmenities(payload.requiredAmenities),
      notes: sanitizeStr(payload.notes, 1000),
      status: 'pending' as PropertyRequestStatus,
      adminReply: '',
      matchedListingId: '',
      matchedListingTitle: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserPropertyRequests(userId: string): Promise<PropertyRequest[]> {
  const path = 'propertyRequests';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PropertyRequest, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllPropertyRequestsAdmin(): Promise<PropertyRequest[]> {
  const path = 'propertyRequests';
  try {
    const q = query(collection(db, path), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PropertyRequest, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function replyToPropertyRequestAdmin(
  requestId: string,
  payload: {
    status: PropertyRequestStatus;
    adminReply: string;
    matchedListingId: string;
    matchedListingTitle: string;
  },
): Promise<void> {
  const path = `propertyRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'propertyRequests', requestId), {
      status: payload.status,
      adminReply: sanitizeStr(payload.adminReply, 1000),
      matchedListingId: sanitizeStr(payload.matchedListingId, 128),
      matchedListingTitle: sanitizeStr(payload.matchedListingTitle, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePropertyRequestAdmin(requestId: string): Promise<void> {
  const path = `propertyRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'propertyRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
