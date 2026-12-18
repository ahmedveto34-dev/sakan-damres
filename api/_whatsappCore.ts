import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

export const ADMIN_EMAIL = 'ahmedveto34@gmail.com';
export const SUPPORT_PHONE = '01124423660';
export const META_GRAPH_VERSION = 'v21.0';

export interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export interface WhatsAppDeliveryPayload {
  delivered: boolean;
  mode: 'auto_cloud_api' | 'manual_link_fallback';
  whatsappUrl: string;
  messageText: string;
  detail: string;
  metaErrorCode?: number;
  metaSubcode?: number;
  hint?: string;
}

const FIREBASE_API_KEY =
  typeof firebaseConfig?.apiKey === 'string' ? firebaseConfig.apiKey : '';

const callerRateWindow = new Map<string, number[]>();
const phoneRateWindow = new Map<string, number[]>();
const CALLER_WINDOW_MS = 15 * 60 * 1000;
const MAX_WELCOME_PER_CALLER = 5;
const PHONE_WINDOW_MS = 30 * 60 * 1000;
const MAX_WELCOME_PER_PHONE = 2;

function pruneMapIfNeeded(map: Map<string, number[]>, windowMs: number): void {
  if (map.size <= 2000) return;
  const now = Date.now();
  for (const [k, timestamps] of map.entries()) {
    const fresh = timestamps.filter((ts) => now - ts < windowMs);
    if (fresh.length === 0) {
      map.delete(k);
    } else {
      map.set(k, fresh);
    }
  }
}

export function checkWelcomeRateLimits(callerKey: string, toDigits: string): boolean {
  const checkWindow = (
    map: Map<string, number[]>,
    key: string,
    windowMs: number,
    maxCount: number,
  ): boolean => {
    pruneMapIfNeeded(map, windowMs);
    const now = Date.now();
    const timestamps = (map.get(key) || []).filter((ts) => now - ts < windowMs);
    if (timestamps.length >= maxCount) {
      map.set(key, timestamps);
      return false;
    }
    timestamps.push(now);
    map.set(key, timestamps);
    return true;
  };

  return (
    checkWindow(callerRateWindow, callerKey, CALLER_WINDOW_MS, MAX_WELCOME_PER_CALLER) &&
    checkWindow(phoneRateWindow, toDigits, PHONE_WINDOW_MS, MAX_WELCOME_PER_PHONE)
  );
}

export async function verifyFirebaseBearerTokenFromHeader(
  authHeader: string | null | undefined,
): Promise<VerifiedUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096 || !FIREBASE_API_KEY) {
    return null;
  }

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) return null;
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

