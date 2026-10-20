import {randomBytes} from 'node:crypto';

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567&#@_";

// NTI
export const generateWorkspaceId = () => {
  const bytes = randomBytes(13);
  let bits = 0;
  let value = 0;
  let result = "";

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      result += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    result += BASE32[(value << (5 - bits)) & 31];
  }

  return `ws_${result}`;
};