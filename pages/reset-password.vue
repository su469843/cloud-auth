<template>
  <div class="min-h-screen flex items-center justify-center p-4" style="background: var(--claude-background);">
    <div class="w-full max-w-sm animate-fade-in-up">
      <!-- 品牌区 -->
      <div class="text-center mb-10">
        <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-100/40 mb-5">
          <svg class="w-8 h-8 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
          </svg>
        </div>
        <h1 class="text-4xl font-display text-text-800 tracking-tight">统一认证中心</h1>
        <p class="text-text-400 text-sm mt-2">Enterprise SSO Platform</p>
      </div>

      <!-- 重置密码卡片 -->
      <div class="card p-8">
        <h2 class="text-lg font-semibold text-text-800 mb-6">重置密码</h2>

        <!-- 成功提示 -->
        <div v-if="successMsg" class="text-center">
          <div class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-success-50 mb-4">
            <svg class="w-6 h-6 text-success-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </div>
          <p class="text-sm text-success-600 mb-2">{{ successMsg }}</p>
          <p class="text-sm text-text-400">3 秒后自动跳转登录页...</p>
        </div>

        <!-- 重置表单 -->
        <form v-else @submit.prevent="handleSubmit">
          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">邮箱</label>
            <input
              v-model="email"
              type="email"
              class="input-field"
              :class="{ 'bg-bg-100 cursor-not-allowed': emailReadonly }"
              :readonly="emailReadonly"
              placeholder="example@example.com"
              required
              autocomplete="email"
            />
          </div>

          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">重置码</label>
            <input
              v-model="token"
              type="text"
              class="input-field"
              placeholder="请输入重置码"
              required
            />
          </div>

          <div class="mb-4">
            <label class="block text-sm font-medium text-text-600 mb-1.5">新密码</label>
            <input
              v-model="newPassword"
              type="password"
              class="input-field"
              placeholder="请输入新密码"
              required
              autocomplete="new-password"
            />
          </div>

          <div class="mb-6">
            <label class="block text-sm font-medium text-text-600 mb-1.5">确认密码</label>
            <input
              v-model="confirmPassword"
              type="password"
              class="input-field"
              placeholder="请再次输入新密码"
              required
              autocomplete="new-password"
            />
          </div>

          <button type="submit" :disabled="loading" class="btn-primary w-full text-base py-3">
            <span v-if="loading" class="flex items-center gap-2">
              <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              重置中...
            </span>
            <span v-else>重置密码</span>
          </button>

          <p v-if="error" class="mt-4 text-sm text-center bg-red-50 text-red-600 py-2.5 rounded-lg">
            {{ error }}
          </p>
        </form>

        <p v-if="!successMsg" class="mt-6 text-center text-sm text-text-400">
          <NuxtLink to="/login" class="text-brand-500 font-medium hover:underline">返回登录</NuxtLink>
        </p>
      </div>

      <p class="text-center text-text-400 text-xs mt-6">Powered by Cloud Auth · v1.0</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()

// 从 URL query 预填 email 和 token（邮件链接格式：/reset-password?email=xxx&token=yyy）
const email = ref((route.query.email as string) || '')
const token = ref((route.query.token as string) || '')
const newPassword = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const error = ref('')
const successMsg = ref('')

// 若 email 来自 query 参数则视为只读
const emailReadonly = computed(() => !!route.query.email)

const handleSubmit = async () => {
  error.value = ''

  // 前端校验：两次密码必须一致
  if (newPassword.value !== confirmPassword.value) {
    error.value = '两次输入的密码不一致'
    return
  }

  if (newPassword.value.length === 0) {
    error.value = '请输入新密码'
    return
  }

  loading.value = true

  try {
    const res = await $fetch('/api/auth/reset-password', {
      method: 'POST',
      body: {
        email: email.value,
        token: token.value,
        newPassword: newPassword.value
      }
    })
    successMsg.value = (res as any).message || '密码重置成功'

    // 3 秒后跳转登录页
    setTimeout(() => {
      navigateTo('/login')
    }, 3000)
  } catch (e: any) {
    error.value = e.data?.message || '重置失败，请稍后再试'
  } finally {
    loading.value = false
  }
}
</script>
