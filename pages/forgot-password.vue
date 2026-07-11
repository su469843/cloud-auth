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

      <!-- 忘记密码卡片 -->
      <div class="card p-8">
        <h2 class="text-lg font-semibold text-text-800 mb-2">忘记密码</h2>
        <p class="text-sm text-text-400 mb-6">输入您的注册邮箱，我们将向您发送密码重置链接</p>

        <form @submit.prevent="handleSubmit">
          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">邮箱</label>
            <input
              v-model="email"
              type="email"
              class="input-field"
              placeholder="example@example.com"
              required
              autocomplete="email"
            />
          </div>

          <button type="submit" :disabled="loading" class="btn-primary w-full text-base py-3">
            <span v-if="loading" class="flex items-center gap-2">
              <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              发送中...
            </span>
            <span v-else>发送重置邮件</span>
          </button>

          <p v-if="error" class="mt-4 text-sm text-center bg-error-50 text-error-600 py-2.5 rounded-lg">
            {{ error }}
          </p>
          <p v-if="successMsg" class="mt-4 text-sm text-center bg-success-50 text-success-600 py-2.5 rounded-lg">
            {{ successMsg }}
          </p>
        </form>

        <p class="mt-6 text-center text-sm text-text-400">
          <NuxtLink to="/login" class="text-brand-500 font-medium hover:text-brand-600 transition-colors">返回登录</NuxtLink>
        </p>
      </div>

      <p class="text-center text-text-400/60 text-xs mt-6">Powered by Cloud Auth · v1.0</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const email = ref('')
const loading = ref(false)
const error = ref('')
const successMsg = ref('')

const handleSubmit = async () => {
  loading.value = true
  error.value = ''
  successMsg.value = ''

  try {
    const res = await $fetch('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: email.value }
    })
    successMsg.value = (res as any).message || '如果该邮箱已注册，您将收到密码重置邮件'
    email.value = ''
  } catch (e: any) {
    error.value = e.data?.message || '发送失败，请稍后再试'
  } finally {
    loading.value = false
  }
}
</script>
