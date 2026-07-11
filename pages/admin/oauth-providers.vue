<template>
  <div>
    <div class="mb-8 flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-text-800">社会化登录</h1>
        <p class="text-sm text-text-500 mt-1">点击服务卡片配置 OAuth 登录，支持 Web 端和移动端独立配置</p>
      </div>
      <div class="flex items-center gap-2">
        <button
          v-for="cat in ['all', 'international', 'domestic']"
          :key="cat"
          @click="filterCategory = cat"
          :class="[
            'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
            filterCategory === cat
              ? 'bg-brand-500 text-white'
              : 'bg-bg-200 text-text-600 hover:bg-bg-300'
          ]"
        >
          {{ cat === 'all' ? '全部' : cat === 'international' ? '国际' : '国内' }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="flex items-center justify-center py-20">
      <svg class="animate-spin h-8 w-8 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
    </div>

    <!-- Provider 卡片网格 -->
    <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      <button
        v-for="(provider, idx) in filteredProviders"
        :key="provider.providerKey"
        @click="openConfig(provider)"
        class="card p-5 flex flex-col items-center gap-3 hover:shadow-lg hover:-translate-y-0.5 transition-all animate-fade-in-up relative"
        :style="{ animationDelay: `${idx * 0.03}s` }"
      >
        <!-- 启用标记 -->
        <div v-if="provider.enabled" class="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-success-500 ring-2 ring-success-100"></div>

        <!-- 图标 -->
        <div
          class="w-14 h-14 rounded-2xl flex items-center justify-center"
          :style="{ background: provider.color }"
        >
          <svg class="w-7 h-7 text-white" viewBox="0 0 24 24" fill="currentColor">
            <path :d="provider.icon" />
          </svg>
        </div>

        <!-- 名称 -->
        <div class="text-center">
          <p class="font-semibold text-text-800 text-sm">{{ provider.providerName }}</p>
          <p class="text-xs text-text-400 mt-0.5">
            <span v-if="provider.webConfig">Web</span>
            <span v-if="provider.webConfig && provider.mobileConfig">·</span>
            <span v-if="provider.mobileConfig">Mobile</span>
            <span v-if="!provider.webConfig && !provider.mobileConfig">未配置</span>
          </p>
        </div>

        <!-- 平台标记 -->
        <div class="flex gap-1">
          <span v-if="provider.supportsWeb" :class="['text-[10px] px-1.5 py-0.5 rounded', provider.webConfig ? 'bg-brand-100 text-brand-700' : 'bg-bg-200 text-text-400']">Web</span>
          <span v-if="provider.supportsMobile" :class="['text-[10px] px-1.5 py-0.5 rounded', provider.mobileConfig ? 'bg-brand-100 text-brand-700' : 'bg-bg-200 text-text-400']">Mobile</span>
        </div>
      </button>
    </div>

    <!-- 配置弹窗 -->
    <div v-if="configModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" @click.self="closeConfig">
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-fade-in-up">
        <!-- 弹窗头部 -->
        <div class="flex items-center gap-3 p-6 border-b" style="border-color: #ebebeb">
          <div
            class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            :style="{ background: configModal.provider?.color }"
          >
            <svg class="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
              <path :d="configModal.provider?.icon" />
            </svg>
          </div>
          <div class="flex-1">
            <h2 class="text-lg font-bold text-text-800">{{ configModal.provider?.providerName }}</h2>
            <a :href="configModal.provider?.docsUrl" target="_blank" class="text-xs text-brand-500 hover:underline">
              查看配置文档 →
            </a>
          </div>
          <!-- 全局启用开关 -->
          <label class="flex items-center gap-2 cursor-pointer">
            <button type="button" class="toggle" :class="configForm.enabled ? 'toggle-on' : ''" @click="configForm.enabled = !configForm.enabled">
              <span class="toggle-dot"></span>
            </button>
            <span class="text-xs" :class="configForm.enabled ? 'text-success-600' : 'text-text-400'">
              {{ configForm.enabled ? '已启用' : '已禁用' }}
            </span>
          </label>
          <button @click="closeConfig" class="text-text-400 hover:text-text-600 ml-2">
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <!-- 平台 Tab 切换 -->
        <div class="flex border-b" style="border-color: #ebebeb; padding: 0 24px;">
          <button
            v-if="configModal.provider?.supportsWeb"
            @click="configModal.platform = 'web'"
            :class="[
              'py-3 px-4 text-sm font-medium border-b-2 -mb-px transition-colors',
              configModal.platform === 'web'
                ? 'border-brand-500 text-brand-600'
                : 'border-transparent text-text-400 hover:text-text-600'
            ]"
          >
            Web 端
            <span v-if="configModal.provider?.webConfig" class="ml-1 text-success-500">●</span>
          </button>
          <button
            v-if="configModal.provider?.supportsMobile"
            @click="configModal.platform = 'mobile'"
            :class="[
              'py-3 px-4 text-sm font-medium border-b-2 -mb-px transition-colors',
              configModal.platform === 'mobile'
                ? 'border-brand-500 text-brand-600'
                : 'border-transparent text-text-400 hover:text-text-600'
            ]"
          >
            移动端
            <span v-if="configModal.provider?.mobileConfig" class="ml-1 text-success-500">●</span>
          </button>
        </div>

        <!-- 配置表单 -->
        <div class="p-6 space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-medium text-text-500 mb-1.5">Client ID</label>
              <input
                v-model="currentPlatformForm.clientId"
                type="text"
                class="input-field text-sm py-2"
                placeholder="输入 Client ID"
              />
            </div>
            <div>
              <label class="block text-xs font-medium text-text-500 mb-1.5">Client Secret</label>
              <div class="relative">
                <input
                  v-model="currentPlatformForm.clientSecret"
                  :type="showSecret ? 'text' : 'password'"
                  class="input-field text-sm py-2 pr-10"
                  placeholder="输入 Client Secret"
                />
                <button type="button" class="absolute right-3 top-1/2 -translate-y-1/2 text-text-400 hover:text-text-600" @click="showSecret = !showSecret">
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
                    <path v-if="!showSecret" stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                    <path v-if="!showSecret" stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path v-if="showSecret" stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-text-500 mb-1.5">回调地址（Redirect URI）</label>
            <input
              v-model="currentPlatformForm.redirectUri"
              type="text"
              class="input-field text-sm py-2 font-mono"
              :placeholder="`留空使用默认: ${defaultRedirectUri}`"
            />
            <p class="text-xs text-text-400 mt-1">在 OAuth 服务商后台填写此回调地址</p>
          </div>

          <div class="grid grid-cols-3 gap-4">
            <div>
              <label class="block text-xs font-medium text-text-500 mb-1.5">响应类型</label>
              <select v-model="currentPlatformForm.responseType" class="input-field text-sm py-2">
                <option value="code">code（授权码）</option>
                <option value="token">token（隐式）</option>
                <option value="id_token">id_token</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-text-500 mb-1.5">授权方式</label>
              <select v-model="currentPlatformForm.grantType" class="input-field text-sm py-2">
                <option value="authorization_code">authorization_code</option>
                <option value="implicit">implicit</option>
                <option value="client_credentials">client_credentials</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-text-500 mb-1.5">令牌验证方法</label>
              <select v-model="currentPlatformForm.tokenAuthMethod" class="input-field text-sm py-2">
                <option value="client_secret_post">client_secret_post（Body）</option>
                <option value="client_secret_basic">client_secret_basic（Header）</option>
                <option value="none">none（PKCE）</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-text-500 mb-1.5">Scopes（空格分隔）</label>
            <input
              v-model="currentPlatformForm.scopes"
              type="text"
              class="input-field text-sm py-2"
              placeholder="如：openid profile email"
            />
          </div>

          <!-- 高级配置（可折叠） -->
          <details class="group">
            <summary class="cursor-pointer text-sm text-text-500 hover:text-text-700 flex items-center gap-1">
              <svg class="w-4 h-4 transition-transform group-open:rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>
              高级配置（自定义 OAuth 端点）
            </summary>
            <div class="mt-3 space-y-3">
              <div>
                <label class="block text-xs font-medium text-text-500 mb-1">授权端点 URL</label>
                <input v-model="currentPlatformForm.authUrl" type="text" class="input-field text-sm py-2" :placeholder="configModal.provider?.defaults.authUrl" />
              </div>
              <div>
                <label class="block text-xs font-medium text-text-500 mb-1">Token 端点 URL</label>
                <input v-model="currentPlatformForm.tokenUrl" type="text" class="input-field text-sm py-2" :placeholder="configModal.provider?.defaults.tokenUrl" />
              </div>
              <div>
                <label class="block text-xs font-medium text-text-500 mb-1">用户信息端点 URL</label>
                <input v-model="currentPlatformForm.userinfoUrl" type="text" class="input-field text-sm py-2" :placeholder="configModal.provider?.defaults.userinfoUrl" />
              </div>
            </div>
          </details>

          <!-- 当前平台清除按钮 -->
          <div v-if="isPlatformConfigured" class="pt-2">
            <button
              @click="clearPlatform"
              class="text-xs text-error-500 hover:text-error-700 hover:underline"
            >
              清除{{ configModal.platform === 'web' ? 'Web' : '移动' }}端配置
            </button>
          </div>
        </div>

        <!-- 弹窗底部 -->
        <div class="flex items-center justify-end gap-3 p-6 border-t" style="border-color: #ebebeb; background: #f5f4ee; border-radius: 0 0 16px 16px;">
          <p v-if="saveMessage" :class="['text-sm', saveSuccess ? 'text-success-600' : 'text-error-600']">{{ saveMessage }}</p>
          <button @click="closeConfig" class="px-4 py-2 text-sm text-text-600 hover:bg-bg-200 rounded-lg">取消</button>
          <button @click="saveConfig" :disabled="saving" class="btn-primary text-sm px-6">
            {{ saving ? '保存中...' : '保存配置' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'admin',
  middleware: ['auth']
})

