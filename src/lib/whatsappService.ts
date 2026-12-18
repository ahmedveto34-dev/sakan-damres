import { auth } from './firebase';
import { PAYMENT_RECEIVER_PHONE, cleanPhoneForWhatsApp } from '../types/housing';

export interface WhatsAppDeliveryResult {
  delivered: boolean;
  mode: 'auto_cloud_api' | 'manual_link_fallback';
  whatsappUrl: string;
  messageText: string;
  detail: string;
  metaErrorCode?: number;
  metaSubcode?: number;
  hint?: string;
}

export interface WhatsAppStatusResult {
  configured: boolean;
  verified: boolean;
  displayPhone?: string;
  hint?: string;
}

export function buildAdminWelcomeReplyText(params: {
  clientName: string;
  dealTypeLabel?: string;
  unitTypeLabel: string;
  areaLabel: string;
  statusLabel: string;
  adminReply: string;
  matchedListingTitle: string;
}): string {
  const dealText = params.dealTypeLabel ? ` (${params.dealTypeLabel})` : '';
  const lines = [
    '*مرحباً بك في منصة سكن دماريس | Sakan Damarees*',
    '',
    `أهلاً بك أ. *${params.clientName}*،`,
    'نسعد بتواصلك معنا ويشرفنا خدمتك في توفير أفضل عقار يناسب احتياجك في منطقة دماريس.',
    '',
    `*بخصوص طلبك:* ${params.unitTypeLabel}${dealText} — ${params.areaLabel}`,
    `*حالة الطلب الآن:* ${params.statusLabel}`,
  ];

  if (params.matchedListingTitle) {
    lines.push(`*الوحدة المقترحة:* ${params.matchedListingTitle}`);
  }

  if (params.adminReply.trim().length > 0) {
    lines.push('', '*تفاصيل رد الإدارة:*', params.adminReply.trim());
  } else {
    lines.push(
      '',
      'تم استلام طلبك بنجاح ومراجعته من فريق إدارة سكن دماريس، ونعمل الآن على توفير أنسب وحدة مطابقة لمواصفاتك والتواصل معك فوراً لتحديد موعد المعاينة.',
    );
  }

  lines.push(
    '',
    'يسعدنا دائماً خدمتك وتنسيق موعد المعاينة معك في أقرب وقت.',
    `رقم الإدارة (اتصال / واتساب): ${PAYMENT_RECEIVER_PHONE}`,
  );

  return lines.join('\n');
}

function buildClientWelcomeText(params: {
  clientName: string;
  dealTypeLabel?: string;
  unitTypeLabel: string;
  areaLabel: string;
  maxBudgetEgp: number;
  roomsNeeded: number;
  moveInDate: string;
}): string {
  const budgetFormatted = new Intl.NumberFormat('ar-EG').format(Math.round(params.maxBudgetEgp));
  const dealLabel = params.dealTypeLabel || 'إيجار';
  const budgetLabel = dealLabel === 'تمليك' ? 'ميزانية الشراء (تمليك)' : 'الميزانية الشهرية';
  return [
    '*مرحباً بك في منصة سكن دماريس | Sakan Damarees*',
    '',
    `أهلاً بك أ. *${params.clientName}*،`,
    'نشكرك على تواصلك معنا. تم استلام طلب العقار الخاص بك بنجاح وتحويله فوراً لفريق إدارة سكن دماريس.',
    '',
    '*ملخص مواصفات طلبك:*',
    `• نوع الطلب: ${dealLabel}`,
    `• نوع الوحدة: ${params.unitTypeLabel}`,
    `• النطاق المفضل: ${params.areaLabel}`,
    `• ${budgetLabel}: حتى ${budgetFormatted} ج.م`,
    `• عدد الغرف: ${params.roomsNeeded} · الموعد: ${params.moveInDate}`,
    '',
    'يعمل فريقنا الآن على توفير أفضل وحدة مطابقة لمواصفاتك، وسنرسل لك الرد والتفاصيل الكاملة فور التوفير عبر واتساب.',
    '',
    `للتواصل المباشر مع الإدارة: ${PAYMENT_RECEIVER_PHONE}`,
  ].join('\n');
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User is not authenticated.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchWhatsAppConfigStatus(): Promise<WhatsAppStatusResult> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/whatsapp/status', { headers });
    if (!res.ok) {
      if (res.status === 404) {
        return {
          configured: false,
          verified: false,
          hint: 'مسارات الإرسال التلقائي (/api/whatsapp/*) غير منشورة بعد على الاستضافة الحالية. ارفع آخر نسخة من المشروع إلى Vercel ثم أعد النشر (Redeploy).',
        };
      }
      return {
        configured: false,
        verified: false,
        hint: `تعذر فحص حالة الربط مع واتساب (HTTP ${res.status}). تأكد من إعادة نشر المشروع على Vercel بعد إضافة المتغيرات.`,
      };
    }
    const data = (await res.json()) as Partial<WhatsAppStatusResult>;
    return {
      configured: Boolean(data.configured),
      verified: Boolean(data.verified),
      displayPhone: data.displayPhone,
      hint: data.hint,
    };
  } catch {
    return { configured: false, verified: false };
  }
}

export async function sendWhatsAppWelcomeMessage(payload: {
  clientName: string;
  clientWhatsapp: string;
  dealTypeLabel?: string;
  unitTypeLabel: string;
  areaLabel: string;
  maxBudgetEgp: number;
  roomsNeeded: number;
  moveInDate: string;
}): Promise<WhatsAppDeliveryResult> {
  const fallbackText = buildClientWelcomeText(payload);
  const waNum = cleanPhoneForWhatsApp(payload.clientWhatsapp);
  const fallbackResult: WhatsAppDeliveryResult = {
    delivered: false,
    mode: 'manual_link_fallback',
    whatsappUrl: `https://wa.me/${waNum}?text=${encodeURIComponent(fallbackText)}`,
    messageText: fallbackText,
    detail: 'client_fallback',
  };

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SakanDamareesApp',
    };
    if (auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      } catch {
        // Proceed as guest if token retrieval fails
      }
    }
    const res = await fetch('/api/whatsapp/welcome', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return fallbackResult;
    }
    return (await res.json()) as WhatsAppDeliveryResult;
  } catch {
    return fallbackResult;
  }
}

export async function sendWhatsAppAdminReply(payload: {
  clientName: string;
  clientWhatsapp: string;
  dealTypeLabel?: string;
  unitTypeLabel: string;
  areaLabel: string;
  statusLabel: string;
  adminReply: string;
  matchedListingTitle: string;
}): Promise<WhatsAppDeliveryResult> {
  const fallbackText = buildAdminWelcomeReplyText(payload);
  const waNum = cleanPhoneForWhatsApp(payload.clientWhatsapp);
  const fallbackResult: WhatsAppDeliveryResult = {
    delivered: false,
    mode: 'manual_link_fallback',
    whatsappUrl: `https://wa.me/${waNum}?text=${encodeURIComponent(fallbackText)}`,
    messageText: fallbackText,
    detail: 'client_fallback',
  };

  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/whatsapp/reply', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return fallbackResult;
    }
    return (await res.json()) as WhatsAppDeliveryResult;
  } catch {
    return fallbackResult;
  }
}
