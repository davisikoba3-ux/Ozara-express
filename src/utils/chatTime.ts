export function isSupportThreadId(id?: string | null, listingId?: string | null): boolean {
  if (id && id.startsWith('chat_support_')) return true;
  if (listingId === 'support') return true;
  return false;
}

export function parseChatTimestamp(raw?: string | number | null): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (!raw || typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  if (/^\d{10,13}$/.test(trimmed)) {
    const num = Number(trimmed);
    return trimmed.length === 10 ? num * 1000 : num;
  }

  const parsedIso = Date.parse(trimmed);
  if (!Number.isNaN(parsedIso)) {
    return parsedIso;
  }

  // Fallback for legacy "HH:MM" / "HH:MM AM/PM" display strings
  const timeMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (timeMatch) {
    let hours = Number(timeMatch[1]);
    const mins = Number(timeMatch[2]);
    const meridiem = timeMatch[3]?.toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    const d = new Date();
    d.setHours(hours, mins, 0, 0);
    return d.getTime();
  }

  return 0;
}

export function formatChatListTime(raw?: string | number | null): string {
  if (!raw) return '';
  if (typeof raw === 'string' && /^\d{1,2}:\d{2}(\s*(AM|PM))?$/i.test(raw.trim())) {
    return raw.trim();
  }
  const ts = parseChatTimestamp(raw);
  if (!ts) return typeof raw === 'string' ? raw : '';

  const d = new Date(ts);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

  if (ts >= startOfToday) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (ts >= startOfYesterday) {
    return 'Yesterday';
  }
  if (now.getTime() - ts < 6 * 24 * 60 * 60 * 1000) {
    return d.toLocaleDateString([], { weekday: 'short' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatMessageClockTime(ts?: number | null): string {
  if (!ts || !Number.isFinite(ts)) return '';
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function getMessageDayLabel(ts?: number | null): string {
  if (!ts || !Number.isFinite(ts)) return 'Today';
  const d = new Date(ts);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

  if (ts >= startOfToday) return 'Today';
  if (ts >= startOfYesterday) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}
