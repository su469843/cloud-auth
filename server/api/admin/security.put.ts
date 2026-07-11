import { securityPolicies } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { getSecurityPolicy } from '../../utils/security'

// 钳制整数到 [min, max] 区间，非法值回退默认
const clampInt = (raw: unknown, min: number, max: number, fallback: number): number => {
  const n = Number(raw)
  if (!Number.isFinite(n)) return fallback
  return Math.min(Math.max(Math.floor(n), min), max)
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  // 校验并规范化各字段
  const minPasswordLength = clampInt(body?.minPasswordLength, 1, 128, 8)
  const maxLoginAttempts = clampInt(body?.maxLoginAttempts, 1, 100, 5)
  const lockoutDuration = clampInt(body?.lockoutDuration, 1, 86400 * 30, 900)
  const sessionTimeout = clampInt(body?.sessionTimeout, 60, 86400 * 30, 7200)

  // 布尔字段存为 0/1
  const requireUppercase = body?.requireUppercase ? 1 : 0
  const requireLowercase = body?.requireLowercase ? 1 : 0
  const requireNumbers = body?.requireNumbers ? 1 : 0
  const requireSpecialChars = body?.requireSpecialChars ? 1 : 0

  // ipMode 仅允许这三个值
  const ipMode = ['disabled', 'blacklist', 'whitelist'].includes(body?.ipMode)
    ? body.ipMode
    : 'disabled'

  // ipList 规范化为 JSON 数组字符串存储
  const rawIpList = body?.ipList
  let ipListArray: string[] = []
  if (Array.isArray(rawIpList)) {
    ipListArray = rawIpList.map((ip: unknown) => String(ip).trim()).filter(Boolean)
  } else if (typeof rawIpList === 'string' && rawIpList.trim()) {
    ipListArray = rawIpList
      .split(/[\n,]/)
      .map((ip: string) => ip.trim())
      .filter(Boolean)
  }
  const ipList = JSON.stringify(ipListArray)

  const db = useDB(event)

  // upsert：存在则更新，不存在则插入
  await db
    .insert(securityPolicies)
    .values({
      id: 'default',
      minPasswordLength,
      requireUppercase,
      requireLowercase,
      requireNumbers,
      requireSpecialChars,
      maxLoginAttempts,
      lockoutDuration,
      ipMode,
      ipList,
      sessionTimeout,
      updatedAt: Date.now()
    })
    .onConflictDoUpdate({
      target: securityPolicies.id,
      set: {
        minPasswordLength,
        requireUppercase,
        requireLowercase,
        requireNumbers,
        requireSpecialChars,
        maxLoginAttempts,
        lockoutDuration,
        ipMode,
        ipList,
        sessionTimeout,
        updatedAt: Date.now()
      }
    })

  // 返回更新后的配置（复用 get 逻辑，保持返回结构一致）
  const policy = await getSecurityPolicy(event)

  return {
    success: true,
    message: '安全策略已更新',
    policy: {
      minPasswordLength: policy.minPasswordLength ?? 8,
      requireUppercase: policy.requireUppercase ?? 0,
      requireLowercase: policy.requireLowercase ?? 0,
      requireNumbers: policy.requireNumbers ?? 0,
      requireSpecialChars: policy.requireSpecialChars ?? 0,
      maxLoginAttempts: policy.maxLoginAttempts ?? 5,
      lockoutDuration: policy.lockoutDuration ?? 900,
      ipMode: policy.ipMode ?? 'disabled',
      ipList: ipListArray,
      sessionTimeout: policy.sessionTimeout ?? 7200,
      updatedAt: policy.updatedAt
    }
  }
})
