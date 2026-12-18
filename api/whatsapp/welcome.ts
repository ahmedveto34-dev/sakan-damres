import {
  buildWelcomeMessage,
  checkWelcomeRateLimits,
  cleanText,
  deliverWhatsAppMessage,
  normalizeWhatsappDigits,
  verifyFirebaseBearerTokenFromHeader,
} from '../_whatsappCore.js';

export async function POST(request: Request): Promise<Response> {
  if (request.headers.get('x-requested-with') !== 'SakanDamareesApp') {
    return Response.json({ error: 'طلب غير مصرح به.' }, { status: 403 });
  }

  const verifiedUser = await verifyFirebaseBearerTokenFromHeader(
    request.headers.get('authorization'),
  );
  const forwardedIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const callerKey = verifiedUser ? `uid:${verifiedUser.uid}` : `ip:${forwardedIp}`;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const clientName = cleanText(body.clientName, 80);
  const rawPhone = cleanText(body.clientWhatsapp, 20);
  const dealTypeLabel = cleanText(body.dealTypeLabel, 20) || 'إيجار';
  const unitTypeLabel = cleanText(body.unitTypeLabel, 40) || 'وحدة سكنية';
  const areaLabel = cleanText(body.areaLabel, 50) || 'دماريس';
  const moveInDate = cleanText(body.moveInDate, 40) || 'قريباً';
  const maxBudgetEgp = Math.max(
    200,
    Math.min(50000000, Math.round(Number(body.maxBudgetEgp) || 2000)),
  );
  const roomsNeeded = Math.max(1, Math.min(10, Math.round(Number(body.roomsNeeded) || 1)));

  const toDigits = normalizeWhatsappDigits(rawPhone);
  if (clientName.length < 2 || !toDigits) {
    return Response.json(
      { error: 'بيانات العميل أو رقم الواتساب غير صالحة.' },
      { status: 400 },
    );
  }

  if (!checkWelcomeRateLimits(callerKey, toDigits)) {
    return Response.json(
      { error: 'تم تجاوز الحد المؤقت للرسائل. حاول بعد قليل.' },
      { status: 429 },
    );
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
  return Response.json(result);
}
