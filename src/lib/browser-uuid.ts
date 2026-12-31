// crypto.randomUUID is unavailable on non-secure local-network HTTP origins.
// getRandomValues is available there and still generates a secure UUID v4.
// Never substitute a non-cryptographic source or produce a predictable ID.
export function browserUUID(): string {
  const b = globalThis.crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, v => v.toString(16).padStart(2, "0")).join("");
  return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
}
