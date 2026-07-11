<template>
  <div>
    <div class="mb-8">
      <h1 class="text-2xl font-bold text-text-800">邮件配置</h1>
      <p class="text-sm text-text-500 mt-1">管理邮件服务与发送测试邮件</p>
    </div>

    <!-- 邮件服务配置 -->
    <div class="card p-6 mb-6">
      <div class="flex items-center justify-between mb-5">
        <h2 class="text-lg font-semibold text-text-800">邮件服务配置</h2>
        <span v-if="!loadingConfig" class="badge" :class="config.configured ? 'badge-success' : 'badge-danger'">
          {{ config.configured ? '已配置' : '未配置' }}
        </span>
      </div>

      <div v-if="loadingConfig" class="flex items-center justify-center py-10">
        <svg class="animate-spin h-7 w-7 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
      </div>

      <form v-else @submit.prevent="saveConfig" class="space-y-4 max-w-xl">
        <div>
          <label class="block text-sm font-medium text-text-600 mb-1.5">Resend API Key</label>
          <input v-model="configForm.apiKey" type="password" class="input-field" autocomplete="off" :placeholder="config.apiKey ? `当前：${config.apiKey}` : '输入 Resend API Key'" />
          <p class="text-xs text-text-400 mt-1.5">留空则保持原有配置不变</p>
        </div>
        <div>
          <label class="block text-sm font-medium text-text-600 mb-1.5">发件人邮箱</label>
          <input v-model="configForm.fromEmail" type="email" class="input-field" placeholder="noreply@example.com" />
        </div>
        <div class="flex items-center gap-3 pt-1">
          <button type="submit" :disabled="saving" class="btn-primary text-sm">
            <svg v-if="saving" class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
            {{ saving ? '保存中...' : '保存配置' }}
          </button>
        </div>
      </form>

      <div v-if="configMsg" class="mt-4 px-4 py-2.5 rounded-lg text-sm" :class="configSuccess ? 'bg-success-50 text-success-600' : 'bg-error-50 text-error-600'">
        {{ configMsg }}
      </div>
    </div>

    <!-- 发送测试邮件 -->
    <div class="card p-6">
      <h2 class="text-lg font-semibold text-text-800 mb-5">发送测试邮件</h2>
      <form @submit.prevent="sendTest" class="space-y-4 max-w-xl">
        <div>
          <label class="block text-sm font-medium text-text-600 mb-1.5">收件人邮箱</label>
          <input v-model="testForm.to" type="email" class="input-field" placeholder="recipient@example.com" required />
        </div>
        <div class="flex items-center gap-3 pt-1">
          <button type="submit" :disabled="sending" class="btn-primary text-sm">
            <svg v-if="sending" class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
            {{ sending ? '发送中...' : '发送测试邮件' }}
          </button>
        </div>
      </form>

      <div v-if="testResult" class="mt-4 p-4 rounded-lg" :class="testResult.success ? 'bg-success-50 text-success-700' : 'bg-error-50 text-error-700'">
        <div class="flex items-start gap-2">
          <svg v-if="testResult.success" class="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          <svg v-else class="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"/></svg>
          <div class="min-w-0">
            <p class="text-sm font-medium">{{ testResult.success ? '发送成功' : '发送失败' }}</p>
            <p v-if="testResult.message" class="text-sm mt-0.5">{{ testResult.message }}</p>
            <p v-if="testResult.error" class="text-xs mt-1 break-all opacity-80">{{ testResult.error }}</p>
          </div>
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

interface EmailConfigResponse {
  apiKey: string
  fromEmail: string
  configured: boolean
}

interface TestResult {
  success: boolean
  message?: string
  error?: string
}

const loadingConfig = ref(true)
const saving = ref(false)
const sending = ref(false)
const configMsg = ref('')
const configSuccess = ref(false)

const config = ref<EmailConfigResponse>({ apiKey: '', fromEmail: '', configured: false })
const configForm = ref({ apiKey: '', fromEmail: '' })
const testForm = ref({ to: '' })
const testResult = ref<TestResult | null>(null)

const loadConfig = async () => {
  loadingConfig.value = true
  configMsg.value = ''
  try {
    const res = await $fetch<EmailConfigResponse>('/api/admin/email-config')
    config.value = res
    configForm.value.fromEmail = res.fromEmail || ''
    configForm.value.apiKey = ''
  } catch (e: any) {
    configMsg.value = e.data?.message || '获取配置失败'
    configSuccess.value = false
  } finally {
    loadingConfig.value = false
  }
}

const saveConfig = async () => {
  if (saving.value) return
  saving.value = true
  configMsg.value = ''
  try {
    const res = await $fetch<{ success: boolean; message: string }>('/api/admin/email-config', {
      method: 'PUT',
      body: {
        apiKey: configForm.value.apiKey,
        fromEmail: configForm.value.fromEmail
      }
    })
    configMsg.value = res.message || '保存成功'
    configSuccess.value = true
    configForm.value.apiKey = ''
    await loadConfig()
  } catch (e: any) {
    configMsg.value = e.data?.message || '保存失败'
    configSuccess.value = false
  } finally {
    saving.value = false
  }
}

const sendTest = async () => {
  if (sending.value) return
  sending.value = true
  testResult.value = null
  try {
    const res = await $fetch<TestResult>('/api/admin/email-test', {
      method: 'POST',
      body: { to: testForm.value.to }
    })
    testResult.value = {
      success: res.success,
      message: res.message,
      error: res.error
    }
  } catch (e: any) {
    testResult.value = {
      success: false,
      error: e.data?.message || '发送失败'
    }
  } finally {
    sending.value = false
  }
}

onMounted(loadConfig)
</script>
