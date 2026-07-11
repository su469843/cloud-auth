<template>
  <NuxtLayout name="admin">
    <div>
      <!-- 返回按钮 -->
      <NuxtLink to="/admin/clients" class="inline-flex items-center gap-1 text-sm text-text-500 hover:text-text-700 mb-4">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
        返回应用列表
      </NuxtLink>

      <div v-if="loading" class="flex items-center justify-center py-20">
        <svg class="animate-spin h-8 w-8 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
      </div>

      <div v-else-if="client">
        <!-- 标题区 -->
        <div class="flex items-center gap-4 mb-6">
          <div class="flex-1">
            <h1 class="text-2xl font-bold text-text-800">{{ client.name }}</h1>
            <p class="text-sm text-text-500 mt-1">
              <span class="badge" :class="appTypeBadgeClass">{{ appTypeLabel }}</span>
              <span class="badge ml-2" :class="client.enabled ? 'badge-success' : 'badge-danger'">{{ client.enabled ? '已启用' : '已禁用' }}</span>
            </p>
          </div>
          <button @click="toggleEnabled" :class="['btn-secondary text-sm', client.enabled ? 'text-error-600' : 'text-success-600']">
            {{ client.enabled ? '禁用应用' : '启用应用' }}
          </button>
        </div>

        <!-- 凭证区 -->
        <div class="card p-6 mb-6">
          <h2 class="text-sm font-semibold text-text-500 uppercase tracking-wide mb-4">应用凭证</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs text-text-500 mb-1">APP ID</label>
              <div class="flex items-center gap-2">
                <code class="flex-1 font-mono text-sm bg-bg-200 px-3 py-2 rounded-lg break-all">{{ client.clientId }}</code>
                <button @click="copy(client.clientId)" class="text-text-400 hover:text-brand-500 flex-shrink-0">
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.5a2.25 2.25 0 00-2.25-2.25h-2.5a2.25 2.25 0 01-2.25-2.25v-1.5a2.25 2.25 0 00-2.25-2.25h-1.5"/></svg>
                </button>
              </div>
            </div>
            <div>
              <label class="block text-xs text-text-500 mb-1">APP Secret</label>
              <div class="flex items-center gap-2">
                <code class="flex-1 font-mono text-sm bg-bg-200 px-3 py-2 rounded-lg">{{ showSecret ? plainSecret : client.clientSecret }}</code>
                <button v-if="plainSecret" @click="showSecret = !showSecret" class="text-text-400 hover:text-brand-500 flex-shrink-0">
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
                    <path v-if="!showSecret" stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                    <path v-if="!showSecret" stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path v-if="showSecret" stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                  </svg>
                </button>
                <button @click="copy(showSecret ? plainSecret : client.clientSecret)" class="text-text-400 hover:text-brand-500 flex-shrink-0" :title="'复制'">
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.5a2.25 2.25 0 00-2.25-2.25h-2.5a2.25 2.25 0 01-2.25-2.25v-1.5a2.25 2.25 0 00-2.25-2.25h-1.5"/></svg>
                </button>
                <button @click="resetSecret" class="btn-secondary text-xs px-3 py-1.5 flex-shrink-0">重置 Secret</button>
              </div>
              <p v-if="!plainSecret" class="text-xs text-text-400 mt-1">Secret 已脱敏，仅创建时显示完整内容。可点击「重置 Secret」生成新密钥</p>
              <p v-else class="text-xs text-error-600 mt-1">请立即保存此 Secret，重置后旧 Secret 将立即失效</p>
            </div>
          </div>
        </div>

        <!-- 接入信息 -->
        <div class="card p-6 mb-6">
          <h2 class="text-sm font-semibold text-text-500 uppercase tracking-wide mb-4">接入信息</h2>
          <p class="text-xs text-text-500 mb-3">将以下信息提供给应用方，用于接入 OAuth 登录</p>
          <div class="space-y-2">
            <div v-for="(url, key) in client.endpoints" :key="key" class="flex items-center gap-2">
              <span class="text-xs text-text-500 w-32 flex-shrink-0">{{ endpointLabel(key) }}</span>
              <code class="flex-1 font-mono text-xs bg-bg-200 px-2 py-1.5 rounded break-all">{{ url }}</code>
              <button @click="copy(url)" class="text-text-400 hover:text-brand-500 flex-shrink-0">
                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.5a2.25 2.25 0 00-2.25-2.25h-2.5a2.25 2.25 0 01-2.25-2.25v-1.5a2.25 2.25 0 00-2.25-2.25h-1.5"/></svg>
              </button>
            </div>
          </div>
        </div>

        <!-- 基本配置 -->
        <div class="card p-6 mb-6">
          <h2 class="text-sm font-semibold text-text-500 uppercase tracking-wide mb-4">基本配置</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-text-600 mb-1.5">应用名称</label>
              <input v-model="editForm.name" type="text" class="input-field" />
            </div>
            <div>
              <label class="block text-sm font-medium text-text-600 mb-1.5">应用类型</label>
              <select v-model="editForm.appType" class="input-field" disabled>
                <option value="web">网页应用</option>
                <option value="spa">单点应用（SSO）</option>
                <option value="mobile">移动端应用</option>
              </select>
              <p class="text-xs text-text-400 mt-1">应用类型创建后不可修改</p>
            </div>
            <div class="md:col-span-2">
              <label class="block text-sm font-medium text-text-600 mb-1.5">应用主页地址</label>
              <input v-model="editForm.homepage" type="url" class="input-field" placeholder="https://example.com" />
              <p class="text-xs text-text-400 mt-1">应用方的首页地址，只有此域名的请求才能使用此应用</p>
            </div>
            <div class="md:col-span-2">
              <label class="block text-sm font-medium text-text-600 mb-1.5">回调地址（每行一个）</label>
              <textarea v-model="editForm.redirectUrisText" class="input-field" rows="3" placeholder="https://example.com/callback"></textarea>
              <p class="text-xs text-text-400 mt-1">授权完成后，用户将被重定向到这些地址之一</p>
            </div>
            <div class="md:col-span-2">
              <label class="block text-sm font-medium text-text-600 mb-1.5">描述</label>
              <textarea v-model="editForm.description" class="input-field" rows="2"></textarea>
            </div>
            <div>
              <label class="block text-sm font-medium text-text-600 mb-1.5">权限范围（Scope）</label>
              <input v-model="editForm.scope" type="text" class="input-field" placeholder="basic" />
            </div>
            <div>
              <label class="block text-sm font-medium text-text-600 mb-1.5">应用 Logo URL</label>
              <input v-model="editForm.logoUrl" type="url" class="input-field" placeholder="https://example.com/logo.png" />
            </div>
          </div>
        </div>

        <!-- 验证方式配置 -->
        <div class="card p-6 mb-6">
          <h2 class="text-sm font-semibold text-text-500 uppercase tracking-wide mb-4">验证方式配置</h2>
          <p class="text-xs text-text-500 mb-4">为该应用单独配置可用的登录方式</p>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
            <label v-for="method in verificationMethods" :key="method.key" class="flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors"
              :class="editForm[method.key] ? 'border-brand-300 bg-brand-100' : 'border-border-light hover:bg-bg-200'">
              <input type="checkbox" v-model="editForm[method.key]" class="rounded text-brand-500" />
              <span class="text-sm">{{ method.label }}</span>
            </label>
          </div>
        </div>

        <!-- 保存按钮 -->
        <div class="flex items-center justify-end gap-3 mb-6">
          <p v-if="saveMsg" :class="['text-sm', saveOk ? 'text-success-600' : 'text-error-600']">{{ saveMsg }}</p>
          <button @click="save" :disabled="saving" class="btn-primary px-8">
            {{ saving ? '保存中...' : '保存配置' }}
          </button>
        </div>
      </div>
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: ['auth']
})

