const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Short, readable, collision-resistant ID such as TXN-7K2M9QXD. */
export function createId(prefix) {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `${prefix}-${Array.from(bytes, (byte) => ALPHABET[byte % 32]).join('')}`;
}