interface ProviderItem {
  providerKey: string
  providerName: string
  icon: string
  color: string
  category: string
  supportsWeb: boolean
  supportsMobile: boolean
  docsUrl: string
  defaults: {
    responseType: string
    grantType: string
    tokenAuthMethod: string
    scopes: string
    authUrl: string
    tokenUrl: string
    userinfoUrl: string
  }
  enabled: boolean
  webConfig: any
  mobileConfig: any
}

interface PlatformForm {
  clientId: string
  clientSecret: string
  redirectUri: string
  responseType: string
  grantType: string
  tokenAuthMethod: string
  scopes: string
  authUrl: string
  tokenUrl: string
  userinfoUrl: string
}

const loading = ref(true)
const providers = ref<ProviderItem[]>([])
const filterCategory = ref('all')
const showSecret = ref(false)
const saving = ref(false)
const saveMessage = ref('')
const saveSuccess = ref(false)

const configModal = reactive({
  show: false,
  provider: null as ProviderItem | null,
  platform: 'web' as 'web' | 'mobile'
})

const configForm = reactive({
  enabled: false,
  web: createEmptyForm(),
  mobile: createEmptyForm()
})

function createEmptyForm(): PlatformForm {
  return {
    clientId: '',
    clientSecret: '',
    redirectUri: '',
    responseType: 'code',
    grantType: 'authorization_code',
    tokenAuthMethod: 'client_secret_post',
    scopes: '',
    authUrl: '',
    tokenUrl: '',
    userinfoUrl: ''
  }
}

