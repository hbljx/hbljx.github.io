// A fixed QR version 4-L, byte mode, mask 0. The URI is ASCII and never leaves
// this page. Its 80 data codewords and 20 parity codewords form a single block.
export function dialMatrix(uri) {
  if (!uri || uri.length > 78) return null;
  const bytes = [0x40 | (uri.length >> 4), (uri.length & 15) << 4];
  for (const char of uri) {
    const n = char.charCodeAt(0);
    bytes[bytes.length - 1] |= n >> 4;
    bytes.push((n & 15) << 4);
  }
  for (let pad = 0; bytes.length < 80; pad++) bytes.push(pad % 2 ? 0x11 : 0xec);

  // Reed-Solomon parity over the QR field.
  function multiply(a, b) {
    let result = 0;
    while (b) {
      if (b & 1) result ^= a;
      b >>= 1;
      a = (a << 1) ^ (a & 128 ? 0x11d : 0);
    }
    return result;
  }
  const polynomial = [1];
  for (let i = 0, root = 1; i < 20; i++, root = multiply(root, 2)) {
    polynomial.push(0);
    for (let j = i + 1; j > 0; j--) polynomial[j] ^= multiply(polynomial[j - 1], root);
  }
  const parity = Array(20).fill(0);
  for (const byte of bytes) {
    const head = byte ^ parity.shift();
    parity.push(0);
    for (let j = 0; j < 20; j++) parity[j] ^= multiply(head, polynomial[j + 1]);
  }
  bytes.push(...parity);

  const qr = Array.from({ length: 33 }, () => Array(33).fill(null));
  for (let i = 0; i < 33; i++) qr[6][i] = qr[i][6] = i % 2 === 0;
  for (const [cx, cy] of [[3, 3], [29, 3], [3, 29], [26, 26]]) {
    const radius = cx === 26 ? 2 : 4;
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
      const r = Math.max(Math.abs(x), Math.abs(y));
      if (qr[cy + y]?.[cx + x] !== undefined) {
        qr[cy + y][cx + x] = radius === 2 ? r !== 1 : r === 3 || r <= 1;
      }
    }
  }
  for (let i = 0; i < 15; i++) {
    const bit = !!(0x77c4 & (1 << i));
    qr[i < 6 ? i : i < 8 ? i + 1 : i + 18][8] = bit;
    qr[8][i < 8 ? 32 - i : i === 8 ? 7 : 14 - i] = bit;
  }
  qr[25][8] = true;
  let index = 0, up = true;
  for (let col = 32; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < 33; step++) {
      const y = up ? 32 - step : step;
      for (const x of [col, col - 1]) {
        if (qr[y][x] !== null) continue;
        const bit = (bytes[index >> 3] >> (7 - index % 8)) & 1;
        qr[y][x] = !!(bit ^ (1 - ((x + y) & 1)));
        index++;
      }
    }
    up = !up;
  }
  return qr;
}
