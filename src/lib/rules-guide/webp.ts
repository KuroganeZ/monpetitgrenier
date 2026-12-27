// Validation minimale du conteneur WebP statique et de son cadre natif.
// Ni SVG/HTML ni animation, et aucun décodage de fichier non borné.
export function webpDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (i: number, n: number) => String.fromCharCode(...bytes.slice(i, i + n));
  if (bytes.length < 20 || ascii(0, 4) !== "RIFF" || ascii(8, 4) !== "WEBP" || view.getUint32(4, true) + 8 !== bytes.length) return null;
  let canvas: { width: number; height: number } | null = null;
  let image: { width: number; height: number } | null = null;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const kind = ascii(offset, 4);
    const length = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + length > bytes.length) return null;
    if (kind === "ANIM" || kind === "ANMF") return null;
    if (kind === "VP8X") {
      if (length !== 10 || bytes[start] & 2) return null;
      const uint24 = (i: number) => bytes[i] + bytes[i + 1] * 256 + bytes[i + 2] * 65536;
      canvas = { width: uint24(start + 4) + 1, height: uint24(start + 7) + 1 };
    } else if (kind === "VP8L") {
      if (length < 5 || bytes[start] !== 0x2f) return null;
      const bits = view.getUint32(start + 1, true);
      image = { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    } else if (kind === "VP8 ") {
      if (length < 10 || bytes[start + 3] !== 0x9d || bytes[start + 4] !== 0x01 || bytes[start + 5] !== 0x2a) return null;
      image = { width: view.getUint16(start + 6, true) & 0x3fff, height: view.getUint16(start + 8, true) & 0x3fff };
    }
    offset = start + length + (length % 2);
    if (offset > bytes.length) return null;
  }
  if (!image || !image.width || !image.height) return null;
  if (canvas && (canvas.width !== image.width || canvas.height !== image.height)) return null;
  return canvas ?? image;
}
