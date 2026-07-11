import type { H3Event } from 'h3'
import { eq, and } from 'drizzle-orm'
import { emailTemplates, emailLogs, providerCredentials } from '../../drizzle/schema'
import { useDB } from './db'
import { generateId } from './crypto'
import { decryptObject } from './encryption'

interface SendEmailOptions {
  to: string
  subject?: string
  html?: string
  templateName?: string
  variables?: Record<string, string>
}

interface EmailConfig {
  apiKey: string
  fromEmail: string
}

interface SendEmailResult {
  success: boolean
  error?: string
}

// 获取可用的 KV 命名空间：优先 EMAIL_KV 绑定，回退到项目已有的 sso_kv 绑定。
// 使用可选链与 null 保护，避免绑定缺失时抛错。
const getEmailKV = (event: H3Event): any => {
  const env = event.context.cloudflare?.env as any
  return env?.EMAIL_KV || env?.sso_kv
}

// 简单变量替换：将 {{name}} 形式的占位符替换为 variables 中的值
const renderTemplate = (html: string, variables: Record<string, string> = {}): string => {
  return html.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    return variables[key] !== undefined ? String(variables[key]) : match
  })
}

// 读取邮件配置：
// 1. 优先从 providerCredentials 表读取加密凭据（AES-GCM 解密后使用，明文仅在此函数作用域内）
// 2. 回退到 KV（email_config）
// 3. 回退到 runtimeConfig 的 resendApiKey / resendFromEmail
export const getEmailConfig = async (event: H3Event): Promise<EmailConfig> => {
  const config = useRuntimeConfig(event)
  const db = useDB(event)

  // 1. 从 providerCredentials 表读取加密的邮件凭据
  try {
    const rows = await db.select().from(providerCredentials).where(
      and(eq(providerCredentials.providerType, 'email'), eq(providerCredentials.enabled, 1))
    ).limit(1)

    if (rows.length > 0) {
      // 解密凭据，明文仅存在于当前作用域，函数返回后随 GC 回收
      const decrypted = (await decryptObject(event, rows[0]!.encryptedCredential)) as Record<string, string>
      if (decrypted.apiKey as string) {
        return {
          apiKey: decrypted.apiKey as string,
          fromEmail: (decrypted.fromEmail as string) || config.resendFromEmail || ''
        }
      }
    }
  } catch (error) {
    console.error('Failed to read email credential from providerCredentials:', error)
  }

  // 2. 回退到 KV
  const kv = getEmailKV(event)
  if (kv) {
    try {
      const raw = await kv.get('email_config')
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<EmailConfig>
        return {
          apiKey: parsed.apiKey || config.resendApiKey || '',
          fromEmail: parsed.fromEmail || config.resendFromEmail || ''
        }
      }
    } catch (error) {
      console.error('Failed to read email_config from KV:', error)
    }
  }

  // 3. 回退到 runtimeConfig
  return {
    apiKey: config.resendApiKey || '',
    fromEmail: config.resendFromEmail || ''
  }
}

// 写入邮件日志（失败不影响主流程）
const logEmail = async (
  db: ReturnType<typeof useDB>,
  data: {
    to: string
    subject: string
    templateName: string | null
    status: 'sent' | 'failed'
    error?: string
  }
): Promise<void> => {
  try {
    await db.insert(emailLogs).values({
      id: generateId(),
      to: data.to,
      subject: data.subject,
      templateName: data.templateName,
      status: data.status,
      error: data.error || null
    })
  } catch (error) {
    console.error('Failed to write email log:', error)
  }
}

// 发送邮件：调用 Resend HTTPS API（https://api.resend.com/emails）
// 支持直接传入 subject/html，或通过 templateName 从 D1 的 email_templates 表读取模板渲染。
// 发送后写入 email_logs 表（状态 sent/failed + error 信息）。
// 全程使用 Web API（fetch / crypto），不依赖 Node.js Buffer。
export const sendEmail = async (event: H3Event, options: SendEmailOptions): Promise<SendEmailResult> => {
  const { to, templateName, variables } = options
  let { subject, html } = options

  const db = useDB(event)
  const config = await getEmailConfig(event)
  const templateNameForLog: string | null = templateName || null

  // 若指定模板，从 D1 的 email_templates 表读取并渲染
  if (templateName) {
    try {
      const rows = await db.select().from(emailTemplates).where(eq(emailTemplates.name, templateName)).limit(1)
      if (rows.length > 0) {
        const tpl = rows[0]!
        if (!subject) subject = tpl.subject!
        if (!html) html = renderTemplate(tpl.htmlContent, variables || {})
      }
    } catch (error) {
      console.error('Failed to load email template:', error)
    }
  }

  if (!subject) {
    return { success: false, error: '邮件主题不能为空' }
  }
  if (!html) {
    return { success: false, error: '邮件内容不能为空' }
  }
  if (!config.apiKey) {
    await logEmail(db, { to, subject, templateName: templateNameForLog, status: 'failed', error: 'Resend API Key 未配置' })
    return { success: false, error: 'Resend API Key 未配置' }
  }
  if (!config.fromEmail) {
    await logEmail(db, { to, subject, templateName: templateNameForLog, status: 'failed', error: '发件人邮箱未配置' })
    return { success: false, error: '发件人邮箱未配置' }
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: config.fromEmail,
        to,
        subject,
        html
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      const errorMsg = `Resend API 错误 (${response.status}): ${errorText}`
      await logEmail(db, { to, subject, templateName: templateNameForLog, status: 'failed', error: errorMsg })
      return { success: false, error: errorMsg }
    }

    await logEmail(db, { to, subject, templateName: templateNameForLog, status: 'sent' })
    return { success: true }
  } catch (error: any) {
    const errorMsg = error?.message || String(error) || '发送邮件时发生未知错误'
    await logEmail(db, { to, subject, templateName: templateNameForLog, status: 'failed', error: errorMsg })
    return { success: false, error: errorMsg }
  }
}
