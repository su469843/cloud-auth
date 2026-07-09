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
    jwtSecret: process.env.JWT_SECRET || 'your-jwt-secret-change-in-production',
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
    public: {
      baseUrl: process.env.NUXT_PUBLIC_BASE_URL || 'http://localhost:3000',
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
    '/admin/**': { ssr: true },
    '/oauth/**': { ssr: true },
    '/login': { ssr: true },
    '/register': { ssr: true }
  }
})