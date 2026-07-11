<template>
  <div class="min-h-screen flex items-center justify-center p-4" style="background: var(--claude-background);">
    <div class="w-full max-w-md animate-fade-in-up">
      <div class="text-center mb-8">
        <div v-if="brandLogoUrl" class="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4 overflow-hidden bg-white">
          <img :src="brandLogoUrl" alt="Logo" class="max-w-full max-h-full object-contain" />
        </div>
        <div v-else class="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4 bg-brand-100/40">
          <svg class="w-7 h-7 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
          </svg>
        </div>
        <h1 class="text-2xl font-bold text-text-800">{{ brandAppName }}</h1>
      </div>

      <div v-if="loading" class="card p-12 text-center">
        <svg class="animate-spin h-8 w-8 text-brand-500 mx-auto" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
        <p class="text-text-400 mt-4">正在加载授权信息...</p>
      </div>

      <div v-else-if="data" class="card p-8">
        <!-- 应用信息 -->
        <div class="flex items-center gap-4 mb-6 p-4 rounded-xl bg-bg-100">
          <div class="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-brand-100/40">
            <svg class="w-6 h-6 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5"/></svg>
          </div>
          <div>
            <h2 class="font-semibold text-text-800">{{ data.client.name }}</h2>
            <p class="text-sm text-text-400">{{ data.client.description || '请求访问您的账户' }}</p>
          </div>
        </div>

        <!-- 用户信息 -->
        <div class="flex items-center gap-3 mb-6 p-4 rounded-xl bg-brand-100 border border-brand-200">
          <div class="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white bg-brand-500">
            {{ (data.user.nickname || data.user.username).charAt(0).toUpperCase() }}
          </div>
          <div>
            <p class="font-medium text-text-800 text-sm">{{ data.user.nickname || data.user.username }}</p>
            <p class="text-xs text-text-400">{{ data.user.email }}</p>
          </div>
        </div>

        <!-- 权限列表 -->
        <div class="mb-8">
          <p class="text-sm font-medium text-text-600 mb-3">该应用将获取以下权限：</p>
          <div class="space-y-2">
            <div v-if="data.scope.includes('basic')" class="badge badge-default gap-2">
              <svg class="w-3.5 h-3.5 text-success-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>
              基本信息（用户名、昵称）
            </div>
            <div v-if="data.scope.includes('email')" class="badge badge-default gap-2">
              <svg class="w-3.5 h-3.5 text-success-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>
              电子邮箱
            </div>
          </div>
        </div>

        <div class="flex gap-3">
          <button @click="handleReject" :disabled="submitting" class="btn-ghost flex-1 py-3">拒绝</button>
          <button @click="handleApprove" :disabled="submitting" class="btn-primary flex-1 py-3">
            <span v-if="submitting">处理中...</span>
            <span v-else>同意授权</span>
          </button>
        </div>
      </div>

      <p v-else-if="error" class="card p-8 text-center text-red-500">{{ error }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const loading = ref(true)
const submitting = ref(false)
const data = ref<any>(null)
const error = ref('')

// 注入品牌配置
const brand = inject<{ value: { appName?: string; logoUrl?: string | null; primaryColor?: string; customCss?: string } } | null>('brandConfig', null)
const brandAppName = computed(() => brand?.value?.appName || '统一认证中心')
const brandLogoUrl = computed(() => brand?.value?.logoUrl || null)

onMounted(async () => {
  try {
    const response = await $fetch('/api/oauth/authorize', {
      params: {
        client_id: route.query.client_id,
        redirect_uri: route.query.redirect_uri,
        state: route.query.state,
        scope: route.query.scope
      }
    })
    data.value = response
  } catch (e: any) {
    error.value = e.data?.message || '获取授权信息失败'
  } finally {
    loading.value = false
  }
})

const handleApprove = async () => {
  submitting.value = true
  try {
    const response = await $fetch('/api/oauth/authorize', {
      method: 'POST',
      body: {
        client_id: route.query.client_id,
        redirect_uri: route.query.redirect_uri,
        state: route.query.state,
        scope: route.query.scope,
        approved: true,
        csrfToken: data.value?.csrfToken
      }
    })
    // 用 window.location 跳转到回调 URL（回调地址通常跨域，$fetch 无法自动跟随 302）
    if (response.redirectUrl) {
      window.location.href = response.redirectUrl
    }
  } catch (e: any) {
    error.value = e.data?.message || '授权失败'
  } finally {
    submitting.value = false
  }
}

const handleReject = async () => {
  submitting.value = true
  try {
    const response = await $fetch('/api/oauth/authorize', {
      method: 'POST',
      body: {
        client_id: route.query.client_id,
        redirect_uri: route.query.redirect_uri,
        state: route.query.state,
        scope: route.query.scope,
        approved: false,
        csrfToken: data.value?.csrfToken
      }
    })
    if (response.redirectUrl) {
      window.location.href = response.redirectUrl
    }
  } catch (e: any) {
    error.value = e.data?.message || '拒绝授权失败'
  } finally {
    submitting.value = false
  }
}
</script>