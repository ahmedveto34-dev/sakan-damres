import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, CreditCard, X } from 'lucide-react';
import {
  PAYMENT_RECEIVER_PHONE,
  PHONE_REGEX,
  SUB_REQUEST_LABELS,
  SUB_REQUEST_PRICES,
  formatEgp,
  type HousingListing,
  type PaymentMethod,
  type SubRequestType,
  type UserProfile,
} from '../types/housing';

interface UpgradeModalProps {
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
    targetListingId?: string;
    targetListingTitle?: string;
  }) => Promise<void>;
}

export function UpgradeModal({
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
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('vodafone_cash');
  const [transferReference, setTransferReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(PAYMENT_RECEIVER_PHONE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const amount = SUB_REQUEST_PRICES[requestType];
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
    if (transferReference.trim().length < 4) {
      setError('يرجى إدخال رقم عملية التحويل أو آخر 6 أرقام من الرقم المحوّل منه.');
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
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs overflow-y-auto p-4 sm:p-6 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-[#E5E0D5] overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E5E0D5] flex items-center justify-between">
          <h2 id="upgrade-modal-title" className="font-display text-lg font-bold text-[#0B1320]">
            تأكيد طلب الترقية والدفع
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 text-slate-500 hover:text-[#0B1320] hover:bg-[#EFECE4] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {done ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#ECF3F0] text-[#0D3B2E] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0B1320]">
                تم استلام طلبك بنجاح
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                طلبك لـ <span className="font-semibold text-[#0B1320]">{SUB_REQUEST_LABELS[requestType]}</span> بقيمة{' '}
                <span className="font-semibold tabular-nums">{formatEgp(amount)} ج.م</span> قيد المراجعة من إدارة سكن دماريس وسيتم التفعيل فور التحقق من مرجع التحويل.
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
                  <div className="text-sm font-bold text-[#0B1320] mt-0.5">
                    {SUB_REQUEST_LABELS[requestType]}
                  </div>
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
                      {PAYMENT_RECEIVER_PHONE}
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  رقم مرجع التحويل / رقم المحفظة المحوّل منها
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  maxLength={60}
                  required
                  placeholder="مثال: VC-948271 أو 010XXXXXXXX"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#DDD7C9] rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-[#0D3B2E]"
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || (isBoost && brokerListings.length === 0)}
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
