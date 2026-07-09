<template>
  <div class="min-h-screen flex items-center justify-center p-4" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)">
    <div class="w-full max-w-sm animate-fade-in-up">
      <!-- 品牌区 -->
      <div class="text-center mb-8">
        <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/20 backdrop-blur mb-4">
          <svg class="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
          </svg>
        </div>
        <h1 class="text-3xl font-bold text-white tracking-tight">统一认证中心</h1>
        <p class="text-white/70 text-sm mt-2">Enterprise SSO Platform</p>
      </div>

      <!-- 登录卡片 -->
      <div class="card p-8">
        <h2 class="text-lg font-semibold text-slate-800 mb-6">登录账户</h2>

        <form @submit.prevent="handleSubmit">
          <div class="mb-4">
            <label class="block text-sm font-medium text-slate-600 mb-1.5">用户名</label>
            <input
              v-model="username"
              type="text"
              class="input-field"
              placeholder="请输入用户名"
              required
              autocomplete="username"
            />
          </div>

          <div class="mb-6">
            <label class="block text-sm font-medium text-slate-600 mb-1.5">密码</label>
            <input
              v-model="password"
              type="password"
              class="input-field"
              placeholder="请输入密码"
              required
              autocomplete="current-password"
            />
          </div>

          <button type="submit" :disabled="loading" class="btn-primary w-full text-base py-3">
            <span v-if="loading" class="flex items-center gap-2">
              <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              登录中...
            </span>
            <span v-else>登 录</span>
          </button>

          <p v-if="error" class="mt-4 text-sm text-center bg-red-50 text-red-600 py-2.5 rounded-lg">
            {{ error }}
          </p>
        </form>

        <!-- 第三方登录 -->
        <div v-if="hasOAuthProviders" class="mt-6">
          <div class="relative mb-4">
            <div class="absolute inset-0 flex items-center"><div class="w-full border-t border-slate-200"></div></div>
            <div class="relative flex justify-center text-xs"><span class="bg-white px-3 text-slate-400">或使用第三方登录</span></div>
          </div>
          <div class="flex justify-center gap-3">
            <button
              v-for="provider in enabledProviders"
              :key="provider.key"
              :title="provider.label"
              @click="handleOAuthLogin(provider.key)"
              :disabled="loading"
              class="w-10 h-10 rounded-lg flex items-center justify-center border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors"
            >
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path :d="provider.icon" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <p class="text-center text-white/70 text-sm mt-4">
        还没有账户？<NuxtLink to="/register" class="text-white font-medium hover:underline">立即注册</NuxtLink>
      </p>

      <p class="text-center text-white/50 text-xs mt-4">Powered by Cloud Auth · v1.0</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const username = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

const route = useRoute()
const config = useRuntimeConfig()

const providers = [
  { key: 'github', label: 'GitHub', icon: 'M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z' },
  { key: 'google', label: 'Google', icon: 'M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z' },
  { key: 'apple', label: 'Apple', icon: 'M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z' },
  { key: 'cloudflare', label: 'Cloudflare', icon: 'M16.5 8.5c.5-.5 1.5-1 2.5-1 2 0 3.5 1.5 3.5 3.5s-1.5 3.5-3.5 3.5H18l-3 3.5-3-3.5H8.5C6.5 14.5 5 13 5 11s1.5-3.5 3.5-3.5c1 0 2 .5 2.5 1l1 2.5 2-4.5 2.5 2z' },
  { key: 'vercel', label: 'Vercel', icon: 'M12 1L21 18H3L12 1z' }
]

const oauthConfig = config.public.oauthProviders as Record<string, boolean>
const enabledProviders = providers.filter(p => oauthConfig?.[p.key])
const hasOAuthProviders = computed(() => enabledProviders.length > 0)

const handleOAuthLogin = (provider: string) => {
  loading.value = true
  const redirect = route.query.redirect as string
  const clientId = route.query.client_id as string
  const redirectUri = route.query.redirect_uri as string
  const state = route.query.state as string
  const scope = route.query.scope as string

  let oauthUrl = `/api/auth/oauth/${provider}`
  if (clientId && redirectUri) {
    oauthUrl += `?redirect=/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state || ''}&scope=${scope || 'basic'}`
  } else if (redirect) {
    oauthUrl += `?redirect=${encodeURIComponent(redirect)}`
  }

  window.location.href = oauthUrl
}

const handleSubmit = async () => {
  loading.value = true
  error.value = ''

  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { username: username.value, password: password.value }
    })

    const redirect = route.query.redirect as string
    const clientId = route.query.client_id as string
    const redirectUri = route.query.redirect_uri as string
    const state = route.query.state as string
    const scope = route.query.scope as string

    if (clientId && redirectUri) {
      await navigateTo(`/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state || ''}&scope=${scope || 'basic'}`)
    } else if (redirect) {
      await navigateTo(redirect)
    } else {
      await navigateTo('/admin')
    }
  } catch (e: any) {
    error.value = e.data?.message || '登录失败，请稍后再试'
  } finally {
    loading.value = false
  }
}
</script>