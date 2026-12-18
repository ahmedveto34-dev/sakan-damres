import {
  ADMIN_EMAIL,
  buildAdminReplyMessage,
  cleanText,
  deliverWhatsAppMessage,
  normalizeWhatsappDigits,
  verifyFirebaseBearerTokenFromHeader,
} from '../_whatsappCore.js';

export async function POST(request: Request): Promise<Response> {
  const user = await verifyFirebaseBearerTokenFromHeader(request.headers.get('authorization'));
  if (!user || !user.emailVerified || user.email !== ADMIN_EMAIL) {
    return Response.json(
      { error: 'صلاحية الإرسال متاحة لإدارة المنصة فقط.' },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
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
    return Response.json(
      { error: 'يرجى التأكد من اسم العميل ورقم الواتساب.' },
      { status: 400 },
    );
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
  return Response.json(result);
}
