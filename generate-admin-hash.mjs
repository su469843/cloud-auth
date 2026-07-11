// 临时脚本：生成与 auth-test Worker 兼容的 PBKDF2 哈希
import { webcrypto } from 'node:crypto'
const subtle = webcrypto.subtle

function toBase64(bytes) {
  return Buffer.from(bytes).toString('base64')
}

const password = 'admin123'
const salt = webcrypto.getRandomValues(new Uint8Array(16))
const ITERATIONS = 600000

const key = await subtle.importKey('raw', new TextEncoder().encode(password), { name: 'PBKDF2' }, false, ['deriveBits'])
const bits = await subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, key, 256)
const hash = toBase64(new Uint8Array(bits))

console.log(`pbkdf2_sha256$${ITERATIONS}$${toBase64(salt)}$${hash}`)
