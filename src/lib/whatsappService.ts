import { auth } from './firebase';

export interface WhatsAppDeliveryResult {
  delivered: boolean;
  mode: 'auto_cloud_api' | 'manual_link_fallback';
  whatsappUrl: string;
  messageText: string;
  detail: string;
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

export async function fetchWhatsAppConfigStatus(): Promise<boolean> {
  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/whatsapp/status', { headers });
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export async function sendWhatsAppWelcomeMessage(payload: {
  clientName: string;
  clientWhatsapp: string;
  unitTypeLabel: string;
  areaLabel: string;
  maxBudgetEgp: number;
  roomsNeeded: number;
  moveInDate: string;
}): Promise<WhatsAppDeliveryResult> {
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
    throw new Error('Failed to process WhatsApp welcome message');
  }
  return (await res.json()) as WhatsAppDeliveryResult;
}

export async function sendWhatsAppAdminReply(payload: {
  clientName: string;
  clientWhatsapp: string;
  unitTypeLabel: string;
  areaLabel: string;
  statusLabel: string;
  adminReply: string;
  matchedListingTitle: string;
}): Promise<WhatsAppDeliveryResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/whatsapp/reply', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error('Failed to process WhatsApp admin reply');
  }
  return (await res.json()) as WhatsAppDeliveryResult;
}
