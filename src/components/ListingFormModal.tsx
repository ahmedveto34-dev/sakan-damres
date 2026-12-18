import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  AMENITY_LABELS,
  AREA_LABELS,
  DEFAULT_PLATFORM_SETTINGS,
  GENDER_LABELS,
  LISTING_IMAGE_PRESETS,
  PHONE_REGEX,
  UNIT_TYPE_LABELS,
  formatEgp,
  type AmenityKey,
  type DamareesArea,
  type HousingListing,
  type ListingStatus,
  type PlatformSettings,
  type TenantGender,
  type UnitType,
  type UserProfile,
} from '../types/housing';
import type { ListingFormPayload } from '../lib/housingService';
import { SmartImage } from './SmartImage';

interface ListingFormModalProps {
  initialListing?: HousingListing | null;
  userProfile: UserProfile | null;
  settings?: PlatformSettings;
  isAdmin?: boolean;
  onClose: () => void;
  onSave: (payload: ListingFormPayload, editingId?: string) => Promise<void>;
}

const ALL_AMENITIES = Object.keys(AMENITY_LABELS) as AmenityKey[];

export function ListingFormModal({
  initialListing,
  userProfile,
  settings = DEFAULT_PLATFORM_SETTINGS,
  isAdmin = false,
  onClose,
  onSave,
}: ListingFormModalProps) {
  const [title, setTitle] = useState(initialListing?.title || '');
  const [description, setDescription] = useState(initialListing?.description || '');
  const [unitType, setUnitType] = useState<UnitType>(initialListing?.unitType || 'apartment');
  const [tenantGender, setTenantGender] = useState<TenantGender>(
    initialListing?.tenantGender || 'male',
  );
  const [area, setArea] = useState<DamareesArea>(initialListing?.area || 'gate');
  const [addressHint, setAddressHint] = useState(initialListing?.addressHint || '');
  const [distanceMinutes, setDistanceMinutes] = useState(
    String(initialListing?.distanceMinutes ?? 5),
  );
  const [priceEgp, setPriceEgp] = useState(String(initialListing?.priceEgp ?? 2500));
  const [roomsCount, setRoomsCount] = useState(String(initialListing?.roomsCount ?? 2));
  const [bedsCount, setBedsCount] = useState(String(initialListing?.bedsCount ?? 3));
  const [floorNumber, setFloorNumber] = useState(String(initialListing?.floorNumber ?? 2));
  const [amenities, setAmenities] = useState<AmenityKey[]>(
    initialListing?.amenities || ['wifi', 'gas', 'furnished'],
  );
  const [imageUrl, setImageUrl] = useState<string>(
    initialListing?.imageUrl || LISTING_IMAGE_PRESETS[0].url,
  );
  const [brokerName, setBrokerName] = useState(
    initialListing?.brokerName || userProfile?.displayName || '',
  );
  const [brokerOffice, setBrokerOffice] = useState(
    initialListing?.brokerOffice || userProfile?.officeName || '',
  );
  const [contactPhone, setContactPhone] = useState(
    initialListing?.contactPhone || userProfile?.phone || '',
  );
  const [status, setStatus] = useState<ListingStatus>(initialListing?.status || 'available');
  const [isFeatured, setIsFeatured] = useState<boolean>(Boolean(initialListing?.isFeatured));
  const [isBrokerVerified, setIsBrokerVerified] = useState<boolean>(
    initialListing?.isBrokerVerified ?? Boolean(userProfile?.isVerifiedBroker),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleAmenity = (key: AmenityKey) => {
    setAmenities((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key].slice(0, 10),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (title.trim().length < 5) {
      setError('عنوان الإعلان يجب أن يكون 5 أحرف على الأقل.');
      return;
    }
    if (description.trim().length < 10) {
      setError('يرجى كتابة وصف واضح للوحدة (10 أحرف على الأقل).');
      return;
    }
    if (addressHint.trim().length < 3) {
      setError('يرجى كتابة علامة مميزة أو اسم الشارع في دماريس.');
      return;
    }
    const price = Math.round(Number(priceEgp));
    const minP = isAdmin ? 100 : settings.minPriceEgp;
    const maxP = isAdmin ? 100000 : settings.maxPriceEgp;
    if (Number.isNaN(price) || price < minP || price > maxP) {
      setError(
        `الإيجار الشهري يجب أن يكون بين ${formatEgp(minP)} و ${formatEgp(maxP)} جنيه مصري.`,
      );
      return;
    }
    if (!PHONE_REGEX.test(contactPhone.trim())) {
      setError('يرجى إدخال رقم تواصل صحيح (مثال: 01012345678).');
      return;
    }

    setSaving(true);
    try {
      const payload: ListingFormPayload = {
        title: title.trim(),
        description: description.trim(),
        unitType,
        tenantGender,
        area,
        addressHint: addressHint.trim(),
        distanceMinutes: Math.max(1, Math.min(60, Math.round(Number(distanceMinutes) || 5))),
        priceEgp: price,
        roomsCount: Math.max(1, Math.min(10, Math.round(Number(roomsCount) || 1))),
        bedsCount: Math.max(1, Math.min(16, Math.round(Number(bedsCount) || 1))),
        floorNumber: Math.max(0, Math.min(20, Math.round(Number(floorNumber) || 0))),
        amenities,
        imageUrl: imageUrl.trim() || LISTING_IMAGE_PRESETS[0].url,
        brokerName: brokerName.trim() || userProfile?.displayName || 'وسيط عقاري',
        brokerOffice: brokerOffice.trim(),
        contactPhone: contactPhone.trim(),
      };
      if (isAdmin) {
        payload.status = status;
        payload.isFeatured = isFeatured;
        payload.isBrokerVerified = isBrokerVerified;
      }
      await onSave(payload, initialListing?.id);
      onClose();
    } catch {
      setError('تعذر حفظ الإعلان. يرجى مراجعة الحقول والمحاولة مجدداً.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs p-0 sm:p-6 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="listing-form-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[94dvh] sm:max-h-[90dvh] bg-white rounded-t-2xl sm:rounded-2xl border border-[#E5E0D5] overflow-hidden shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E5E0D5] bg-white flex items-center justify-between gap-3">
          <h2 id="listing-form-title" className="font-display text-base sm:text-lg font-bold text-[#0B1320]">
            {initialListing ? 'تعديل بيانات الوحدة السكنية' : 'نشر إعلان سكن جديد في دماريس'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center text-slate-500 hover:text-[#0B1320] hover:bg-[#EFECE4] rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 pb-safe space-y-5">
          {/* Basic Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                عنوان الإعلان
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                required
                placeholder="مثال: شقة غرفتين مفروشة سوبر لوكس أمام بوابة دماريس"
                className="w-full px-3.5 py-2.5 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">نوع الوحدة</label>
              <select
                value={unitType}
                onChange={(e) => setUnitType(e.target.value as UnitType)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              >
                {(Object.keys(UNIT_TYPE_LABELS) as UnitType[]).map((key) => (
                  <option key={key} value={key}>
                    {UNIT_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">فئة السكن</label>
              <select
                value={tenantGender}
                onChange={(e) => setTenantGender(e.target.value as TenantGender)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              >
                {(Object.keys(GENDER_LABELS) as TenantGender[]).map((key) => (
                  <option key={key} value={key}>
                    {GENDER_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                النطاق داخل دماريس
              </label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value as DamareesArea)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              >
                {(Object.keys(AREA_LABELS) as DamareesArea[]).map((key) => (
                  <option key={key} value={key}>
                    {AREA_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                وصف الموقع / علامة مميزة
              </label>
              <input
                type="text"
                value={addressHint}
                onChange={(e) => setAddressHint(e.target.value)}
                maxLength={120}
                required
                placeholder="مثال: متفرع من شارع الجامعة بجوار المسجد"
                className="w-full px-3.5 py-2.5 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
          </div>

          {/* Numeric Specs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                الإيجار (ج.م)
              </label>
              <input
                type="number"
                min={isAdmin ? 100 : settings.minPriceEgp}
                max={isAdmin ? 100000 : settings.maxPriceEgp}
                value={priceEgp}
                onChange={(e) => setPriceEgp(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">الغرف</label>
              <input
                type="number"
                min={1}
                max={10}
                value={roomsCount}
                onChange={(e) => setRoomsCount(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">الأسرة</label>
              <input
                type="number"
                min={1}
                max={16}
                value={bedsCount}
                onChange={(e) => setBedsCount(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">الدور</label>
              <input
                type="number"
                min={0}
                max={20}
                value={floorNumber}
                onChange={(e) => setFloorNumber(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                دقائق للجامعة
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={distanceMinutes}
                onChange={(e) => setDistanceMinutes(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              تفاصيل وشروط السكن
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1500}
              required
              placeholder="اذكر تفاصيل الفرش، التأمين، الفواتير، والقرب من الكليات والمواصلات..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E] resize-none"
            />
          </div>

          {/* Amenities Selector */}
          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">المرافق المتوفرة</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ALL_AMENITIES.map((key) => {
                const active = amenities.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleAmenity(key)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#ECF3F0] border-[#0D3B2E] text-[#082920]'
                        : 'bg-white border-[#E5E0D5] text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span>{AMENITY_LABELS[key]}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[#0D3B2E]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Image Preset Picker */}
          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">
              اختر صورة معاينة للوحدة (أو الصق رابط صورة مباشر)
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-2.5">
              {LISTING_IMAGE_PRESETS.map((preset) => {
                const selected = imageUrl === preset.url;
                return (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setImageUrl(preset.url)}
                    title={preset.label}
                    className={`relative aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                      selected
                        ? 'border-[#0D3B2E] ring-2 ring-[#0D3B2E]/20'
                        : 'border-transparent hover:border-[#DDD7C9]'
                    }`}
                  >
                    <SmartImage
                      src={preset.url}
                      alt={preset.label}
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              dir="ltr"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              maxLength={300}
              className="w-full px-3 py-2 text-xs font-mono text-slate-600 bg-slate-50 border border-[#E5E0D5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
            />
          </div>

          {/* Broker Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#E5E0D5]">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                اسم المعلن / السمسار
              </label>
              <input
                type="text"
                value={brokerName}
                onChange={(e) => setBrokerName(e.target.value)}
                maxLength={80}
                required
                className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                اسم المكتب (اختياري)
              </label>
              <input
                type="text"
                value={brokerOffice}
                onChange={(e) => setBrokerOffice(e.target.value)}
                maxLength={80}
                placeholder="مكتب النيل للعقارات"
                className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                رقم الهاتف / واتساب
              </label>
              <input
                type="tel"
                dir="ltr"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                maxLength={20}
                required
                placeholder="010XXXXXXXX"
                className="w-full px-3 py-2 text-sm border border-[#DDD7C9] rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
              />
            </div>
          </div>

          {/* Admin Full Control Options */}
          {isAdmin && (
            <div className="p-4 rounded-xl bg-[#FAF5EA] border border-[#DFC793] space-y-3">
              <div className="text-xs font-bold text-[#8A611C]">
                تحكم الإدارة المباشر في حالة وظهور الإعلان
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                    حالة النشر
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ListingStatus)}
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                  >
                    <option value="available">متاح للإيجار (ظاهر للجمهور)</option>
                    <option value="paused">موقوف مؤقتاً (مخفي)</option>
                    <option value="rented">تم التأجير</option>
                  </select>
                </div>

                <label className="flex items-center gap-2.5 pt-4 sm:pt-5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="w-4 h-4 accent-[#0D3B2E] rounded cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-[#0B1320]">
                    تمييز الإعلان في الصدارة
                  </span>
                </label>

                <label className="flex items-center gap-2.5 pt-1 sm:pt-5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isBrokerVerified}
                    onChange={(e) => setIsBrokerVerified(e.target.checked)}
                    className="w-4 h-4 accent-[#0D3B2E] rounded cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-[#0B1320]">
                    توثيق الإعلان (سمسار موثّق)
                  </span>
                </label>
              </div>
            </div>
          )}

          {error && (
            <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-[#0B1320] rounded-lg hover:bg-[#EFECE4] transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving
                ? 'جارٍ الحفظ...'
                : initialListing
                  ? 'حفظ التعديلات'
                  : 'نشر الإعلان الآن'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