const route = useRoute()
const clientId = route.params.id as string

const loading = ref(true)
const saving = ref(false)
const saveMsg = ref('')
const saveOk = ref(false)
const showSecret = ref(false)
const plainSecret = ref('')

const client = ref<any>(null)

const editForm = reactive({
  name: '',
  appType: 'web',
  homepage: '',
  redirectUrisText: '',
  description: '',
  scope: 'basic',
  logoUrl: '',
  enablePassword: true,
  enableEmail: true,
  enablePhone: false,
  enableGithub: false,
  enableGoogle: false,
  enableApple: false,
  enableCloudflare: false,
  enableVercel: false
})

const verificationMethods = [
  { key: 'enablePassword', label: '账号密码' },
  { key: 'enableEmail', label: '邮件验证' },
  { key: 'enablePhone', label: '手机号验证' },
  { key: 'enableGithub', label: 'GitHub' },
  { key: 'enableGoogle', label: 'Google' },
  { key: 'enableApple', label: 'Apple' },
  { key: 'enableCloudflare', label: 'Cloudflare' },
  { key: 'enableVercel', label: 'Vercel' }
] as const

const appTypeLabel = computed(() => {
  const map: Record<string, string> = { web: '网页应用', spa: '单点应用', mobile: '移动端应用' }
  return map[client.value?.appType] || '未知'
})

const appTypeBadgeClass = computed(() => {
  const map: Record<string, string> = { web: 'badge-info', spa: 'badge-success', mobile: 'badge-warning' }
  return map[client.value?.appType] || 'badge-info'
})

