import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
const saltBytes = 16
const keyBytes = 64
const scryptOptions = { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

export function createPasswordSalt() {
  return randomBytes(saltBytes).toString('hex')
}

export async function hashPassword(password, salt) {
  const key = await scrypt(password, salt, keyBytes, scryptOptions)
  return key.toString('hex')
}

export async function verifyPassword(password, salt, storedHash) {
  const actual = await hashPassword(password, salt)
  const expected = Buffer.from(storedHash, 'hex')
  const derived = Buffer.from(actual, 'hex')
  return expected.length === derived.length && timingSafeEqual(expected, derived)
}
