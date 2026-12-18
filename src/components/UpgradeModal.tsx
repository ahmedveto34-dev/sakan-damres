import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, CreditCard, ImageIcon, Trash2, Upload, X } from 'lucide-react';
import {
  PHONE_REGEX,
  formatEgp,
  getRequestLabelFromSettings,
  getRequestPriceFromSettings,
  type HousingListing,
  type PaymentMethod,
  type PlatformSettings,
  type SubRequestType,
  type UserProfile,
} from '../types/housing';

interface UpgradeModalProps {
  settings: PlatformSettings;
  requestType: SubRequestType;
  targetListing?: HousingListing | null;
  brokerListings: HousingListing[];
  userProfile: UserProfile | null;
  onClose: () => void;
  onSubmit: (payload: {
    brokerName: string;
    contactPhone: string;
    requestType: SubRequestType;
    paymentMethod: PaymentMethod;
    transferReference: string;
    receiptImageUrl?: string;
    targetListingId?: string;
    targetListingTitle?: string;
  }) => Promise<void>;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_DATA_URL_CHARS = 240000;

async function compressReceiptImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP فقط.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى 8 ميجابايت).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
      el.src = objectUrl;
    });

    const attempts: Array<{ maxDim: number; quality: number }> = [
      { maxDim: 760, quality: 0.7 },
      { maxDim: 600, quality: 0.55 },
      { maxDim: 460, quality: 0.45 },
    ];

    for (const attempt of attempts) {
      const scale = Math.min(1, attempt.maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('تعذر معالجة الصورة في المتصفح.');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= MAX_DATA_URL_CHARS) {
        return dataUrl;
      }
    }

    throw new Error('تعذر ضغط الصورة للحد المسموح. يرجى اختيار صورة أصغر.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function UpgradeModal({
  settings,
  requestType,
  targetListing,
  brokerListings,
  userProfile,
  onClose,
  onSubmit,
}: UpgradeModalProps) {
  const [selectedListingId, setSelectedListingId] = useState(
    targetListing?.id || brokerListings[0]?.id || '',
  );

  useEffect(() => {
    if (!selectedListingId && brokerListings.length > 0) {
      setSelectedListingId(targetListing?.id || brokerListings[0].id);
    }
  }, [brokerListings, selectedListingId, targetListing]);
  const [brokerName, setBrokerName] = useState(userProfile?.displayName || '');
  const [contactPhone, setContactPhone] = useState(userProfile?.phone || '');
  const defaultMethod: PaymentMethod = settings.vodafoneCashEnabled
    ? 'vodafone_cash'
    : 'instapay';
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultMethod);
  const [transferReference, setTransferReference] = useState('');
  const [receiptImageUrl, setReceiptImageUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(settings.paymentReceiverPhone);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingImage(true);
    try {
      const compressed = await compressReceiptImage(file);
      setReceiptImageUrl(compressed);
      setReceiptFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر رفع صورة الإيصال.');
      setReceiptImageUrl('');
      setReceiptFileName('');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const amount = getRequestPriceFromSettings(requestType, settings);
  const requestLabel = getRequestLabelFromSettings(requestType, settings);
  const isBoost = requestType === 'featured_boost';
  const chosenListing =
    targetListing || brokerListings.find((l) => l.id === selectedListingId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isBoost && !chosenListing) {
      setError('يجب اختيار إعلان منشور أولاً لطلب تمييزه.');
      return;
    }
    if (brokerName.trim().length < 2) {
      setError('يرجى إدخال الاسم بالكامل.');
      return;
    }
    if (!PHONE_REGEX.test(contactPhone.trim())) {
      setError('يرجى إدخال رقم هاتف مصري صحيح.');
      return;
    }
    if (settings.requirePaymentProof && transferReference.trim().length < 4 && !receiptImageUrl) {
      setError('يرجى إدخال الرقم المحوّل منه / مرجع التحويل أو رفع صورة إيصال الدفع.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        brokerName: brokerName.trim(),
        contactPhone: contactPhone.trim(),
        requestType,
        paymentMethod,
        transferReference: transferReference.trim(),
        receiptImageUrl,
        targetListingId: isBoost ? chosenListing?.id : '',
        targetListingTitle: isBoost ? chosenListing?.title : '',
      });
      setDone(true);
    } catch {
      setError('تعذر تسجيل طلب الترقية حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs p-0 sm:p-6 flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[94dvh] sm:max-h-[90dvh] bg-white rounded-t-2xl sm:rounded-2xl border border-[#E5E0D5] overflow-hidden shadow-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E5E0D5] bg-white flex items-center justify-between gap-3">
          <h2 id="upgrade-modal-title" className="font-display text-base sm:text-lg font-bold text-[#0B1320]">
            تأكيد طلب الترقية والدفع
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

        <div className="flex-1 p-4 sm:p-6 overflow-y-auto pb-safe">
          {done ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#ECF3F0] text-[#0D3B2E] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0B1320]">
                تم استلام طلبك بنجاح
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                طلبك لـ <span className="font-semibold text-[#0B1320]">{requestLabel}</span> بقيمة{' '}
                <span className="font-semibold tabular-nums">{formatEgp(amount)} ج.م</span> قيد المراجعة من إدارة سكن دماريس وسيتم التفعيل فور التحقق من إثبات التحويل.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-lg transition-colors cursor-pointer"
              >
                متابعة في لوحة السمسار
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Summary Strip */}
              <div className="p-4 rounded-xl bg-slate-50 border border-[#E5E0D5] flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">الخدمة المختارة</div>
                  <div className="text-sm font-bold text-[#0B1320] mt-0.5">{requestLabel}</div>
                </div>
                <div className="text-left shrink-0">
                  <div className="font-display text-2xl font-extrabold text-[#0D3B2E] tabular-nums">
                    {formatEgp(amount)}
                  </div>
                  <div className="text-xs text-slate-500">جنيه مصري</div>
                </div>
              </div>

              {/* Target listing picker if featured_boost */}
              {isBoost && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    اختر الإعلان المراد تمييزه
                  </label>
                  {brokerListings.length === 0 ? (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                      لا توجد إعلانات منشورة في حسابك بعد. انشر إعلانك أولاً ثم اطلب تمييزه.
                    </p>
                  ) : (
                    <select
                      value={chosenListing?.id || ''}
                      onChange={(e) => setSelectedListingId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DDD7C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                    >
                      {brokerListings.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title} — {formatEgp(item.priceEgp)} ج.م
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Payment Method */}
              <div>
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  طريقة التحويل المفضلة
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {settings.vodafoneCashEnabled && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('vodafone_cash')}
                      className={`px-3.5 py-2.5 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                        paymentMethod === 'vodafone_cash'
                          ? 'bg-[#ECF3F0] border-[#0D3B2E] text-[#082920]'
                          : 'bg-white border-[#E5E0D5] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      كاش (محفظة إلكترونية)
                    </button>
                  )}
                  {settings.instapayEnabled && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('instapay')}
                      className={`px-3.5 py-2.5 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                        paymentMethod === 'instapay'
                          ? 'bg-[#ECF3F0] border-[#0D3B2E] text-[#082920]'
                          : 'bg-white border-[#E5E0D5] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      إنستاباي (InstaPay)
                    </button>
                  )}
                </div>

                <div className="mt-2.5 p-3 rounded-lg bg-[#ECF3F0]/70 border border-[#0D3B2E]/20 flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-700 leading-relaxed">
                    <div>
                      {paymentMethod === 'vodafone_cash'
                        ? 'رقم التحويل عبر المحفظة الإلكترونية (كاش):'
                        : 'رقم التحويل عبر إنستاباي (InstaPay):'}
                    </div>
                    <div
                      className="font-mono text-base font-bold text-[#082920] tracking-wider mt-0.5 tabular-nums"
                      dir="ltr"
                    >
                      {settings.paymentReceiverPhone}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyPhone()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0D3B2E] bg-white border border-[#0D3B2E]/25 hover:bg-[#0D3B2E] hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'تم النسخ' : 'نسخ الرقم'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    اسم السمسار / المكتب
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
                    رقم التواصل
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

              {/* Proof of Payment: Sender Number / Reference OR Receipt Screenshot */}
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E0D5] space-y-3">
                <div className="text-xs font-bold text-[#0B1320]">
                  {settings.requirePaymentProof
                    ? 'إثبات الدفع (أدخل الرقم المحوّل منه أو ارفع صورة الإيصال — أو كليهما)'
                    : 'إثبات الدفع (اختياري — أدخل الرقم المحوّل منه أو ارفع صورة الإيصال)'}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    الرقم المحوّل منه / رقم مرجع التحويل
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={transferReference}
                    onChange={(e) => setTransferReference(e.target.value)}
                    maxLength={60}
                    placeholder="مثال: 010XXXXXXXX أو VC-948271"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#DDD7C9] rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                  />
                </div>

                <div className="flex items-center gap-2 text-[11px] text-stone-400">
                  <span className="h-px flex-1 bg-[#E5E0D5]" />
                  <span>أو / مع رفع صورة الإيصال</span>
                  <span className="h-px flex-1 bg-[#E5E0D5]" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    صورة إيصال الدفع (لقطة شاشة التحويل)
                  </label>

                  {receiptImageUrl ? (
                    <div className="p-2.5 bg-white border border-[#0D3B2E]/30 rounded-xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={receiptImageUrl}
                          alt="معاينة إيصال الدفع"
                          className="w-14 h-14 rounded-lg object-cover border border-[#E5E0D5] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0D3B2E] flex items-center gap-1">
                            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>تم إرفاق صورة الإيصال بنجاح</span>
                          </div>
                          {receiptFileName && (
                            <div className="text-[11px] text-stone-500 truncate mt-0.5">
                              {receiptFileName}
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setReceiptImageUrl('');
                          setReceiptFileName('');
                        }}
                        aria-label="حذف صورة الإيصال"
                        className="p-2 text-stone-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center gap-1.5 px-4 py-4 bg-white border border-dashed border-[#C69B4B] hover:bg-[#FAF5EA]/50 rounded-xl cursor-pointer transition-colors text-center">
                      <Upload className="w-5 h-5 text-[#9A7028]" />
                      <span className="text-xs font-semibold text-[#0B1320]">
                        {uploadingImage ? 'جارٍ معالجة الصورة...' : 'اضغط لرفع صورة إيصال الدفع'}
                      </span>
                      <span className="text-[11px] text-stone-500">
                        JPG أو PNG أو WEBP — يتم ضغطها تلقائياً
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleReceiptChange(e)}
                        disabled={uploadingImage}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
              </div>

              {error && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || uploadingImage || (isBoost && brokerListings.length === 0)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                {submitting ? 'جارٍ تسجيل الطلب...' : `تأكيد طلب الدفع (${formatEgp(amount)} ج.م)`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
