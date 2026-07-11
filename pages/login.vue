<template>
  <div class="min-h-screen flex items-center justify-center p-4" style="background: var(--claude-background);">
    <div class="w-full max-w-sm animate-fade-in-up">
      <!-- 品牌区 -->
      <div class="text-center mb-10">
        <div v-if="brandLogoUrl" class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-100/40 mb-5 overflow-hidden">
          <img :src="brandLogoUrl" alt="Logo" class="max-w-full max-h-full object-contain" />
        </div>
        <div v-else class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-100/40 mb-5">
          <svg class="w-8 h-8 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
          </svg>
        </div>
        <h1 class="text-4xl font-display text-text-800 tracking-tight">{{ brandAppName }}</h1>
        <p class="text-text-400 text-sm mt-2">Enterprise SSO Platform</p>
      </div>

      <!-- 登录卡片 -->
      <div class="card p-8">
        <h2 class="text-lg font-semibold text-text-800 mb-6">登录账户</h2>

        <!-- 登录方式切换 Tab（仅当密码和手机号都启用时显示） -->
        <div v-if="showPasswordForm && showPhoneForm" class="flex gap-1.5 mb-6 p-1 bg-bg-100 rounded-xl">
          <button
            type="button"
            @click="loginMode = 'password'"
            :class="loginMode === 'password' ? 'bg-white shadow-sm text-text-800' : 'text-text-400'"
            class="flex-1 py-2 text-sm font-medium rounded-[10px] transition-colors"
          >密码登录</button>
          <button
            type="button"
            @click="loginMode = 'phone'"
            :class="loginMode === 'phone' ? 'bg-white shadow-sm text-text-800' : 'text-text-400'"
            class="flex-1 py-2 text-sm font-medium rounded-[10px] transition-colors"
          >手机号登录</button>
        </div>

        <!-- 密码登录表单 -->
        <form v-show="showPasswordForm" @submit.prevent="handleSubmit">
          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">用户名</label>
            <input
              v-model="username"
              type="text"
              class="input-field"
              placeholder="请输入用户名"
              required
              autocomplete="username"
            />
          </div>

          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">密码</label>
            <input
              v-model="password"
              type="password"
              class="input-field"
              placeholder="请输入密码"
              required
              autocomplete="current-password"
            />
          </div>
          <!-- 隐藏的 submit 按钮，让 Enter 键触发表单提交 -->
          <button type="submit" class="hidden"></button>
        </form>

        <!-- 手机号登录表单 -->
        <form v-show="showPhoneForm" @submit.prevent="handlePhoneLogin">
          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">手机号</label>
            <input
              v-model="phone"
              type="tel"
              class="input-field"
              placeholder="请输入手机号"
              required
              autocomplete="tel"
            />
          </div>

          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">验证码</label>
            <div class="flex gap-2">
              <input
                v-model="phoneCode"
                type="text"
                inputmode="numeric"
                maxlength="6"
                class="input-field flex-1"
                placeholder="请输入验证码"
                required
              />
              <button
                type="button"
                @click="handleSendCode"
                :disabled="smsCooldown > 0 || sendingCode"
                class="btn-secondary whitespace-nowrap text-sm px-4"
              >
                <span v-if="sendingCode">发送中...</span>
                <span v-else-if="smsCooldown > 0">{{ smsCooldown }}s</span>
                <span v-else>获取验证码</span>
              </button>
            </div>
          </div>
          <button type="submit" class="hidden"></button>
        </form>

        <!-- hCaptcha 人机验证（密码/手机号共享） -->
        <div class="mb-6">
          <div id="hcaptcha-container" class="min-h-[78px] flex items-center justify-center"></div>
        </div>

        <!-- 登录按钮（共享） -->
        <button type="button" @click="submitForm" :disabled="loading" class="btn-primary w-full text-base py-3">
          <span v-if="loading" class="flex items-center gap-2">
            <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
            登录中...
          </span>
          <span v-else>登 录</span>
        </button>

        <p v-if="error" class="mt-4 text-sm text-center bg-error-50 text-error-600 py-2.5 rounded-lg">
          {{ error }}
        </p>
        <p v-if="phoneMessage" class="mt-2 text-sm text-center bg-success-50 text-success-600 py-2.5 rounded-lg">
          {{ phoneMessage }}
        </p>

        <!-- 第三方登录 -->
        <div v-if="hasOAuthProviders" class="mt-6">
          <div class="relative mb-5">
            <div class="absolute inset-0 flex items-center"><div class="w-full border-t border-border"></div></div>
            <div class="relative flex justify-center text-xs"><span class="bg-white px-3 text-text-400">或使用第三方登录</span></div>
          </div>
          <div class="flex justify-center gap-3">
            <button
              v-for="provider in enabledProviders"
              :key="provider.key"
              :title="provider.name"
              @click="handleOAuthLogin(provider.key)"
              :disabled="loading"
              class="w-10 h-10 rounded-xl flex items-center justify-center border border-border hover:bg-brand-100/40 transition-colors text-text-400 hover:text-brand-600"
            >
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path :d="provider.icon" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <p class="text-center text-text-400 text-sm mt-6">
        还没有账户？<NuxtLink to="/register" class="text-brand-500 font-medium hover:text-brand-600 transition-colors">立即注册</NuxtLink>
      </p>

      <p class="text-center text-text-400/60 text-xs mt-6">Powered by Cloud Auth · v1.0</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const username = ref('')