const endpointLabel = (key: string): string => {
  const map: Record<string, string> = {
    authEndpoint: '授权端点',
    tokenEndpoint: 'Token 端点',
    userinfoEndpoint: '用户信息端点',
    jwksEndpoint: 'JWKS 端点',
    issuer: 'Issuer',
    discoveryEndpoint: '发现端点',
    logoutEndpoint: '登出端点'
  }
  return map[key] || key
}

const loadClient = async () => {
  loading.value = true
  try {
    const data = await $fetch(`/api/admin/clients/${clientId}`)
    client.value = data

    editForm.name = data.name || ''
    editForm.appType = data.appType || 'web'
    editForm.homepage = data.homepage || ''
    editForm.description = data.description || ''
    editForm.scope = data.scope || 'basic'
    editForm.logoUrl = data.logoUrl || ''

    let uris: string[] = []
    if (data.redirectUris) {
      try { uris = JSON.parse(data.redirectUris) } catch { uris = [] }
    }
    if (uris.length === 0 && data.redirectUri) uris = [data.redirectUri]
    editForm.redirectUrisText = uris.join('\n')

    editForm.enablePassword = data.enablePassword === 1 || data.enablePassword === true
    editForm.enableEmail = data.enableEmail === 1 || data.enableEmail === true
    editForm.enablePhone = data.enablePhone === 1 || data.enablePhone === true
    editForm.enableGithub = data.enableGithub === 1 || data.enableGithub === true
    editForm.enableGoogle = data.enableGoogle === 1 || data.enableGoogle === true
    editForm.enableApple = data.enableApple === 1 || data.enableApple === true
    editForm.enableCloudflare = data.enableCloudflare === 1 || data.enableCloudflare === true
    editForm.enableVercel = data.enableVercel === 1 || data.enableVercel === true

    const secretParam = route.query.secret as string
    if (secretParam) {
      plainSecret.value = secretParam
      showSecret.value = true
    }
  } catch (e: any) {
    if (e?.statusCode === 401 || e?.statusCode === 403) {
      return navigateTo('/login')
    }
    saveMsg.value = e.data?.message || '加载应用失败'
    saveOk.value = false
  } finally {
    loading.value = false
  }
}

const resetSecret = async () => {
  if (!confirm('确定要重置 APP Secret 吗？重置后旧 Secret 将立即失效。')) return
  try {
    const data = await $fetch(`/api/admin/clients/${clientId}`, {
      method: 'PUT',
      body: { regenerateSecret: true }
    })
    if (data.clientSecret) {
      plainSecret.value = data.clientSecret
      showSecret.value = true
    }
    saveMsg.value = 'Secret 已重置'
    saveOk.value = true
    setTimeout(() => { saveMsg.value = '' }, 3000)
  } catch (e: any) {
    saveMsg.value = e.data?.message || '重置失败'
    saveOk.value = false
  }
}

const save = async () => {
  if (saving.value) return
  saving.value = true
  saveMsg.value = ''

  try {
    const redirectUris = editForm.redirectUrisText
      .split('\n')
      .map(u => u.trim())
      .filter(u => u.length > 0)

    await $fetch(`/api/admin/clients/${clientId}`, {
      method: 'PUT',
      body: {
        name: editForm.name,
        homepage: editForm.homepage || null,
        description: editForm.description || null,
        scope: editForm.scope,
        logoUrl: editForm.logoUrl || null,
        redirectUris,
        redirectUri: redirectUris[0] || '',
        enablePassword: editForm.enablePassword,
        enableEmail: editForm.enableEmail,
        enablePhone: editForm.enablePhone,
        enableGithub: editForm.enableGithub,
        enableGoogle: editForm.enableGoogle,
        enableApple: editForm.enableApple,
        enableCloudflare: editForm.enableCloudflare,
        enableVercel: editForm.enableVercel
      }
    })

    saveMsg.value = '保存成功'
    saveOk.value = true
    await loadClient()
    setTimeout(() => { saveMsg.value = '' }, 3000)
  } catch (e: any) {
    saveMsg.value = e.data?.message || '保存失败'
    saveOk.value = false
  } finally {
    saving.value = false
  }
}

const toggleEnabled = async () => {
  try {
    await $fetch(`/api/admin/clients/${clientId}`, {
      method: 'PUT',
      body: { enabled: !client.value.enabled }
    })
    await loadClient()
  } catch (e: any) {
    saveMsg.value = e.data?.message || '操作失败'
    saveOk.value = false
  }
}

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    saveMsg.value = '已复制'
    saveOk.value = true
    setTimeout(() => { saveMsg.value = '' }, 2000)
  } catch {
    // ignore
  }
}

onMounted(loadClient)
</script>
