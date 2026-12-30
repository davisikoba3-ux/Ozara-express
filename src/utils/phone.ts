export function normalizePhoneInput(raw: string): string {
  return raw
    .trim()
    .replace(/[^\d+\s()-]/g, '')
    .replace(/\s+/g, ' ');
}

export function extractPhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function validatePhoneNumber(raw: string, required = true): string | null {
  const cleaned = normalizePhoneInput(raw);
  if (!cleaned) {
    return required ? 'Please enter a valid phone number.' : null;
  }

  const digits = extractPhoneDigits(cleaned);
  if (digits.length < 9 || digits.length > 15) {
    return 'Phone number must be between 9 and 15 digits (e.g. +256 747 943247).';
  }

  if (new Set(digits).size < 3) {
    return 'Please enter a real, valid phone number.';
  }

  if (/^(012345678|123456789|987654321)/.test(digits)) {
    return 'Please enter a real, valid phone number.';
  }

  return null;
}
