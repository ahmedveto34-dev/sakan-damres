import { Bookmark, Camera, CheckCircle2, MapPin } from 'lucide-react';
import {
  AMENITY_LABELS,
  AREA_LABELS,
  GENDER_LABELS,
  UNIT_TYPE_LABELS,
  formatEgp,
  getListingAllImages,
  type HousingListing,
} from '../types/housing';
import { SmartImage } from './SmartImage';

interface ListingCardProps {
  listing: HousingListing;
  isSaved: boolean;
  onSelect: (listing: HousingListing) => void;
  onToggleSave: (listing: HousingListing) => void;
}

export function ListingCard({
  listing,
  isSaved,
  onSelect,
  onToggleSave,
}: ListingCardProps) {
  const topAmenities = listing.amenities.slice(0, 2).map((a) => AMENITY_LABELS[a]);
  const totalImages = getListingAllImages(listing).length;

  return (
    <article
      className={`group bg-white rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 flex flex-col ${
        listing.isFeatured
          ? 'border border-[#C69B4B] shadow-sm hover:shadow-md'
          : 'border border-[#E5E0D5] hover:border-[#C69B4B]/60 hover:shadow-sm'
      }`}
    >
      {/* Image Frame (4:3 uniform aspect) */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFECE4]">
        <button
          type="button"
          onClick={() => onSelect(listing)}
          className="block w-full h-full text-right cursor-pointer focus-visible:outline-none"
          aria-label={`عرض تفاصيل ${listing.title}`}
        >
          <SmartImage
            src={listing.imageUrl}
            alt={listing.title}
            fallbackTitle={listing.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          {totalImages > 1 && (
            <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0B1320]/75 text-white text-[11px] font-semibold tabular-nums backdrop-blur-xs">
              <Camera className="w-3 h-3 text-[#E5C787]" />
              {totalImages} صور
            </span>
          )}
          {listing.isFeatured && (
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0B1320]/85 via-[#0B1320]/40 to-transparent flex items-end justify-between px-4 pb-2.5">
              <span className="text-xs font-bold text-[#E5C787] tracking-wide">
                إعلان مميز
              </span>
              <span className="text-xs text-white/90 tabular-nums">
                {listing.distanceMinutes} دقائق للجامعة
              </span>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(listing);
          }}
          aria-label={isSaved ? 'إزالة من المحفوظات' : 'حفظ الوحدة'}
          className={`absolute top-2.5 left-2.5 w-11 h-11 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D3B2E] shadow-xs ${
            isSaved
              ? 'bg-[#0D3B2E] text-[#E5C787]'
              : 'bg-white/95 text-[#0B1320] hover:bg-white'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Card Body — Zero-Pill Clean Typographic Metadata */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Quiet 1-line unboxed kicker */}
        <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1.5 sm:mb-2 truncate">
          <span className="font-semibold text-[#0D3B2E]">
            {UNIT_TYPE_LABELS[listing.unitType]}
          </span>
          <span aria-hidden="true">·</span>
          <span>{GENDER_LABELS[listing.tenantGender]}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{AREA_LABELS[listing.area]}</span>
        </div>

        {/* Title */}
        <button
          type="button"
          onClick={() => onSelect(listing)}
          className="text-right cursor-pointer focus-visible:outline-none group/title"
        >
          <h3 className="font-display text-base sm:text-[1.05rem] font-bold text-[#0B1320] group-hover/title:text-[#0D3B2E] transition-colors line-clamp-2 leading-snug mb-2">
            {listing.title}
          </h3>
        </button>

        {/* Address & Distance */}
        <p className="text-xs text-stone-500 flex items-center gap-1.5 mb-2.5 sm:mb-3 truncate">
          <MapPin className="w-3.5 h-3.5 text-[#B3873B] shrink-0" />
          <span className="truncate">{listing.addressHint}</span>
        </p>

        {/* Unboxed specs line */}
        <div className="text-xs text-stone-600 flex items-center flex-wrap gap-x-2 gap-y-1 mb-4 tabular-nums">
          <span>{listing.roomsCount} غرف</span>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <span>{listing.bedsCount} سرير</span>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <span>الدور {listing.floorNumber === 0 ? 'الأرضي' : listing.floorNumber}</span>
          <span aria-hidden="true" className="text-stone-300">·</span>
          <span>{listing.distanceMinutes} د للجامعة</span>
          {topAmenities.length > 0 && (
            <>
              <span aria-hidden="true" className="text-stone-300">·</span>
              <span className="text-stone-500">{topAmenities.join('، ')}</span>
            </>
          )}
        </div>

        {/* Footer Baseline: Price & Broker */}
        <div className="mt-auto pt-3.5 border-t border-[#E5E0D5] flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1 flex-wrap">
              <span className="font-display text-lg sm:text-xl font-extrabold text-[#0B1320] tabular-nums">
                {formatEgp(listing.priceEgp)}
              </span>
              <span className="text-[11px] sm:text-xs font-medium text-stone-500">ج.م / شهرياً</span>
            </div>
            <div className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
              <span className="truncate max-w-[140px] sm:max-w-[160px]">إدارة سكن دماريس</span>
              {listing.isBrokerVerified && (
                <CheckCircle2
                  className="w-3.5 h-3.5 text-[#B3873B] shrink-0"
                  aria-label="وحدة موثّقة من الإدارة"
                />
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelect(listing)}
            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#0D3B2E] bg-[#ECF3F0] hover:bg-[#0D3B2E] hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            التفاصيل والتواصل
          </button>
        </div>
      </div>
    </article>
  );
}
