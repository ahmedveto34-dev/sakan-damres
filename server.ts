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

// Simple in-memory rate limit per user UID (prevents WhatsApp relay abuse)
const welcomeRateWindow = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_WELCOME_PER_WINDOW = 5;

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const timestamps = (welcomeRateWindow.get(uid) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
  );
  if (timestamps.length >= MAX_WELCOME_PER_WINDOW) {
    welcomeRateWindow.set(uid, timestamps);
    return false;
  }
  timestamps.push(now);
  welcomeRateWindow.set(uid, timestamps);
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

async function deliverWhatsAppMessage(
  toDigits: string,
  bodyText: string,
): Promise<{
  delivered: boolean;
  mode: 'auto_cloud_api' | 'manual_link_fallback';
  whatsappUrl: string;
  messageText: string;
  detail: string;
}> {
  const whatsappUrl = `https://wa.me/${toDigits}?text=${encodeURIComponent(bodyText)}`;
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();

  if (!accessToken || !/^\d{6,30}$/.test(phoneNumberId)) {
    return {
      delivered: false,
      mode: 'manual_link_fallback',
      whatsappUrl,
      messageText: bodyText,
      detail: 'whatsapp_cloud_not_configured',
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

    return {
      delivered: false,
      mode: 'manual_link_fallback',
      whatsappUrl,
      messageText: bodyText,
      detail: `meta_api_status_${metaResponse.status}`,
    };
  } catch {
    return {
      delivered: false,
      mode: 'manual_link_fallback',
      whatsappUrl,
      messageText: bodyText,
      detail: 'network_error',
    };
  }
}

function buildWelcomeMessage(params: {
  clientName: string;
  unitTypeLabel: string;
  areaLabel: string;
  maxBudgetEgp: number;
  roomsNeeded: number;
  moveInDate: string;
}): string {
  const budgetFormatted = new Intl.NumberFormat('ar-EG').format(Math.round(params.maxBudgetEgp));
  return [
    '*مرحباً بك في منصة سكن دماريس | Sakan Damarees*',
    '',
    `أهلاً بك أ. *${params.clientName}*،`,
    'نشكرك على تواصلك معنا. تم استلام طلب العقار الخاص بك بنجاح وتحويله فوراً لفريق إدارة سكن دماريس.',
    '',
    '*ملخص مواصفات طلبك:*',
    `• نوع الوحدة: ${params.unitTypeLabel}`,
    `• النطاق المفضل: ${params.areaLabel}`,
    `• الميزانية الشهرية: حتى ${budgetFormatted} ج.م`,
    `• عدد الغرف: ${params.roomsNeeded} · موعد السكن: ${params.moveInDate}`,
    '',
    'يعمل فريقنا الآن على توفير أفضل وحدة مطابقة لمواصفاتك، وسنرسل لك الرد والتفاصيل الكاملة فور التوفير عبر واتساب وداخل حسابك على المنصة.',
    '',
    `للتواصل المباشر مع الإدارة: ${SUPPORT_PHONE}`,
  ].join('\n');
}

function buildAdminReplyMessage(params: {
  clientName: string;
  unitTypeLabel: string;
  areaLabel: string;
  statusLabel: string;
  adminReply: string;
  matchedListingTitle: string;
}): string {
  const lines = [
    '*رد وتحديث من إدارة سكن دماريس | Sakan Damarees*',
    '',
    `أهلاً بك أ. *${params.clientName}*،`,
    `بخصوص طلبك الخاص (${params.unitTypeLabel} — ${params.areaLabel}):`,
    '',
    `*حالة الطلب الآن:* ${params.statusLabel}`,
  ];

  if (params.matchedListingTitle) {
    lines.push(`*الوحدة المقترحة:* ${params.matchedListingTitle}`);
  }

  lines.push(
    '',
    '*تفاصيل رد الإدارة:*',
    params.adminReply,
    '',
    'يسعدنا تنسيق موعد المعاينة معك في أقرب وقت.',
    `رقم الإدارة (اتصال / واتساب): ${SUPPORT_PHONE}`,
  );

  return lines.join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Check WhatsApp Cloud API readiness (Admin only)
  app.get('/api/whatsapp/status', async (req: Request, res: Response) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user || !user.emailVerified || user.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'غير مصرح بالوصول.' });
      return;
    }
    res.json({ configured: isWhatsAppCloudConfigured() });
  });

  // Automated Welcome WhatsApp message when a client creates a property request
  app.post('/api/whatsapp/welcome', async (req: Request, res: Response) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user || !user.emailVerified) {
      res.status(401).json({ error: 'يرجى تسجيل الدخول بحساب موثّق أولاً.' });
      return;
    }

    if (!checkRateLimit(user.uid)) {
      res.status(429).json({ error: 'تم تجاوز الحد المؤقت للرسائل. حاول بعد قليل.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const clientName = cleanText(body.clientName, 80);
    const rawPhone = cleanText(body.clientWhatsapp, 20);
    const unitTypeLabel = cleanText(body.unitTypeLabel, 40) || 'وحدة سكنية';
    const areaLabel = cleanText(body.areaLabel, 50) || 'دماريس';
    const moveInDate = cleanText(body.moveInDate, 40) || 'قريباً';
    const maxBudgetEgp = Math.max(200, Math.min(50000, Math.round(Number(body.maxBudgetEgp) || 2000)));
    const roomsNeeded = Math.max(1, Math.min(10, Math.round(Number(body.roomsNeeded) || 1)));

    const toDigits = normalizeWhatsappDigits(rawPhone);
    if (clientName.length < 2 || !toDigits) {
      res.status(400).json({ error: 'بيانات العميل أو رقم الواتساب غير صالحة.' });
      return;
    }

    const messageText = buildWelcomeMessage({
      clientName,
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
    const unitTypeLabel = cleanText(body.unitTypeLabel, 40) || 'وحدة سكنية';
    const areaLabel = cleanText(body.areaLabel, 50) || 'دماريس';
    const statusLabel = cleanText(body.statusLabel, 60) || 'تم التوفير والرد من الإدارة';
    const adminReply = cleanText(body.adminReply, 1000);
    const matchedListingTitle = cleanText(body.matchedListingTitle, 120);

    const toDigits = normalizeWhatsappDigits(rawPhone);
    if (clientName.length < 2 || !toDigits || adminReply.length < 2) {
      res.status(400).json({ error: 'يرجى التأكد من نص الرد ورقم واتساب العميل.' });
      return;
    }

    const messageText = buildAdminReplyMessage({
      clientName,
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
