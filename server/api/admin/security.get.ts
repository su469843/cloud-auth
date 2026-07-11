import { getSecurityPolicy } from '../../utils/security'

export default defineEventHandler(async (event) => {
  const policy = await getSecurityPolicy(event)

  // 将 ipList（存储为 JSON 数组字符串）解析为字符串数组返回，便于前端直接使用
  let ipList: string[] = []
  if (policy.ipList) {
    try {
      const parsed = JSON.parse(policy.ipList)
      if (Array.isArray(parsed)) {
        ipList = parsed.map(ip => String(ip).trim()).filter(Boolean)
      }
    } catch {
      // 非 JSON，按分隔符解析
      ipList = policy.ipList
        .split(/[\n,]/)
        .map(ip => ip.trim())
        .filter(Boolean)
    }
  }

  return {
    minPasswordLength: policy.minPasswordLength ?? 8,
    requireUppercase: policy.requireUppercase ?? 0,
    requireLowercase: policy.requireLowercase ?? 0,
    requireNumbers: policy.requireNumbers ?? 0,
    requireSpecialChars: policy.requireSpecialChars ?? 0,
    maxLoginAttempts: policy.maxLoginAttempts ?? 5,
    lockoutDuration: policy.lockoutDuration ?? 900,
    ipMode: policy.ipMode ?? 'disabled',
    ipList,
    sessionTimeout: policy.sessionTimeout ?? 7200,
    updatedAt: policy.updatedAt
  }
})
