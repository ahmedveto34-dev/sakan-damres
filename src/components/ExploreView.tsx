import { useMemo, useState } from 'react';
import { ArrowUpLeft, Bookmark, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import {
  AREA_LABELS,
  GENDER_LABELS,
  HERO_IMAGE,
  UNIT_TYPE_LABELS,
  formatEgp,
  type DamareesArea,
  type HousingListing,
  type TenantGender,
  type UnitType,
} from '../types/housing';
import { ListingCard } from './ListingCard';
import { SmartImage } from './SmartImage';

interface ExploreViewProps {
  listings: HousingListing[];
  maxFeaturedOnHome?: number;
  usingPreviewFallback: boolean;
  loading: boolean;
  isAdmin: boolean;
  seeding: boolean;
  favoriteIds: Set<string>;
  onSelectListing: (listing: HousingListing) => void;
  onToggleSave: (listing: HousingListing) => void;
  onOpenPricing: () => void;
  onOpenCustomRequest: () => void;
  onPublishClick: () => void;
  onSeedSampleListings: () => Promise<void>;
}

type SortMode = 'featured' | 'price_asc' | 'distance_asc';

export function ExploreView({
  listings,
  maxFeaturedOnHome = 6,
  usingPreviewFallback,
  loading,
  isAdmin,
  seeding,
  favoriteIds,
  onSelectListing,
  onToggleSave,
  onOpenPricing,
  onOpenCustomRequest,
  onPublishClick,
  onSeedSampleListings,
}: ExploreViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [unitType, setUnitType] = useState<UnitType | 'all'>('all');
  const [gender, setGender] = useState<TenantGender | 'all'>('all');
  const [area, setArea] = useState<DamareesArea | 'all'>('all');
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortMode>('featured');

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const result = listings.filter((item) => {
      if (savedOnly && !favoriteIds.has(item.id)) return false;
      if (unitType !== 'all' && item.unitType !== unitType) return false;
      if (gender !== 'all' && item.tenantGender !== gender) return false;
      if (area !== 'all' && item.area !== area) return false;
      if (maxPrice > 0 && item.priceEgp > maxPrice) return false;
      if (q) {
        const haystack =
          `${item.title} ${item.description} ${item.addressHint} ${AREA_LABELS[item.area]} ${item.brokerName} ${item.brokerOffice}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...result].sort((a, b) => a.priceEgp - b.priceEgp);
    }
    if (sortBy === 'distance_asc') {
      return [...result].sort((a, b) => a.distanceMinutes - b.distanceMinutes);
    }

    const byRecency = (a: HousingListing, b: HousingListing) => {
      const aSec = a.createdAt?.seconds ?? 0;
      const bSec = b.createdAt?.seconds ?? 0;
      if (aSec !== bSec) return bSec - aSec;
      return a.priceEgp - b.priceEgp;
    };

    const featured = result.filter((item) => item.isFeatured).sort(byRecency);
    const pinnedFeatured = featured.slice(0, Math.max(0, maxFeaturedOnHome));
    const pinnedIds = new Set(pinnedFeatured.map((item) => item.id));
    const remaining = result.filter((item) => !pinnedIds.has(item.id)).sort(byRecency);

    return [...pinnedFeatured, ...remaining];
  }, [
    listings,
    maxFeaturedOnHome,
    searchQuery,
    unitType,
    gender,
    area,
    maxPrice,
    savedOnly,
    favoriteIds,
    sortBy,
  ]);

  const stats = useMemo(() => {
    if (listings.length === 0) {
      return { total: 0, minPrice: 0, avgMinutes: 0, featuredCount: 0 };
    }
    const minPrice = Math.min(...listings.map((l) => l.priceEgp));
    const avgMinutes = Math.round(
      listings.reduce((acc, l) => acc + l.distanceMinutes, 0) / listings.length,
    );
    const featuredCount = listings.filter((l) => l.isFeatured).length;
    return { total: listings.length, minPrice, avgMinutes, featuredCount };
  }, [listings]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    unitType !== 'all' ||
    gender !== 'all' ||
    area !== 'all' ||
    maxPrice > 0 ||
    savedOnly;

  const resetFilters = () => {
    setSearchQuery('');
    setUnitType('all');
    setGender('all');
    setArea('all');
    setMaxPrice(0);
    setSavedOnly(false);
    setSortBy('featured');
  };

  const scrollToCatalog = () => {
    document.getElementById('listings-catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-10 sm:space-y-14 lg:space-y-16 pb-12 sm:pb-16">
      {/* Section 1: Luxury Architectural 2-Column Hero */}
      <section className="bg-[#0B1320] text-white border-b border-[#C69B4B]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch">
            {/* Hero Copy & Search */}
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5 sm:space-y-6">
              <div className="space-y-2.5 sm:space-y-3.5">
                <p className="text-xs font-semibold text-[#D9B56D] tracking-wide">
                  دماريس · محافظة المنيا · مصر
                </p>
                <h1 className="font-display text-2xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-white leading-[1.25]">
                  سكنك الجامعي في دماريس بمعايير راقية وتواصل مباشر
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                  منصة عقارية متخصصة لطلاب جامعة المنيا والعائلات في دماريس وكورنيش النيل، مع خدمة طلب سكن بمواصفاتك الخاصة تتولاها إدارة المنصة مباشرة.
                </p>
              </div>

              {/* Direct Search Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  scrollToCatalog();
                }}
                className="p-2 bg-white/5 border border-white/15 rounded-xl flex flex-col sm:flex-row items-stretch gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث باسم الشارع أو نوع السكن..."
                    className="w-full min-h-[44px] pr-10 pl-3 py-2.5 text-base sm:text-sm bg-white text-[#0B1320] placeholder:text-stone-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D9B56D]"
                  />
                </div>

                <select
                  aria-label="اختيار النطاق داخل دماريس"
                  value={area}
                  onChange={(e) => setArea(e.target.value as DamareesArea | 'all')}
                  className="min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-white text-[#0B1320] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D9B56D]"
                >
                  <option value="all">كل نطاقات دماريس</option>
                  {(Object.keys(AREA_LABELS) as DamareesArea[]).map((key) => (
                    <option key={key} value={key}>
                      {AREA_LABELS[key]}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 text-sm font-bold text-[#0B1320] bg-[#D9B56D] hover:bg-[#E5C787] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  تصفح الوحدات
                </button>
              </form>

              {/* Quick Actions */}
              <div className="flex items-center flex-wrap gap-x-4 gap-y-2 text-xs sm:text-sm text-slate-300">
                <button
                  type="button"
                  onClick={onOpenCustomRequest}
                  className="font-semibold text-[#E5C787] hover:text-white underline underline-offset-4 py-1 cursor-pointer"
                >
                  لم تجد سكنك؟ اطلب عقاراً بمواصفاتك الآن
                </button>
                <span aria-hidden="true" className="text-white/25">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setGender('female');
                    scrollToCatalog();
                  }}
                  className="hover:text-[#E5C787] py-1 transition-colors cursor-pointer"
                >
                  سكن طالبات
                </button>
                <span aria-hidden="true" className="text-white/25">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setGender('male');
                    scrollToCatalog();
                  }}
                  className="hover:text-[#E5C787] py-1 transition-colors cursor-pointer"
                >
                  سكن طلاب شباب
                </button>
              </div>
            </div>

            {/* Hero Architectural Photography */}
            <div className="lg:col-span-6">
              <div className="relative h-52 sm:h-72 lg:h-full lg:min-h-[350px] rounded-2xl overflow-hidden bg-slate-900 border border-[#C69B4B]/30">
                <SmartImage
                  src={HERO_IMAGE}
                  alt="عمارات سكنية حديثة على كورنيش النيل بمنطقة دماريس في المنيا"
                  fallbackTitle="سكن دماريس — المنيا"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1320]/90 via-[#0B1320]/45 to-transparent p-4 sm:p-6">
                  <p className="text-xs font-semibold text-[#E5C787] mb-0.5 sm:mb-1">
                    تغطية كاملة لمحيط جامعة المنيا
                  </p>
                  <p className="text-xs sm:text-base font-semibold text-white">
                    بوابة دماريس · كورنيش النيل · تقسيم دماريس · شارع الجامعة
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 2x2 (Mobile) / 4-Column (Laptop) KPI Strip */}
          <div className="mt-7 sm:mt-10 grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/10 border border-white/10 rounded-xl overflow-hidden tabular-nums">
            <div className="p-3.5 sm:p-5 bg-[#101929]">
              <div className="text-[11px] sm:text-xs text-slate-400 mb-1">الوحدات المتاحة الآن</div>
              <div className="font-display text-xl sm:text-2xl font-extrabold text-white">
                {stats.total} <span className="text-xs font-medium text-slate-400">وحدة</span>
              </div>
            </div>
            <div className="p-3.5 sm:p-5 bg-[#101929]">
              <div className="text-[11px] sm:text-xs text-slate-400 mb-1">أسعار شهرية تبدأ من</div>
              <div className="font-display text-xl sm:text-2xl font-extrabold text-[#E5C787]">
                {stats.minPrice > 0 ? formatEgp(stats.minPrice) : '—'}{' '}
                <span className="text-xs font-medium text-slate-400">ج.م</span>
              </div>
            </div>
            <div className="p-3.5 sm:p-5 bg-[#101929]">
              <div className="text-[11px] sm:text-xs text-slate-400 mb-1">متوسط المسافة للجامعة</div>
              <div className="font-display text-xl sm:text-2xl font-extrabold text-white">
                {stats.avgMinutes || 5}{' '}
                <span className="text-xs font-medium text-slate-400">دقائق مشياً</span>
              </div>
            </div>
            <div className="p-3.5 sm:p-5 bg-[#101929]">
              <div className="text-[11px] sm:text-xs text-slate-400 mb-1">الإعلانات المميزة</div>
              <div className="font-display text-xl sm:text-2xl font-extrabold text-white">
                {stats.featuredCount}{' '}
                <span className="text-xs font-medium text-slate-400">إعلان مميز</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Filterable Housing Catalog */}
      <section id="listings-catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-3xl font-extrabold text-[#0B1320]">
              الوحدات السكنية المتاحة في دماريس
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 mt-1 tabular-nums">
              عرض {filteredListings.length} من أصل {listings.length} وحدة متاحة للإيجار
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center sm:flex-wrap gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSavedOnly((prev) => !prev)}
              className={`col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                savedOnly
                  ? 'bg-[#0D3B2E] text-white border-[#0D3B2E]'
                  : 'bg-white text-stone-700 border-[#DDD7C9] hover:bg-[#FAF5EA]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${savedOnly ? 'fill-current' : ''}`} />
              المحفوظات ({favoriteIds.size})
            </button>

            <select
              aria-label="الحد الأقصى للإيجار الشهري"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="min-h-[42px] sm:min-h-[38px] px-3 py-2 text-sm bg-white border border-[#DDD7C9] rounded-lg text-stone-700 focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
            >
              <option value={0}>كل الميزانيات</option>
              <option value={1500}>حتى 1,500 ج.م</option>
              <option value={2500}>حتى 2,500 ج.م</option>
              <option value={4000}>حتى 4,000 ج.م</option>
              <option value={6000}>حتى 6,000 ج.م</option>
            </select>

            <select
              aria-label="ترتيب النتائج"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="min-h-[42px] sm:min-h-[38px] px-3 py-2 text-sm bg-white border border-[#DDD7C9] rounded-lg text-stone-700 focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
            >
              <option value="featured">المميزة أولاً</option>
              <option value="price_asc">الأقل سعراً</option>
              <option value="distance_asc">الأقرب لجامعة المنيا</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 bg-[#EFECE4] hover:bg-[#E5E0D5] rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                إعادة ضبط
              </button>
            )}
          </div>
        </div>

        {/* Interactive Segmented Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 pb-1">
          <div
            role="group"
            aria-label="تصفية حسب نوع الوحدة"
            className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-xl overflow-x-auto no-scrollbar w-full lg:w-auto"
          >
            <button
              type="button"
              onClick={() => setUnitType('all')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                unitType === 'all'
                  ? 'bg-[#0B1320] text-[#E5C787] font-semibold'
                  : 'text-stone-700 hover:text-[#0B1320]'
              }`}
            >
              جميع الوحدات
            </button>
            {(Object.keys(UNIT_TYPE_LABELS) as UnitType[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setUnitType(key)}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  unitType === key
                    ? 'bg-[#0B1320] text-[#E5C787] font-semibold'
                    : 'text-stone-700 hover:text-[#0B1320]'
                }`}
              >
                {UNIT_TYPE_LABELS[key]}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="تصفية حسب فئة السكن"
            className="flex items-center gap-1 p-1 bg-[#EFECE4] rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar"
          >
            <button
              type="button"
              onClick={() => setGender('all')}
              className={`flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gender === 'all'
                  ? 'bg-white text-[#0B1320] font-semibold shadow-xs'
                  : 'text-stone-700 hover:text-[#0B1320]'
              }`}
            >
              كل الفئات
            </button>
            {(Object.keys(GENDER_LABELS) as TenantGender[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setGender(key)}
                className={`flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  gender === key
                    ? 'bg-white text-[#0B1320] font-semibold shadow-xs'
                    : 'text-stone-700 hover:text-[#0B1320]'
                }`}
              >
                {GENDER_LABELS[key]}
              </button>
            ))}
          </div>
        </div>

        {/* Preview Notice if DB is empty */}
        {usingPreviewFallback && !loading && (
          <div className="bg-[#FAF5EA] border border-[#DFC793] rounded-xl px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#0B1320] leading-relaxed">
              تُعرض حالياً 6 نماذج استرشادية لمنطقة دماريس لحين نشر أول إعلان فعلي في قاعدة البيانات.
            </p>
            <div className="flex items-center flex-wrap gap-2 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void onSeedSampleListings()}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {seeding ? 'جارٍ الاعتماد...' : 'اعتماد النماذج في قاعدة البيانات'}
                </button>
              )}
              <button
                type="button"
                onClick={onPublishClick}
                className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#0B1320] bg-white border border-[#DDD7C9] hover:bg-stone-50 rounded-lg whitespace-nowrap cursor-pointer"
              >
                أضف أول إعلان
              </button>
            </div>
          </div>
        )}

        {/* Listings Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#EFECE4]" />
                <div className="p-4 sm:p-5 space-y-3">
                  <div className="h-3 bg-[#EFECE4] rounded w-1/2" />
                  <div className="h-5 bg-[#EFECE4] rounded w-5/6" />
                  <div className="h-3 bg-[#F3F1EC] rounded w-2/3" />
                  <div className="pt-4 border-t border-[#E5E0D5] flex justify-between">
                    <div className="h-6 bg-[#EFECE4] rounded w-24" />
                    <div className="h-8 bg-[#F3F1EC] rounded w-28" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="bg-white border border-[#E5E0D5] rounded-2xl p-8 sm:p-12 text-center">
            <SlidersHorizontal className="w-8 h-8 text-[#B3873B] mx-auto mb-3" />
            <h3 className="font-display text-lg font-bold text-[#0B1320] mb-1">
              لا توجد وحدات مطابقة لخيارات البحث الحالية
            </h3>
            <p className="text-sm text-stone-500 mb-6 max-w-md mx-auto leading-relaxed">
              يمكنك إعادة ضبط الفلاتر، أو إرسال طلب بمواصفاتك الدقيقة لتوفره لك إدارة المنصة مباشرة.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg cursor-pointer"
              >
                عرض جميع الوحدات
              </button>
              <button
                type="button"
                onClick={onOpenCustomRequest}
                className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-[#0B1320] bg-[#FAF5EA] border border-[#DFC793] hover:bg-[#F3E7CC] rounded-lg cursor-pointer"
              >
                اطلب عقاراً بمواصفاتك
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredListings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                isSaved={favoriteIds.has(listing.id)}
                onSelect={onSelectListing}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Luxury Dual-Path Banner (Custom Request + Broker Monetization) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#0D3B2E] text-white rounded-2xl p-6 sm:p-10 lg:p-12 border border-[#C69B4B]/30 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-7 space-y-2.5 sm:space-y-3">
            <p className="text-xs font-semibold text-[#E5C787] tracking-wide">
              خدمة التوفير الخاص وحلول السماسرة في دماريس
            </p>
            <h2 className="font-display text-xl sm:text-3xl font-extrabold leading-snug">
              تبحث عن سكن بمواصفات خاصة أو تملك وحدات ترغب بتأجيرها؟
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed max-w-2xl">
              قدّم طلبك بمواصفاتك الكاملة وستتولى إدارة سكن دماريس التوفير والرد عليك فوراً، أو انشر وحداتك كسمسار وميّزها في صدارة البحث.
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end gap-3">
            <button
              type="button"
              onClick={onOpenCustomRequest}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-[#0B1320] bg-[#D9B56D] hover:bg-[#E5C787] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              اطلب عقاراً بمواصفاتك
              <ArrowUpLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenPricing}
              className="min-h-[46px] inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              باقات السماسرة
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
