// 生成 PBKDF2-SHA256 格式的密码哈希（与 server/utils/crypto.ts 的 hashPassword 兼容）
// 用法: node generate-hash.mjs <password>
// 示例: node generate-hash.mjs admin123
import crypto from 'node:crypto'

const password = process.argv[2]
if (!password) {
  console.error('用法: node generate-hash.mjs <password>')
  process.exit(1)
}

const iterations = 10000
const salt = crypto.randomBytes(16)
const derivedKey = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256')

const hash = `pbkdf2_sha256$${iterations}$${salt.toString('base64')}$${derivedKey.toString('base64')}`
console.log(hash)