export function normalizeWhatsappDigits(rawPhone: string): string | null {
  const digits = rawPhone.replace(/[^\d]/g, '');
  if (digits.startsWith('01') && digits.length === 11) {
    return `2${digits}`;
  }
  if (digits.startsWith('20') && digits.length === 12) {
    return digits;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function isWhatsAppCloudConfigured(): boolean {
  const token = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  return token.length > 10 && /^\d{6,30}$/.test(phoneId);
}

export function explainMetaError(
  code?: number,
  subcode?: number,
  httpStatus?: number,
): string {
  if (code === 190) {
    return 'رمز الوصول WHATSAPP_ACCESS_TOKEN منتهي الصلاحية أو غير صالح (الرمز المؤقت من Meta ينتهي بعد 24 ساعة — يلزم تجديده أو إنشاء System User Token دائم).';
  }
  if (code === 100 && subcode === 33) {
    return 'معرّف الرقم WHATSAPP_PHONE_NUMBER_ID غير صحيح: تأكد من نسخ "Phone number ID" من صفحة API Setup في Meta Developers وليس رقم الهاتف العادي أو WABA ID.';
  }
  if (code === 131030) {
    return 'رقم واتساب العميل غير مضاف في قائمة الأرقام المسموح بها (Allowed List) في وضع التجربة بحساب Meta Developers.';
  }
  if (code === 131047) {
    return 'سياسة Meta تمنع إرسال رسالة نصية حرة للعميل قبل أن يبدأ هو المحادثة خلال آخر 24 ساعة؛ فعّل قالباً معتمداً في WHATSAPP_TEMPLATE_NAME أو اطلب من العميل إرسال رسالة تأكيد أولاً.';
  }
  if (code === 131026 || code === 131051) {
    return 'تعذر تسليم الرسالة لهذا الرقم — تأكد أنه رقم واتساب فعّال ومكتوب بشكل صحيح.';
  }
  if (code === 132000 || code === 132001) {
    return 'اسم القالب المحدد في WHATSAPP_TEMPLATE_NAME أو لغته غير مطابق للقوالب المعتمدة في حساب Meta.';
  }
  if (httpStatus === 401 || httpStatus === 403) {
    return 'بيانات الربط مع Meta WhatsApp Cloud API مرفوضة — تأكد من صلاحية التوكن وأذونات whatsapp_business_messaging.';
  }
  return `رفض خادم Meta إرسال الرسالة تلقائياً (HTTP ${httpStatus || 400}${code ? ` / رمز ${code}` : ''}). يمكنك الإرسال فوراً بزر واتساب المباشر.`;
}

export async function deliverWhatsAppMessage(
  toDigits: string,
  bodyText: string,
): Promise<WhatsAppDeliveryPayload> {
  const whatsappUrl = `https://wa.me/${toDigits}?text=${encodeURIComponent(bodyText)}`;
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const templateName = (process.env.WHATSAPP_TEMPLATE_NAME || '').trim();
  const templateLang = (process.env.WHATSAPP_TEMPLATE_LANG || 'ar').trim() || 'ar';

  if (!accessToken || !/^\d{6,30}$/.test(phoneNumberId)) {
    return {
      delivered: false,
      mode: 'manual_link_fallback',
      whatsappUrl,
      messageText: bodyText,
      detail: 'whatsapp_cloud_not_configured',
      hint: 'لم يتم إضافة مفاتيح WHATSAPP_ACCESS_TOKEN و WHATSAPP_PHONE_NUMBER_ID في متغيرات البيئة (Vercel Environment Variables أو Secrets) بعد.',
    };
  }

  try {
    const endpoint = `https://graph.facebook.com/${META_GRAPH_VERSION}/${phoneNumberId}/messages`;
    const metaResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: toDigits,
        type: 'text',
        text: {
          preview_url: false,
          body: bodyText,
        },
      }),
    });

    if (metaResponse.ok) {
      return {
        delivered: true,
        mode: 'auto_cloud_api',
        whatsappUrl,
        messageText: bodyText,
        detail: 'sent',
      };
    }

    const errJson = (await metaResponse.json().catch(() => null)) as {
      error?: { code?: number; error_subcode?: number };
    } | null;
    const errCode = errJson?.error?.code;
    const errSubcode = errJson?.error?.error_subcode;

    if (errCode === 131047 && templateName && /^[a-z0-9_]{1,120}$/.test(templateName)) {
      const tplRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: toDigits,
          type: 'template',
          template: {
            name: templateName,
            language: { code: templateLang },
          },
        }),
      });
      if (tplRes.ok) {
        return {
          delivered: true,
          mode: 'auto_cloud_api',
          whatsappUrl,
          messageText: bodyText,
          detail: 'sent_template',
        };
      }
    }

    return {
      delivered: false,
      mode: 'manual_link_fallback',
      whatsappUrl,
      messageText: bodyText,
      detail: `meta_api_status_${metaResponse.status}`,
      metaErrorCode: errCode,
      metaSubcode: errSubcode,
      hint: explainMetaError(errCode, errSubcode, metaResponse.status),
    };
  } catch {
    return {
      delivered: false,
      mode: 'manual_link_fallback',
      whatsappUrl,
      messageText: bodyText,
      detail: 'network_error',
      hint: 'تعذر الاتصال بخوادم Meta WhatsApp مؤقتاً. يمكنك الإرسال بزر واتساب المباشر.',
    };
  }
}

export function buildWelcomeMessage(params: {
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
    'يعمل فريقنا الآن على توفير أفضل وحدة مطابقة لمواصفاتك، وسنرسل لك الرد والتفاصيل الكاملة فور التوفير عبر واتساب وداخل حسابك على المنصة.',
    '',
    `للتواصل المباشر مع الإدارة: ${SUPPORT_PHONE}`,
  ].join('\n');
}

export function buildAdminReplyMessage(params: {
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
    `رقم الإدارة (اتصال / واتساب): ${SUPPORT_PHONE}`,
  );

  return lines.join('\n');
}
