import type { Timestamp } from 'firebase/firestore';

export type UnitType = 'apartment' | 'room' | 'bed' | 'studio';
export type DealType = 'rent' | 'sale';
export type TenantGender = 'male' | 'female' | 'family';
export type DamareesArea = 'gate' | 'corniche' | 'taqseem' | 'university_st' | 'akhssas';
export type AmenityKey =
  | 'wifi'
  | 'ac'
  | 'gas'
  | 'elevator'
  | 'furnished'
  | 'washing_machine'
  | 'balcony'
  | 'water_heater';
export type ListingStatus = 'available' | 'rented' | 'paused';
export type AccountType = 'student' | 'broker';
export type SubscriptionPlan = 'free' | 'pro' | 'agency';
export type SubRequestType = 'plan_pro' | 'plan_agency' | 'featured_boost';
export type PaymentMethod = 'vodafone_cash' | 'instapay';
export type SubRequestStatus = 'pending' | 'approved' | 'rejected';
export type InquiryStatus = 'new' | 'contacted' | 'closed';
export type PropertyRequestStatus = 'pending' | 'searching' | 'fulfilled' | 'closed';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  whatsapp: string;
  accountType: AccountType;
  officeName: string;
  subscriptionPlan: SubscriptionPlan;
  maxListings: number;
  featuredCredits: number;
  isVerifiedBroker: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface HousingListing {
  id: string;
  ownerId: string;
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
  isFeatured: boolean;
  isBrokerVerified: boolean;
  status: ListingStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  isPreviewSample?: boolean;
}

