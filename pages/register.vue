<template>
  <div class="min-h-screen flex items-center justify-center p-4" style="background: var(--claude-background);">
    <div class="w-full max-w-sm animate-fade-in-up">
      <!-- 品牌区 -->
      <div class="text-center mb-10">
        <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-100/40 mb-5">
          <svg class="w-8 h-8 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM3 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 019.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
          </svg>
        </div>
        <h1 class="text-4xl font-display text-text-800 tracking-tight">统一认证中心</h1>
        <p class="text-text-400 text-sm mt-2">Enterprise SSO Platform</p>
      </div>

      <!-- 注册卡片 -->
      <div class="card p-8">
        <h2 class="text-lg font-semibold text-text-800 mb-6">注册账户</h2>

        <form @submit.prevent="handleSubmit">
          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">用户名</label>
            <input
              v-model="username"
              type="text"
              class="input-field"
              placeholder="3-20个字符"
              required
              autocomplete="username"
            />
          </div>

          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">昵称（可选）</label>
            <input
              v-model="nickname"
              type="text"
              class="input-field"
              placeholder="显示名称"
              autocomplete="nickname"
            />
          </div>

          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">邮箱（可选）</label>
            <input
              v-model="email"
              type="email"
              class="input-field"
              placeholder="example@example.com"
              autocomplete="email"
            />
          </div>

          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">密码</label>
            <input
              v-model="password"
              type="password"
              class="input-field"
              placeholder="至少6个字符"
              required
              autocomplete="new-password"
            />
          </div>

          <!-- hCaptcha 人机验证 -->
          <div class="mb-6">
            <div id="hcaptcha-container" class="min-h-[78px] flex items-center justify-center"></div>
          </div>

          <button type="submit" :disabled="loading" class="btn-primary w-full text-base py-3">
            <span v-if="loading" class="flex items-center gap-2">
              <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              注册中...
            </span>
            <span v-else>注 册</span>
          </button>

          <p v-if="error" class="mt-4 text-sm text-center bg-error-50 text-error-600 py-2.5 rounded-lg">
            {{ error }}
          </p>
          <p v-if="successMsg" class="mt-4 text-sm text-center bg-success-50 text-success-600 py-2.5 rounded-lg">
            {{ successMsg }}
          </p>
        </form>

        <p class="mt-6 text-center text-sm text-text-400">
          已有账户？<NuxtLink to="/login" class="text-brand-500 font-medium hover:text-brand-600 transition-colors">立即登录</NuxtLink>
        </p>
      </div>

      <p class="text-center text-text-400/60 text-xs mt-6">Powered by Cloud Auth · v1.0</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const username = ref('')
const password = ref('')
const email = ref('')
const nickname = ref('')
const loading = ref(false)
const error = ref('')
const successMsg = ref('')

const config = useRuntimeConfig()

// hCaptcha 人机验证 token
const turnstileToken = ref('')
let hcaptchaWidgetId: any = null
let hcaptchaRendered = false

// 加载 hCaptcha API 脚本
useHead({
  script: [
    {
      src: 'https://js.hcaptcha.com/1/api.js?onload=onHcaptchaLoad&render=explicit',
      async: true,
      defer: true
    }
  ]
})

// 全局 hCaptcha 加载完成回调
if (typeof window !== 'undefined') {
  (window as any).onHcaptchaLoad = () => {
    const w = window as any
    if (w.hcaptcha && !hcaptchaRendered) {
      hcaptchaRendered = true
      hcaptchaWidgetId = w.hcaptcha.render('hcaptcha-container', {
        sitekey: config.public.hcaptchaSiteKey,
        callback: (token: string) => { turnstileToken.value = token },
        'expired-callback': () => { turnstileToken.value = '' },
        'error-callback': () => { turnstileToken.value = '' }
      })
    }
  }
}

// 备用渲染
const ensureTurnstile = () => {
  if (typeof window === 'undefined') return
  const w = window as any
  if (w.hcaptcha && !hcaptchaRendered) {
    hcaptchaRendered = true
    hcaptchaWidgetId = w.hcaptcha.render('hcaptcha-container', {
      sitekey: config.public.hcaptchaSiteKey,
      callback: (token: string) => { turnstileToken.value = token },
      'expired-callback': () => { turnstileToken.value = '' },
      'error-callback': () => { turnstileToken.value = '' }
    })
  }
}

onMounted(ensureTurnstile)

const handleSubmit = async () => {
  // 表单提交门控：必须先通过 Turnstile 验证
  if (!turnstileToken.value) {
    error.value = '请先完成人机验证'
    return
  }

  loading.value = true
  error.value = ''
  successMsg.value = ''

  try {
    await $fetch('/api/auth/register', {
      method: 'POST',
      body: {
        username: username.value,
        password: password.value,
        email: email.value || undefined,
        nickname: nickname.value || undefined,
        turnstileToken: turnstileToken.value
      }
    })

    // 注册成功后自动登录，直接跳转管理面板
    await navigateTo('/admin')
  } catch (e: any) {
    error.value = e.data?.message || '注册失败，请稍后再试'
    // 验证失败后重置 hCaptcha，让用户重新验证
    const w = window as any
    if (w.hcaptcha && hcaptchaWidgetId) w.hcaptcha.reset(hcaptchaWidgetId)
    turnstileToken.value = ''
  } finally {
    loading.value = false
  }
}
</script>
