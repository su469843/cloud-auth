<template>
  <div class="min-h-screen flex items-center justify-center p-4" style="background: var(--claude-background);">
    <div class="w-full max-w-sm animate-fade-in-up">
      <!-- 品牌区 -->
      <div class="text-center mb-10">
        <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-100/40 mb-5">
          <svg class="w-8 h-8 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
          </svg>
        </div>
        <h1 class="text-4xl font-display text-text-800 tracking-tight">统一认证中心</h1>
        <p class="text-text-400 text-sm mt-2">Enterprise SSO Platform</p>
      </div>

      <!-- 验证卡片 -->
      <div class="card p-8">
        <h2 class="text-lg font-semibold text-text-800 mb-2">邮箱验证</h2>
        <p class="text-sm text-text-400 mb-6">请检查您的邮箱并输入验证码完成验证</p>

        <form @submit.prevent="handleVerify">
          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">邮箱地址</label>
            <input
              v-model="email"
              type="email"
              class="input-field"
              placeholder="example@example.com"
              required
              autocomplete="email"
            />
          </div>

          <div class="mb-6">
            <label class="block text-sm font-medium text-text-600 mb-1.5">验证码</label>
            <input
              v-model="code"
              type="text"
              inputmode="numeric"
              maxlength="6"
              class="input-field text-center tracking-[0.5em]"
              placeholder="000000"
              required
              autocomplete="one-time-code"
            />
          </div>

          <button type="submit" :disabled="loading" class="btn-primary w-full text-base py-3">
            <span v-if="loading" class="flex items-center gap-2">
              <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              验证中...
            </span>
            <span v-else>提交验证</span>
          </button>

          <p v-if="error" class="mt-4 text-sm text-center bg-red-50 text-red-600 py-2.5 rounded-lg">
            {{ error }}
          </p>
          <p v-if="success" class="mt-4 text-sm text-center bg-success-50 text-success-600 py-2.5 rounded-lg">
            {{ success }}
          </p>
        </form>

        <div class="mt-6 flex items-center justify-between">
          <button
            type="button"
            :disabled="resending"
            @click="handleResend"
            class="text-sm text-brand-500 font-medium hover:underline disabled:opacity-50"
          >
            <span v-if="resending">发送中...</span>
            <span v-else>重新发送</span>
          </button>
          <NuxtLink to="/login" class="text-sm text-text-400 hover:text-text-600">返回登录</NuxtLink>
        </div>
      </div>

      <p class="text-center text-text-400 text-xs mt-6">Powered by Cloud Auth · v1.0</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()

// 若从登录跳转带 query 参数 email 则预填
const email = ref((route.query.email as string) || '')
const code = ref('')
const loading = ref(false)
const resending = ref(false)
const error = ref('')
const success = ref('')

const handleVerify = async () => {
  loading.value = true
  error.value = ''
  success.value = ''

  try {
    const res: any = await $fetch('/api/auth/verify-email', {
      method: 'POST',
      body: { email: email.value, code: code.value }
    })
    success.value = res.message || '邮箱验证成功'
    code.value = ''
  } catch (e: any) {
    error.value = e.data?.message || '验证失败，请稍后再试'
  } finally {
    loading.value = false
  }
}

const handleResend = async () => {
  if (!email.value) {
    error.value = '请先填写邮箱地址'
    return
  }
  resending.value = true
  error.value = ''
  success.value = ''

  try {
    const res: any = await $fetch('/api/auth/send-verification', {
      method: 'POST',
      body: { email: email.value }
    })
    success.value = res.message || '验证邮件已发送，请查收'
    code.value = ''
  } catch (e: any) {
    error.value = e.data?.message || '发送失败，请稍后再试'
  } finally {
    resending.value = false
  }
}
</script>
