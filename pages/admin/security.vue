<template>
  <div>
    <div class="mb-8">
      <h1 class="text-2xl font-bold text-text-800">安全策略</h1>
      <p class="text-sm text-text-500 mt-1">配置密码强度、登录锁定、IP 访问控制与会话超时</p>
    </div>

    <div v-if="loading" class="flex items-center justify-center py-20">
      <svg class="animate-spin h-8 w-8 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
    </div>

    <template v-else>
      <!-- 密码策略 -->
      <div class="card p-6 mb-6 animate-fade-in-up">
        <div class="flex items-center gap-2 mb-5">
          <svg class="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"/></svg>
          <h2 class="text-lg font-semibold text-text-800">密码策略</h2>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label class="block text-sm font-medium text-text-600 mb-1.5">最小密码长度</label>
            <input v-model.number="form.minPasswordLength" type="number" min="1" max="128" class="input-field" />
          </div>
          <div class="flex items-end">
            <p class="text-xs text-text-400">注册时将强制校验密码长度不低于此值</p>
          </div>
        </div>

        <div class="mt-5 space-y-3">
          <label class="flex items-center gap-3 cursor-pointer">
            <button type="button" class="toggle" :class="form.requireUppercase ? 'toggle-on' : ''" @click="form.requireUppercase = !form.requireUppercase">
              <span class="toggle-dot"></span>
            </button>
            <span class="text-sm text-text-700">需要大写字母（A-Z）</span>
          </label>
          <label class="flex items-center gap-3 cursor-pointer">
            <button type="button" class="toggle" :class="form.requireLowercase ? 'toggle-on' : ''" @click="form.requireLowercase = !form.requireLowercase">
              <span class="toggle-dot"></span>
            </button>
            <span class="text-sm text-text-700">需要小写字母（a-z）</span>
          </label>
          <label class="flex items-center gap-3 cursor-pointer">
            <button type="button" class="toggle" :class="form.requireNumbers ? 'toggle-on' : ''" @click="form.requireNumbers = !form.requireNumbers">
              <span class="toggle-dot"></span>
            </button>
            <span class="text-sm text-text-700">需要数字（0-9）</span>
          </label>
          <label class="flex items-center gap-3 cursor-pointer">
            <button type="button" class="toggle" :class="form.requireSpecialChars ? 'toggle-on' : ''" @click="form.requireSpecialChars = !form.requireSpecialChars">
              <span class="toggle-dot"></span>
            </button>
            <span class="text-sm text-text-700">需要特殊字符（如 !@#$%^&*）</span>
          </label>
        </div>
      </div>

      <!-- 登录策略 -->
      <div class="card p-6 mb-6 animate-fade-in-up" style="animation-delay: 0.08s">
        <div class="flex items-center gap-2 mb-5">
          <svg class="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"/></svg>
          <h2 class="text-lg font-semibold text-text-800">登录策略</h2>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label class="block text-sm font-medium text-text-600 mb-1.5">最大失败次数</label>
            <input v-model.number="form.maxLoginAttempts" type="number" min="1" max="100" class="input-field" />
            <p class="text-xs text-text-400 mt-1.5">连续登录失败达到此次数后锁定账号</p>
          </div>
          <div>
            <label class="block text-sm font-medium text-text-600 mb-1.5">锁定时长（秒）</label>
            <input v-model.number="form.lockoutDuration" type="number" min="1" class="input-field" />
            <p class="text-xs text-text-400 mt-1.5">锁定后在此时长内禁止登录，默认 900 秒（15 分钟）</p>
          </div>
        </div>
      </div>

      <!-- IP 策略 -->
      <div class="card p-6 mb-6 animate-fade-in-up" style="animation-delay: 0.16s">
        <div class="flex items-center gap-2 mb-5">
          <svg class="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418"/></svg>
          <h2 class="text-lg font-semibold text-text-800">IP 策略</h2>
        </div>

        <div class="mb-5">
          <label class="block text-sm font-medium text-text-600 mb-1.5">访问模式</label>
          <select v-model="form.ipMode" class="input-field">
            <option value="disabled">不限制（disabled）</option>
            <option value="blacklist">黑名单（禁止列表中的 IP 访问）</option>
            <option value="whitelist">白名单（仅允许列表中的 IP 访问）</option>
          </select>
          <p class="text-xs text-text-400 mt-1.5">
            <span v-if="form.ipMode === 'disabled'">当前不限制任何 IP 访问</span>
            <span v-else-if="form.ipMode === 'blacklist'">列表中的 IP 将被拒绝访问</span>
            <span v-else-if="form.ipMode === 'whitelist'">仅列表中的 IP 可访问，请确保包含您当前的 IP</span>
          </p>
        </div>

        <div>
          <label class="block text-sm font-medium text-text-600 mb-1.5">IP 列表（每行一个 IP）</label>
          <textarea v-model="ipListText" class="input-field font-mono text-sm" rows="6" placeholder="192.168.1.1&#10;10.0.0.0/24"></textarea>
          <p class="text-xs text-text-400 mt-1.5">每行一个 IP 地址，留空表示不配置任何 IP</p>
        </div>
      </div>

      <!-- 会话策略 -->
      <div class="card p-6 mb-6 animate-fade-in-up" style="animation-delay: 0.24s">
        <div class="flex items-center gap-2 mb-5">
          <svg class="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          <h2 class="text-lg font-semibold text-text-800">会话策略</h2>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label class="block text-sm font-medium text-text-600 mb-1.5">会话超时（秒）</label>
            <input v-model.number="form.sessionTimeout" type="number" min="60" class="input-field" />
          </div>
          <div class="flex items-end">
            <p class="text-xs text-text-400">登录后会话保持时长，默认 7200 秒（2 小时）</p>
          </div>
        </div>
      </div>

      <!-- 操作区 -->
      <div class="flex items-center justify-end gap-3">
        <p v-if="successMsg" class="text-sm text-success-600 mr-auto">{{ successMsg }}</p>
        <p v-if="errorMsg" class="text-sm text-error-600 mr-auto">{{ errorMsg }}</p>
        <button @click="loadPolicy" :disabled="saving" class="btn-secondary text-sm">重置</button>
        <button @click="savePolicy" :disabled="saving" class="btn-primary text-sm">
          <svg v-if="!saving" class="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>
          {{ saving ? '保存中...' : '保存配置' }}
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'admin',
  middleware: ['auth']
})

