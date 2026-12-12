import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';

interface PasscodeGateProps {
  title: string;
  subtitle: string;
  expectedPin: string;
  onUnlock: () => void;
}

export function PasscodeGate({
  title,
  subtitle,
  expectedPin,
  onUnlock,
}: PasscodeGateProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() === expectedPin) {
      setError('');
      onUnlock();
    } else {
      setError('الرقم السري غير صحيح. يرجى المحاولة مرة أخرى.');
      setPin('');
    }
  };

  return (
    <section className="max-w-md mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <div className="bg-white border border-[#E5E0D5] rounded-2xl p-8 text-center shadow-xs">
        <div className="w-12 h-12 rounded-xl bg-[#0B1320] text-[#E5C787] flex items-center justify-center mx-auto mb-4">
          <Lock className="w-5 h-5" />
        </div>

        <h1 className="font-display text-2xl font-extrabold text-[#0B1320] mb-2">
          {title}
        </h1>
        <p className="text-sm text-stone-600 leading-relaxed mb-6">{subtitle}</p>

        <form onSubmit={handleSubmit} className="space-y-4 text-right">
          <div>
            <label
              htmlFor="page-pin-input"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              الرقم السري للدخول
            </label>
            <input
              id="page-pin-input"
              type="password"
              inputMode="numeric"
              dir="ltr"
              autoFocus
              maxLength={12}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError('');
              }}
              placeholder="••••"
              className="w-full px-4 py-3 text-center text-lg font-mono tracking-[0.4em] bg-[#FAF9F6] border border-[#DDD7C9] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D3B2E] focus:bg-white"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0D3B2E] hover:bg-[#082920] rounded-xl transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            فتح الصفحة
          </button>
        </form>
      </div>
    </section>
  );
}