const password = ref('')
const phone = ref('')
const phoneCode = ref('')
const loading = ref(false)
const sendingCode = ref(false)
const error = ref('')
const phoneMessage = ref('')
const smsCooldown = ref(0)
let cooldownTimer: ReturnType<typeof setInterval> | null = null

const route = useRoute()
const config = useRuntimeConfig()

// 注入品牌配置
const brand = inject<{ value: { appName?: string; logoUrl?: string | null; primaryColor?: string; customCss?: string } } | null>('brandConfig', null)
const brandAppName = computed(() => brand?.value?.appName || '统一认证中心')
const brandLogoUrl = computed(() => brand?.value?.logoUrl || null)
const brandPrimaryColor = computed(() => brand?.value?.primaryColor || '#667eea')

// 注入自定义 CSS（响应式）
useHead(() => {
  const css = brand?.value?.customCss
  return css ? { style: [{ innerHTML: css }] } : {}
})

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

// 仅允许站内相对路径跳转，防止开放重定向
const isSafeRedirect = (url: string) => {
  if (!url) return false
  return url.startsWith('/') && !url.startsWith('//')
}

// 子项目验证方式配置（按 client_id 从后端获取）
const clientConfig = ref({
  enablePassword: 1,
  enableEmail: 1,
  enablePhone: 0,
  enableGithub: 0,
  enableGoogle: 0,
  enableApple: 0,
  enableCloudflare: 0,
  enableVercel: 0
})

const loginMode = ref<'password' | 'phone'>('password')

// 是否显示密码/手机号表单
const showPasswordForm = computed(() => {
  return !!clientConfig.value.enablePassword && (loginMode.value === 'password' || !clientConfig.value.enablePhone)
})
const showPhoneForm = computed(() => {
  return !!clientConfig.value.enablePhone && (loginMode.value === 'phone' || !clientConfig.value.enablePassword)
})

// 加载子项目验证方式配置
const loadClientConfig = async () => {
  try {
    const clientId = route.query.client_id as string
    if (clientId) {
      const data: any = await $fetch('/api/auth/client-config', { params: { client_id: clientId } })
      clientConfig.value = {
        enablePassword: data.enablePassword ? 1 : 0,
        enableEmail: data.enableEmail ? 1 : 0,
        enablePhone: data.enablePhone ? 1 : 0,
        enableGithub: data.enableGithub ? 1 : 0,
        enableGoogle: data.enableGoogle ? 1 : 0,
        enableApple: data.enableApple ? 1 : 0,
        enableCloudflare: data.enableCloudflare ? 1 : 0,
        enableVercel: data.enableVercel ? 1 : 0
      }
      // 如果密码登录未启用但手机号登录启用，自动切到手机号模式
      if (!data.enablePassword && data.enablePhone) {
        loginMode.value = 'phone'
      }
    }
  } catch {
    // 加载失败时使用默认配置（密码+邮件启用）
  }
}

// 从 API 动态获取全局启用的 provider 列表（包含图标和名称）
const enabledProviderList = ref<Array<{ key: string; name: string; icon: string; color: string }>>([])

// 过滤启用的 provider：需要同时满足「全局启用」和「子项目启用」
const enabledProviders = computed(() => {
  return enabledProviderList.value.filter(p => {
    // 子项目配置项映射（仅 github/google/apple/cloudflare/vercel 有独立开关）
    const clientFlagMap: Record<string, string> = {
      github: 'enableGithub',
      google: 'enableGoogle',
      apple: 'enableApple',
      cloudflare: 'enableCloudflare',
      vercel: 'enableVercel'
    }

    const flagName = clientFlagMap[p.key]
    if (flagName) {
      return !!clientConfig.value[flagName as keyof typeof clientConfig.value]
    }
    // 无子项目配置项的 provider：全局启用即显示
    return true
  })
})
const hasOAuthProviders = computed(() => enabledProviders.value.length > 0)

