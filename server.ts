import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_EMAIL = 'ahmedveto34@gmail.com';
const SUPPORT_PHONE = '01124423660';
const META_GRAPH_VERSION = 'v21.0';

interface FirebaseClientConfig {
  apiKey?: string;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

function loadFirebaseApiKey(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseClientConfig;
    return typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  } catch {
    return '';
  }
}

const FIREBASE_API_KEY = loadFirebaseApiKey();

// Dual in-memory rate limiting (by caller key and destination phone) to prevent relay abuse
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

function checkWindowLimit(
  map: Map<string, number[]>,
  key: string,
  windowMs: number,
  maxCount: number,
): boolean {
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
}

async function verifyFirebaseBearerToken(req: Request): Promise<VerifiedUser | null> {
  const authHeader = req.headers.authorization;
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

function normalizeWhatsappDigits(rawPhone: string): string | null {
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

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isWhatsAppCloudConfigured(): boolean {
  const token = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  return token.length > 10 && /^\d{6,30}$/.test(phoneId);
}

function explainMetaError(code?: number, subcode?: number, httpStatus?: number): string {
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

async function deliverWhatsAppMessage(
  toDigits: string,
  bodyText: string,
): Promise<{
  delivered: boolean;
  mode: 'auto_cloud_api' | 'manual_link_fallback';
  whatsappUrl: string;
  messageText: string;
  detail: string;
  metaErrorCode?: number;
  metaSubcode?: number;
  hint?: string;
}> {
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
      hint: 'لم يتم إضافة مفاتيح WHATSAPP_ACCESS_TOKEN و WHATSAPP_PHONE_NUMBER_ID الصحيحة بعد في Secrets.',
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

    // Optional automatic template fallback when outside Meta's 24-hour customer service window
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

function buildWelcomeMessage(params: {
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

function buildAdminReplyMessage(params: {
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

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Check WhatsApp Cloud API readiness and live Meta credential health (Admin only)
  app.get('/api/whatsapp/status', async (req: Request, res: Response) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user || !user.emailVerified || user.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'غير مصرح بالوصول.' });
      return;
    }

    const configured = isWhatsAppCloudConfigured();
    if (!configured) {
      res.json({
        configured: false,
        verified: false,
        hint: 'لم يتم ضبط WHATSAPP_ACCESS_TOKEN و WHATSAPP_PHONE_NUMBER_ID في إعدادات Secrets بعد.',
      });
      return;
    }

    const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
    const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    try {
      const checkRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${phoneNumberId}?fields=display_phone_number,verified_name`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      if (checkRes.ok) {
        const info = (await checkRes.json()) as {
          display_phone_number?: string;
          verified_name?: string;
        };
        res.json({
          configured: true,
          verified: true,
          displayPhone: info.display_phone_number || '',
        });
        return;
      }
      const errJson = (await checkRes.json().catch(() => null)) as {
        error?: { code?: number; error_subcode?: number };
      } | null;
      res.json({
        configured: true,
        verified: false,
        hint: explainMetaError(
          errJson?.error?.code,
          errJson?.error?.error_subcode,
          checkRes.status,
        ),
      });
    } catch {
      res.json({
        configured: true,
        verified: false,
        hint: 'تعذر التحقق من اتصال Meta WhatsApp Cloud API حالياً.',
      });
    }
  });

  // Automated Welcome WhatsApp message when a client (guest or signed-in) creates a property request
  app.post('/api/whatsapp/welcome', async (req: Request, res: Response) => {
    const requestedWith = req.headers['x-requested-with'];
    if (requestedWith !== 'SakanDamareesApp') {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }

    const verifiedUser = await verifyFirebaseBearerToken(req);
    const callerKey = verifiedUser ? `uid:${verifiedUser.uid}` : `ip:${req.ip || 'unknown'}`;

    const body = (req.body || {}) as Record<string, unknown>;
    const clientName = cleanText(body.clientName, 80);
    const rawPhone = cleanText(body.clientWhatsapp, 20);
    const dealTypeLabel = cleanText(body.dealTypeLabel, 20) || 'إيجار';
    const unitTypeLabel = cleanText(body.unitTypeLabel, 40) || 'وحدة سكنية';
    const areaLabel = cleanText(body.areaLabel, 50) || 'دماريس';
    const moveInDate = cleanText(body.moveInDate, 40) || 'قريباً';
    const maxBudgetEgp = Math.max(200, Math.min(50000000, Math.round(Number(body.maxBudgetEgp) || 2000)));
    const roomsNeeded = Math.max(1, Math.min(10, Math.round(Number(body.roomsNeeded) || 1)));

    const toDigits = normalizeWhatsappDigits(rawPhone);
    if (clientName.length < 2 || !toDigits) {
      res.status(400).json({ error: 'بيانات العميل أو رقم الواتساب غير صالحة.' });
      return;
    }

    if (
      !checkWindowLimit(callerRateWindow, callerKey, CALLER_WINDOW_MS, MAX_WELCOME_PER_CALLER) ||
      !checkWindowLimit(phoneRateWindow, toDigits, PHONE_WINDOW_MS, MAX_WELCOME_PER_PHONE)
    ) {
      res.status(429).json({ error: 'تم تجاوز الحد المؤقت للرسائل. حاول بعد قليل.' });
      return;
    }

    const messageText = buildWelcomeMessage({
      clientName,
      dealTypeLabel,
      unitTypeLabel,
      areaLabel,
      maxBudgetEgp,
      roomsNeeded,
      moveInDate,
    });

    const result = await deliverWhatsAppMessage(toDigits, messageText);
    res.json(result);
  });

  // Automated Admin Reply WhatsApp message when Admin responds to a property request
  app.post('/api/whatsapp/reply', async (req: Request, res: Response) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user || !user.emailVerified || user.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'صلاحية الإرسال متاحة لإدارة المنصة فقط.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const clientName = cleanText(body.clientName, 80);
    const rawPhone = cleanText(body.clientWhatsapp, 20);
    const dealTypeLabel = cleanText(body.dealTypeLabel, 20);
    const unitTypeLabel = cleanText(body.unitTypeLabel, 40) || 'وحدة سكنية';
    const areaLabel = cleanText(body.areaLabel, 50) || 'دماريس';
    const statusLabel = cleanText(body.statusLabel, 60) || 'تم التوفير والرد من الإدارة';
    const adminReply = cleanText(body.adminReply, 1000);
    const matchedListingTitle = cleanText(body.matchedListingTitle, 120);

    const toDigits = normalizeWhatsappDigits(rawPhone);
    if (clientName.length < 2 || !toDigits) {
      res.status(400).json({ error: 'يرجى التأكد من اسم العميل ورقم الواتساب.' });
      return;
    }

    const messageText = buildAdminReplyMessage({
      clientName,
      dealTypeLabel,
      unitTypeLabel,
      areaLabel,
      statusLabel,
      adminReply,
      matchedListingTitle,
    });

    const result = await deliverWhatsAppMessage(toDigits, messageText);
    res.json(result);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Sakan Damarees server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
