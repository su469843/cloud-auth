// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  srcDir: '.',

  nitro: {
    preset: 'cloudflare-pages',
    minify: true,
    experimental: {
      wasm: true
    }
  },

  vite: {
    plugins: [tailwindcss()]
  },

  runtimeConfig: {
    // 移除弱默认值：生产环境必须通过环境变量/Cloudflare secret 注入 JWT_SECRET，
    // 否则在请求时 useRuntimeConfig 会得到空字符串，签发/校验将失败（而非使用公开弱密钥）。
    jwtSecret: process.env.JWT_SECRET || '',
    // OAuth 第三方登录凭证（服务端，不暴露给前端）
    githubClientId: process.env.NUXT_GITHUB_CLIENT_ID || '',
    githubClientSecret: process.env.NUXT_GITHUB_CLIENT_SECRET || '',
    googleClientId: process.env.NUXT_GOOGLE_CLIENT_ID || '',
    googleClientSecret: process.env.NUXT_GOOGLE_CLIENT_SECRET || '',
    appleClientId: process.env.NUXT_APPLE_CLIENT_ID || '',
    appleClientSecret: process.env.NUXT_APPLE_CLIENT_SECRET || '',
    cloudflareClientId: process.env.NUXT_CLOUDFLARE_CLIENT_ID || '',
    cloudflareClientSecret: process.env.NUXT_CLOUDFLARE_CLIENT_SECRET || '',
    vercelClientId: process.env.NUXT_VERCEL_CLIENT_ID || '',
    vercelClientSecret: process.env.NUXT_VERCEL_CLIENT_SECRET || '',
    // hCaptcha 人机验证
    hcaptchaSecretKey: process.env.HCAPTCHA_SECRET_KEY || '',
    // OAuth token 交换 API 预共享密钥（供外部后端调用 /api/auth/oauth/:provider/token）
    oauthExchangeApiKey: process.env.OAUTH_EXCHANGE_API_KEY || '',
    // 凭据加密密钥（用于加密存储邮件/短信 API 密钥）
    // 必须通过 wrangler pages secret put ENCRYPTION_KEY 设置，至少 16 字符
    encryptionKey: process.env.ENCRYPTION_KEY || '',
    // Resend 邮件服务
    resendApiKey: process.env.RESEND_API_KEY || '',
    resendFromEmail: process.env.RESEND_FROM_EMAIL || 'noreply@cloudauth.local',
    public: {
      baseUrl: process.env.NUXT_PUBLIC_BASE_URL || 'http://localhost:3000',
      hcaptchaSiteKey: process.env.NUXT_PUBLIC_HCAPTCHA_SITE_KEY || '818e18b2-ad98-478e-8844-f97ccc7c1808',
      // 前端展示：哪些第三方登录已启用
      oauthProviders: {
        github: !!(process.env.NUXT_GITHUB_CLIENT_ID),
        google: !!(process.env.NUXT_GOOGLE_CLIENT_ID),
        apple: !!(process.env.NUXT_APPLE_CLIENT_ID),
        cloudflare: !!(process.env.NUXT_CLOUDFLARE_CLIENT_ID),
        vercel: !!(process.env.NUXT_VERCEL_CLIENT_ID)
      }
    }
  },

  css: ['~~/assets/css/main.css'],

  routeRules: {
    // 全局安全响应头：作为 XSS、点击劫持、MIME 嗅探的纵深防御
    // frame-ancestors 'none' 替代 X-Frame-Options 提供更强的点击劫持防护
    // script-src 允许 challenges.cloudflare.com 以支持 Turnstile widget
    '/**': {
      headers: {
        'Content-Security-Policy': [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' https://js.hcaptcha.com https://*.hcaptcha.com",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: https:",
          "font-src 'self' data:",
          "connect-src 'self' https://js.hcaptcha.com https://*.hcaptcha.com",
          "frame-src https://js.hcaptcha.com https://*.hcaptcha.com https://newassets.hcaptcha.com",
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self'"
        ].join('; '),
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'geolocation=(), camera=(), microphone=()'
      }
    },
    '/admin/**': { ssr: false },
    '/oauth/**': { ssr: true },
    '/login': { ssr: true },
    '/register': { ssr: true }
  }
})