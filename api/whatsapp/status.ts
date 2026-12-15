import {
  ADMIN_EMAIL,
  META_GRAPH_VERSION,
  explainMetaError,
  isWhatsAppCloudConfigured,
  verifyFirebaseBearerTokenFromHeader,
} from '../_whatsappCore.js';

export async function GET(request: Request): Promise<Response> {
  const user = await verifyFirebaseBearerTokenFromHeader(request.headers.get('authorization'));
  if (!user || !user.emailVerified || user.email !== ADMIN_EMAIL) {
    return Response.json({ error: 'غير مصرح بالوصول.' }, { status: 403 });
  }

  if (!isWhatsAppCloudConfigured()) {
    return Response.json({
      configured: false,
      verified: false,
      hint: 'لتفعيل الإرسال الصامت التلقائي عبر واتساب، أضف WHATSAPP_ACCESS_TOKEN و WHATSAPP_PHONE_NUMBER_ID في Vercel (Settings → Environment Variables) ثم أعد النشر.',
    });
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
      return Response.json({
        configured: true,
        verified: true,
        displayPhone: info.display_phone_number || '',
      });
    }

    const errJson = (await checkRes.json().catch(() => null)) as {
      error?: { code?: number; error_subcode?: number };
    } | null;

    return Response.json({
      configured: true,
      verified: false,
      hint: explainMetaError(
        errJson?.error?.code,
        errJson?.error?.error_subcode,
        checkRes.status,
      ),
    });
  } catch {
    return Response.json({
      configured: true,
      verified: false,
      hint: 'تعذر التحقق من اتصال Meta WhatsApp Cloud API حالياً.',
    });
  }
}
