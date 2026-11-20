import argon2 from 'argon2'

// پارامترهای Argon2id (default در پکیج)
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 4,
} as const

/**
 * تولید هش امن رمز عبور با Argon2id
 * خروجی: PHC string (مثلاً $argon2id$v=19$m=65536,p=4,t=3$...)
 */
export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('Password must be a non-empty string')
  }
  return argon2.hash(password, ARGON2_OPTIONS)
}

/**
 * بررسی رمز عبور با PHC string
 */
export async function verifyPassword(
  password: string,
  encoded: string
): Promise<boolean> {
  if (typeof password !== 'string' || typeof encoded !== 'string') {
    return false
  }
  try {
    return await argon2.verify(encoded, password)
  } catch {
    return false
  }
}

/**
 * بررسی معتبر بودن PHC string (Fail Closed)
 * فقط startsWith کافی نیست - باید ساختار کامل PHC بررسی شود
 * فرمت واقعی: $argon2id$v=19$m=65536,t=3,p=4$SALT$HASH
 */
export function isHashValid(encoded: string | undefined | null): boolean {
  if (!encoded || typeof encoded !== 'string') return false

  // بررسی ساختار اولیه PHC
  if (!encoded.startsWith('$argon2id$')) return false

  // بررسی ساختار کامل PHC: $argon2id$v=19$m=65536,t=3,p=4$SALT$HASH
  const parts = encoded.split('$')
  if (parts.length !== 6) return false

  // بررسی بخش نسخه
  if (!parts[2]?.startsWith('v=')) return false

  // بررسی بخش پارامترها
  const params = parts[3]
  if (!params || !params.includes('m=') || !params.includes('t=') || !params.includes('p=')) return false

  // بررسی Salt (parts[4]) - 16 bytes = حداقل 20 کاراکتر base64
  const salt = parts[4]
  if (!salt || salt.length < 20) return false

  // بررسی Hash (parts[5]) - 32 bytes = حداقل 40 کاراکتر base64
  const hash = parts[5]
  if (!hash || hash.length < 40) return false

  return true
}