// 加载全局启用的 provider 列表
const loadEnabledProviders = async () => {
  try {
    const data = await $fetch('/api/auth/oauth-providers')
    enabledProviderList.value = (data as any[]).map((p: any) => ({
      key: p.key,
      name: p.name,
      icon: p.icon,
      color: p.color
    }))
  } catch {
    // 加载失败时静默处理，不显示第三方登录按钮
  }
}

onMounted(() => {
  ensureTurnstile()
  // 并行加载：OAuth provider 列表 和 子项目验证配置 互不依赖
  Promise.all([
    loadEnabledProviders(),
    loadClientConfig()
  ]).catch(() => {})
})

onUnmounted(() => {
  if (cooldownTimer) clearInterval(cooldownTimer)
})

const handleOAuthLogin = (provider: string) => {
  loading.value = true
  const redirect = route.query.redirect as string
  const clientId = route.query.client_id as string
  const redirectUri = route.query.redirect_uri as string
  const state = route.query.state as string
  const scope = route.query.scope as string

  let oauthUrl = `/api/auth/oauth/${provider}`
  if (clientId && redirectUri) {
    const inner = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      state: state || '',
      scope: scope || 'basic'
    })
    const outer = new URLSearchParams({ redirect: `/oauth/authorize?${inner.toString()}` })
    oauthUrl += `?${outer.toString()}`
  } else if (redirect && isSafeRedirect(redirect)) {
    oauthUrl += `?${new URLSearchParams({ redirect }).toString()}`
  }

  window.location.href = oauthUrl
}

// 登录成功后的统一跳转逻辑
const redirectAfterLogin = async () => {
  const redirect = route.query.redirect as string
  const clientId = route.query.client_id as string
  const redirectUri = route.query.redirect_uri as string
  const state = route.query.state as string
  const scope = route.query.scope as string

  if (clientId && redirectUri) {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      state: state || '',
      scope: scope || 'basic'
    })
    await navigateTo(`/oauth/authorize?${params.toString()}`)
  } else if (redirect && isSafeRedirect(redirect)) {
    await navigateTo(redirect)
  } else {
    await navigateTo('/admin')
  }
}

// 表单提交入口（共享按钮调用）
const submitForm = () => {
  if (showPasswordForm.value) {
    handleSubmit()
  } else if (showPhoneForm.value) {
    handlePhoneLogin()
  }
}

// 密码登录
const handleSubmit = async () => {
  if (!turnstileToken.value) {
    error.value = '请先完成人机验证'
    return
  }

  loading.value = true
  error.value = ''
  phoneMessage.value = ''

  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { username: username.value, password: password.value, turnstileToken: turnstileToken.value }
    })

    await redirectAfterLogin()
  } catch (e: any) {
    error.value = e.data?.message || '登录失败，请稍后再试'
    const w = window as any
    if (w.hcaptcha && hcaptchaWidgetId) w.hcaptcha.reset(hcaptchaWidgetId)
    turnstileToken.value = ''
  } finally {
    loading.value = false
  }
}

// 发送手机验证码
const handleSendCode = async () => {
  if (!phone.value || !/^1[3-9]\d{9}$/.test(phone.value)) {
    error.value = '请输入有效的手机号'
    return
  }

  sendingCode.value = true
  error.value = ''
  phoneMessage.value = ''

  try {
    const data: any = await $fetch('/api/auth/send-phone-code', {
      method: 'POST',
      body: { phone: phone.value }
    })

    // 开发模式下后端会返回 debugCode
    if (data.debugCode) {
      phoneMessage.value = `验证码: ${data.debugCode}（开发模式）`
    } else {
      phoneMessage.value = '验证码已发送，请查收短信'
    }

    // 开始 60 秒倒计时
    smsCooldown.value = 60
    cooldownTimer = setInterval(() => {
      smsCooldown.value--
      if (smsCooldown.value <= 0 && cooldownTimer) {
        clearInterval(cooldownTimer)
        cooldownTimer = null
      }
    }, 1000)
  } catch (e: any) {
    error.value = e.data?.message || '验证码发送失败'
  } finally {
    sendingCode.value = false
  }
}

// 手机号验证码登录
const handlePhoneLogin = async () => {
  if (!turnstileToken.value) {
    error.value = '请先完成人机验证'
    return
  }
  if (!phone.value || !phoneCode.value) {
    error.value = '请输入手机号和验证码'
    return
  }

  loading.value = true
  error.value = ''
  phoneMessage.value = ''

  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: {
        phone: phone.value,
        code: phoneCode.value,
        turnstileToken: turnstileToken.value
      }
    })

    await redirectAfterLogin()
  } catch (e: any) {
    error.value = e.data?.message || '登录失败，请稍后再试'
    const w = window as any
    if (w.hcaptcha && hcaptchaWidgetId) w.hcaptcha.reset(hcaptchaWidgetId)
    turnstileToken.value = ''
  } finally {
    loading.value = false
  }
}</script>