export interface BookingInquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  brokerId: string;
  studentId: string;
  studentName: string;
  studentPhone: string;
  moveInDate: string;
  message: string;
  status: InquiryStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SubscriptionRequest {
  id: string;
  userId: string;
  brokerName: string;
  contactPhone: string;
  requestType: SubRequestType;
  amountEgp: number;
  paymentMethod: PaymentMethod;
  transferReference: string;
  receiptImageUrl?: string;
  targetListingId: string;
  targetListingTitle: string;
  status: SubRequestStatus;
  adminNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PropertyRequest {
  id: string;
  userId: string;
  clientName: string;
  clientPhone: string;
  clientWhatsapp: string;
  clientEmail: string;
  clientCollegeOrJob: string;
  clientCity: string;
  dealType?: DealType;
  unitType: UnitType;
  tenantGender: TenantGender;
  preferredArea: DamareesArea;
  maxBudgetEgp: number;
  roomsNeeded: number;
  moveInDate: string;
  requiredAmenities: AmenityKey[];
  notes: string;
  status: PropertyRequestStatus;
  adminReply: string;
  matchedListingId: string;
  matchedListingTitle: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const ADMIN_BOOTSTRAP_EMAIL = 'ahmedveto34@gmail.com';
export const PAYMENT_RECEIVER_PHONE = '01124423660';
export const PROTECTED_PAGES_PIN = '2008';
export const PHONE_REGEX = /^[0-9+\s-]{8,20}$/;

export const UNIT_TYPE_LABELS: Record<UnitType, string> = {
  apartment: 'شقة مفروشة',
  room: 'غرفة مستقلة',
  bed: 'سرير مشترك',
  studio: 'استوديو خاص',
};

export const DEAL_TYPE_LABELS: Record<DealType, string> = {
  rent: 'إيجار',
  sale: 'تمليك',
};

export const GENDER_LABELS: Record<TenantGender, string> = {
  male: 'طلاب شباب',
  female: 'طالبات',
  family: 'عائلات',
};

export const AREA_LABELS: Record<DamareesArea, string> = {
  gate: 'أمام بوابة دماريس',
  corniche: 'كورنيش دماريس',
  taqseem: 'تقسيم دماريس',
  university_st: 'شارع الجامعة',
  akhssas: 'امتداد الأخصاص',
};

export const AMENITY_LABELS: Record<AmenityKey, string> = {
  wifi: 'إنترنت فايبر',
  ac: 'تكييف',
  gas: 'غاز طبيعي',
  elevator: 'أسانسير',
  furnished: 'مفروش بالكامل',
  washing_machine: 'غسالة أوتوماتيك',
  balcony: 'بلكونة بحري',
  water_heater: 'سخان مياه',
};

export const STATUS_LABELS: Record<ListingStatus, string> = {
  available: 'متاح للإيجار',
  rented: 'تم التأجير',
  paused: 'موقوف مؤقتاً',
};

export const PLAN_LABELS: Record<SubscriptionPlan, string> = {
  free: 'الباقة المجانية',
  pro: 'السمسار المحترف',
  agency: 'المكتب العقاري',
};

export interface PlatformSettings {
  freePlanName: string;
  freeMaxListings: number;
  proPlanName: string;
  proPriceEgp: number;
  proMaxListings: number;
  proFeaturedCredits: number;
  proVerifiedBadge: boolean;
  proEnabled: boolean;
  agencyPlanName: string;
  agencyPriceEgp: number;
  agencyMaxListings: number;
  agencyFeaturedCredits: number;
  agencyVerifiedBadge: boolean;
  agencyEnabled: boolean;
  featuredBoostEnabled: boolean;
  featuredBoostPriceEgp: number;
  featuredDurationDays: number;
  maxFeaturedOnHome: number;
  paymentReceiverPhone: string;
  vodafoneCashEnabled: boolean;
  instapayEnabled: boolean;
  requirePaymentProof: boolean;
  allowBrokerPublishing: boolean;
  defaultListingStatus: 'available' | 'paused';
  minPriceEgp: number;
  maxPriceEgp: number;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  freePlanName: 'الباقة المجانية',
  freeMaxListings: 2,
  proPlanName: 'باقة السمسار المحترف',
  proPriceEgp: 250,
  proMaxListings: 15,
  proFeaturedCredits: 3,
  proVerifiedBadge: true,
  proEnabled: true,
  agencyPlanName: 'باقة المكتب العقاري',
  agencyPriceEgp: 550,
  agencyMaxListings: 100,
  agencyFeaturedCredits: 10,
  agencyVerifiedBadge: true,
  agencyEnabled: true,
  featuredBoostEnabled: true,
  featuredBoostPriceEgp: 75,
  featuredDurationDays: 14,
  maxFeaturedOnHome: 6,
  paymentReceiverPhone: '01124423660',
  vodafoneCashEnabled: true,
  instapayEnabled: true,
  requirePaymentProof: true,
  allowBrokerPublishing: true,
  defaultListingStatus: 'available',
  minPriceEgp: 200,
  maxPriceEgp: 50000,
};

export function getRequestPriceFromSettings(
  requestType: SubRequestType,
  settings: PlatformSettings,
): number {
  if (requestType === 'plan_pro') return settings.proPriceEgp;
  if (requestType === 'plan_agency') return settings.agencyPriceEgp;
  return settings.featuredBoostPriceEgp;
}

export function getRequestLabelFromSettings(
  requestType: SubRequestType,
  settings: PlatformSettings,
): string {
  if (requestType === 'plan_pro') return `${settings.proPlanName} (شهري)`;
  if (requestType === 'plan_agency') return `${settings.agencyPlanName} (شهري)`;
  return `تمييز إعلان لمدة ${settings.featuredDurationDays} يوماً`;
}

export const SUB_REQUEST_LABELS: Record<SubRequestType, string> = {
  plan_pro: 'باقة السمسار المحترف (شهري)',
  plan_agency: 'باقة المكتب العقاري (شهري)',
  featured_boost: 'تمييز إعلان لمدة 14 يوماً',
};

export const SUB_REQUEST_PRICES: Record<SubRequestType, number> = {
  plan_pro: 250,
  plan_agency: 550,
  featured_boost: 75,
};

export const PROPERTY_REQUEST_STATUS_LABELS: Record<PropertyRequestStatus, string> = {
  pending: 'طلب جديد قيد المراجعة',
  searching: 'جاري توفير العقار',
  fulfilled: 'تم التوفير والرد من الإدارة',
  closed: 'مكتمل ومؤرشف',
};

export const HERO_IMAGE = '/src/assets/images/hero_damarees_building_1797102198133.jpg';

export const LISTING_IMAGE_PRESETS = [
  {
    label: 'صالة شقة مفروشة حديثة',
    url: '/src/assets/images/apt_furnished_living_1797102200836.jpg',
  },
  {
    label: 'غرفة طالب سنجل مع مكتب دراسة',
    url: '/src/assets/images/room_student_single_1797102201630.jpg',
  },
  {
    label: 'استوديو بمطبخ مفتوح',
    url: '/src/assets/images/studio_corniche_suite_1797102201326.jpg',
  },
  {
    label: 'غرفة طالبات ثنائية مشرقة',
    url: '/src/assets/images/apt_shared_girls_1797102201472.jpg',
  },
  {
    label: 'شقة عائلية واسعة ببلكونة',
    url: '/src/assets/images/apt_family_balcony_1797102201842.jpg',
  },
  {
    label: 'برج سكني على كورنيش دماريس',
    url: '/src/assets/images/hero_damarees_building_1797102198133.jpg',
  },
] as const;

export const INITIAL_DAMAREES_TEMPLATES: Omit<
  HousingListing,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
>[] = [
  {
    title: 'شقة 3 غرف سوبر لوكس أمام بوابة دماريس',
    description:
      'شقة مفروشة بالكامل ومجهزة لطلاب جامعة المنيا على بعد 3 دقائق مشياً من بوابة دماريس. تضم صالة مريحة، مطبخ بالغاز الطبيعي، تكييف، وإنترنت سريع داخل عمارة هادئة بها أسانسير.',
    unitType: 'apartment',
    tenantGender: 'male',
    area: 'gate',
    addressHint: 'بالقرب من بوابة دماريس الرئيسية',
    distanceMinutes: 3,
    priceEgp: 4200,
    roomsCount: 3,
    bedsCount: 6,
    floorNumber: 3,
    amenities: ['wifi', 'ac', 'gas', 'elevator', 'furnished', 'washing_machine', 'balcony'],
    imageUrl: LISTING_IMAGE_PRESETS[0].url,
    brokerName: 'محمود علي',
    brokerOffice: 'مكتب دماريس للإسكان',
    contactPhone: '01000001111',
    isFeatured: true,
    isBrokerVerified: true,
    status: 'available',
  },
  {
    title: 'غرفة ثنائية لطالبات الكليات الطبية بتقسيم دماريس',
    description:
      'غرفة مزدوجة مضيئة داخل شقة طالبات هادئة وآمنة بتقسيم دماريس، مجهزة بسريرين ومكتبين للمذاكرة ودولابين. قريبة من كليتي الطب والصيدلة مع عداد مستقل وإنترنت مستقر.',
    unitType: 'room',
    tenantGender: 'female',
    area: 'taqseem',
    addressHint: 'تقسيم دماريس الهادئ — قرب كلية الصيدلة',
    distanceMinutes: 5,
    priceEgp: 1950,
    roomsCount: 1,
    bedsCount: 2,
    floorNumber: 2,
    amenities: ['wifi', 'gas', 'furnished', 'washing_machine', 'water_heater'],
    imageUrl: LISTING_IMAGE_PRESETS[3].url,
    brokerName: 'هبة حسن',
    brokerOffice: 'سكن أمان للطالبات',
    contactPhone: '01100002222',
    isFeatured: true,
    isBrokerVerified: true,
    status: 'available',
  },
  {
    title: 'استوديو خاص مكيف بإطلالة على كورنيش دماريس',
    description:
      'استوديو مستقل بتشطيب حديث مثالي لطلاب الدراسات العليا أو الباحثين عن الخصوصية التامة. يضم مطبخاً مجهزاً بالكامل، غسالة أوتوماتيك، تكييف، ومكتب دراسة بإضاءة طبيعية.',
    unitType: 'studio',
    tenantGender: 'male',
    area: 'corniche',
    addressHint: 'كورنيش النيل بدماريس — الدور الخامس',
    distanceMinutes: 7,
    priceEgp: 3100,
    roomsCount: 1,
    bedsCount: 1,
    floorNumber: 5,
    amenities: ['wifi', 'ac', 'elevator', 'furnished', 'washing_machine', 'water_heater'],
    imageUrl: LISTING_IMAGE_PRESETS[2].url,
    brokerName: 'كريم إبراهيم',
    brokerOffice: 'الرواد للوساطة العقارية',
    contactPhone: '01200003333',
    isFeatured: true,
    isBrokerVerified: true,
    status: 'available',
  },
  {
    title: 'غرفة سنجل مستقلة بمكتب مذاكرة بشارع الجامعة',
    description:
      'غرفة فردية مرتبة وجيدة التهوية في شقة طلابية بشارع الجامعة، مجهزة بسرير ومكتب دراسة وإضاءة مريحة وإنترنت منزلي، وعلى مسافة 4 دقائق سيراً من الحرم الجامعي.',
    unitType: 'room',
    tenantGender: 'male',
    area: 'university_st',
    addressHint: 'شارع الجامعة — أمام مجمع الخدمات الطلابية',
    distanceMinutes: 4,
    priceEgp: 1450,
    roomsCount: 1,
    bedsCount: 1,
    floorNumber: 4,
    amenities: ['wifi', 'gas', 'furnished', 'water_heater'],
    imageUrl: LISTING_IMAGE_PRESETS[1].url,
    brokerName: 'سيد منصور',
    brokerOffice: 'وساطة دماريس السكنية',
    contactPhone: '01000004444',
    isFeatured: false,
    isBrokerVerified: false,
    status: 'available',
  },
  {
    title: 'شقة عائلية 3 غرف وبلكونة بحري بامتداد الأخصاص',
    description:
      'شقة واسعة تشطيب حديث تناسب العائلات أو أعضاء هيئة التدريس بجامعة المنيا. صالة استقبال واسعة تفتح على بلكونة مشمسة تطل على شارع هادئ، مع غاز طبيعي وأسانسير.',
    unitType: 'apartment',
    tenantGender: 'family',
    area: 'akhssas',
    addressHint: 'امتداد الأخصاص القريب من دماريس',
    distanceMinutes: 9,
    priceEgp: 5400,
    roomsCount: 3,
    bedsCount: 4,
    floorNumber: 2,
    amenities: ['ac', 'gas', 'elevator', 'furnished', 'balcony', 'water_heater'],
    imageUrl: LISTING_IMAGE_PRESETS[4].url,
    brokerName: 'طارق فؤاد',
    brokerOffice: 'دار المنيا للعقارات',
    contactPhone: '01500005555',
    isFeatured: false,
    isBrokerVerified: true,
    status: 'available',
  },
  {
    title: 'سرير في غرفة ثنائية اقتصادية للطالبات قرب البوابة',
    description:
      'سرير متاح في غرفة ثنائية هادئة ومنظمة بشقة طالبات قريبة جداً من بوابة دماريس. الإيجار يشمل الإنترنت والغاز، مع غسالة أوتوماتيك وسخان مياه.',
    unitType: 'bed',
    tenantGender: 'female',
    area: 'gate',
    addressHint: 'متفرع من شارع بوابة دماريس',
    distanceMinutes: 4,
    priceEgp: 950,
    roomsCount: 1,
    bedsCount: 2,
    floorNumber: 1,
    amenities: ['wifi', 'gas', 'furnished', 'washing_machine', 'water_heater'],
    imageUrl: LISTING_IMAGE_PRESETS[3].url,
    brokerName: 'هبة حسن',
    brokerOffice: 'سكن أمان للطالبات',
    contactPhone: '01100002222',
    isFeatured: false,
    isBrokerVerified: true,
    status: 'available',
  },
];

export function formatEgp(amount: number): string {
  return new Intl.NumberFormat('ar-EG').format(Math.round(amount));
}

export function cleanPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.startsWith('01') && digits.length === 11) {
    return `2${digits}`;
  }
  if (digits.startsWith('20')) {
    return digits;
  }
  return digits;
}

export function sanitizeStr(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function formatRequestDateTime(
  ts?: Timestamp | { seconds?: number; toDate?: () => Date } | null,
): string {
  if (!ts) return '';
  let date: Date | null = null;
  if (typeof (ts as Timestamp).toDate === 'function') {
    date = (ts as Timestamp).toDate();
  } else if (typeof ts.seconds === 'number') {
    date = new Date(ts.seconds * 1000);
  }
  if (!date || Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Cairo',
    }).format(date);
  } catch {
    return date.toLocaleString('ar-EG');
  }
}

export function getListingAllImages(
  listing: Pick<HousingListing, 'imageUrl' | 'galleryImages'>,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const add = (url?: string) => {
    const trimmed = (url || '').trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    result.push(trimmed);
  };
  add(listing.imageUrl);
  if (Array.isArray(listing.galleryImages)) {
    listing.galleryImages.forEach(add);
  }
  return result;
}