const loading = ref(true)
const saving = ref(false)
const errorMsg = ref('')
const successMsg = ref('')

const form = ref({
  minPasswordLength: 8,
  requireUppercase: false,
  requireLowercase: false,
  requireNumbers: false,
  requireSpecialChars: false,
  maxLoginAttempts: 5,
  lockoutDuration: 900,
  ipMode: 'disabled',
  sessionTimeout: 7200
})

const ipListText = ref('')

const loadPolicy = async () => {
  loading.value = true
  errorMsg.value = ''
  successMsg.value = ''
  try {
    const data = await $fetch('/api/admin/security')
    form.value = {
      minPasswordLength: data.minPasswordLength ?? 8,
      requireUppercase: !!data.requireUppercase,
      requireLowercase: !!data.requireLowercase,
      requireNumbers: !!data.requireNumbers,
      requireSpecialChars: !!data.requireSpecialChars,
      maxLoginAttempts: data.maxLoginAttempts ?? 5,
      lockoutDuration: data.lockoutDuration ?? 900,
      ipMode: data.ipMode ?? 'disabled',
      sessionTimeout: data.sessionTimeout ?? 7200
    }
    ipListText.value = Array.isArray(data.ipList) ? data.ipList.join('\n') : ''
  } catch (e: any) {
    errorMsg.value = e.data?.message || '加载安全策略失败'
  } finally {
    loading.value = false
  }
}

const savePolicy = async () => {
  if (saving.value) return
  saving.value = true
  errorMsg.value = ''
  successMsg.value = ''
  try {
    const ipList = ipListText.value
      .split('\n')
      .map(ip => ip.trim())
      .filter(Boolean)

    await $fetch('/api/admin/security', {
      method: 'PUT',
      body: {
        ...form.value,
        ipList
      }
    })
    successMsg.value = '安全策略已保存'
  } catch (e: any) {
    errorMsg.value = e.data?.message || '保存安全策略失败'
  } finally {
    saving.value = false
  }
}

onMounted(loadPolicy)
</script>
