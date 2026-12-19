// Generator and validator for unique CivicLens tracking codes: CL-{CITY}-{YEAR}-{6 DIGITS}.

const TRACKING_CODE_REGEX = /^CL-[A-Z]{2,6}-\d{4}-\d{6}$/;

export function isValidTrackingCode(code: string): boolean {
  return TRACKING_CODE_REGEX.test(code.trim().toUpperCase());
}

export function normalizeTrackingCode(code: string): string {
  return code.trim().toUpperCase();
}

export function generateTrackingCode(cityCode: string, year = new Date().getUTCFullYear()): string {
  const cleanCity = cityCode.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'PAK';
  const digits = Math.floor(Math.random() * 1_000_000)
    .toString()
    .padStart(6, '0');
  return `CL-${cleanCity}-${year}-${digits}`;
}

export function generateCryptoTrackingCode(cityCode: string, year = new Date().getUTCFullYear()): string {
  const cleanCity = cityCode.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'PAK';
  const buffer = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buffer);
  const digits = (buffer[0] % 1_000_000).toString().padStart(6, '0');
  return `CL-${cleanCity}-${year}-${digits}`;
}