const filteredProviders = computed(() => {
  if (filterCategory.value === 'all') return providers.value
  return providers.value.filter(p => p.category === filterCategory.value)
})

const currentPlatformForm = computed(() => {
  return configModal.platform === 'web' ? configForm.web : configForm.mobile
})

const isPlatformConfigured = computed(() => {
  if (!configModal.provider) return false
  return configModal.platform === 'web'
    ? !!configModal.provider.webConfig
    : !!configModal.provider.mobileConfig
})

const defaultRedirectUri = computed(() => {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api/auth/oauth/${configModal.provider?.providerKey}/callback`
  }
  return `/api/auth/oauth/${configModal.provider?.providerKey}/callback`
})

const loadProviders = async () => {
  loading.value = true
  try {
    const data = await $fetch('/api/admin/oauth-providers')
    providers.value = data as ProviderItem[]
  } catch (e: any) {
    console.error('加载 OAuth 配置失败:', e)
  } finally {
    loading.value = false
  }
}

const openConfig = (provider: ProviderItem) => {
  configModal.provider = provider
  configModal.platform = provider.supportsWeb ? 'web' : 'mobile'
  configForm.enabled = provider.enabled

  if (provider.webConfig) {
    configForm.web = {
      clientId: provider.webConfig.clientId || '',
      clientSecret: provider.webConfig.clientSecret || '',
      redirectUri: provider.webConfig.redirectUri || '',
      responseType: provider.webConfig.responseType || provider.defaults.responseType,
      grantType: provider.webConfig.grantType || provider.defaults.grantType,
      tokenAuthMethod: provider.webConfig.tokenAuthMethod || provider.defaults.tokenAuthMethod,
      scopes: provider.webConfig.scopes || provider.defaults.scopes,
      authUrl: provider.webConfig.authUrl || '',
      tokenUrl: provider.webConfig.tokenUrl || '',
      userinfoUrl: provider.webConfig.userinfoUrl || ''
    }
  } else {
    configForm.web = {
      ...createEmptyForm(),
      responseType: provider.defaults.responseType,
      grantType: provider.defaults.grantType,
      tokenAuthMethod: provider.defaults.tokenAuthMethod,
      scopes: provider.defaults.scopes
    }
  }

  if (provider.mobileConfig) {
    configForm.mobile = {
      clientId: provider.mobileConfig.clientId || '',
      clientSecret: provider.mobileConfig.clientSecret || '',
      redirectUri: provider.mobileConfig.redirectUri || '',
      responseType: provider.mobileConfig.responseType || provider.defaults.responseType,
      grantType: provider.mobileConfig.grantType || provider.defaults.grantType,
      tokenAuthMethod: provider.mobileConfig.tokenAuthMethod || provider.defaults.tokenAuthMethod,
      scopes: provider.mobileConfig.scopes || provider.defaults.scopes,
      authUrl: provider.mobileConfig.authUrl || '',
      tokenUrl: provider.mobileConfig.tokenUrl || '',
      userinfoUrl: provider.mobileConfig.userinfoUrl || ''
    }
  } else {
    configForm.mobile = {
      ...createEmptyForm(),
      responseType: provider.defaults.responseType,
      grantType: provider.defaults.grantType,
      tokenAuthMethod: 'none',
      scopes: provider.defaults.scopes
    }
  }

  saveMessage.value = ''
  configModal.show = true
}

const closeConfig = () => {
  configModal.show = false
  configModal.provider = null
  saveMessage.value = ''
}

const saveConfig = async () => {
  if (!configModal.provider || saving.value) return
  saving.value = true
  saveMessage.value = ''

  try {
    const body: any = {
      providerKey: configModal.provider.providerKey,
      enabled: configForm.enabled
    }

    if (configModal.provider.supportsWeb) {
      body.webConfig = { ...configForm.web }
    }
    if (configModal.provider.supportsMobile) {
      body.mobileConfig = { ...configForm.mobile }
    }

    await $fetch('/api/admin/oauth-providers', {
      method: 'PUT',
      body
    })

    saveMessage.value = '保存成功'
    saveSuccess.value = true

    await loadProviders()

    setTimeout(() => {
      saveMessage.value = ''
    }, 3000)
  } catch (e: any) {
    saveMessage.value = e.data?.message || '保存失败'
    saveSuccess.value = false
  } finally {
    saving.value = false
  }
}

const clearPlatform = async () => {
  if (!configModal.provider) return
  if (!confirm(`确定要清除${configModal.platform === 'web' ? 'Web' : '移动'}端配置吗？`)) return

  try {
    await $fetch(`/api/admin/oauth-providers?providerKey=${configModal.provider.providerKey}&platform=${configModal.platform}`, {
      method: 'DELETE'
    })

    if (configModal.platform === 'web') {
      configModal.provider.webConfig = null
      configForm.web = { ...createEmptyForm(), ...configModal.provider.defaults }
    } else {
      configModal.provider.mobileConfig = null
      configForm.mobile = { ...createEmptyForm(), ...configModal.provider.defaults }
    }

    saveMessage.value = '已清除'
    saveSuccess.value = true
    await loadProviders()
    setTimeout(() => { saveMessage.value = '' }, 3000)
  } catch (e: any) {
    saveMessage.value = e.data?.message || '清除失败'
    saveSuccess.value = false
  }
}

onMounted(loadProviders)
</script>
