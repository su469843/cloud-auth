<template>
  <div>
    <div class="mb-8">
      <h1 class="text-2xl font-bold text-text-800">品牌化设置</h1>
      <p class="text-sm text-text-500 mt-1">自定义登录页面、系统标题、颜色主题和样式</p>
    </div>

    <div v-if="loading" class="flex items-center justify-center py-20">
      <svg class="animate-spin h-8 w-8 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
    </div>

    <template v-else>
      <!-- 预览卡片 -->
      <div class="card p-6 mb-6 animate-fade-in-up">
        <div class="flex items-center gap-2 mb-5">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" :style="{ color: form.primaryColor }">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
          </svg>
          <h2 class="text-lg font-semibold text-text-800">实时预览</h2>
        </div>
        <div class="p-6 rounded-xl border-2" :style="{ borderColor: form.primaryColor + '40', background: form.primaryColor + '08' }">
          <div class="flex items-center gap-4">
            <div v-if="form.logoUrl" class="w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center bg-white">
              <img :src="form.logoUrl" alt="Logo" class="max-w-full max-h-full object-contain" />
            </div>
            <div v-else class="w-16 h-16 rounded-2xl flex items-center justify-center" :style="{ background: `linear-gradient(135deg, ${form.primaryColor}, ${adjustColor(form.primaryColor, 20)})` }">
              <svg class="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            </div>
            <div>
              <h3 class="text-xl font-bold" :style="{ color: form.primaryColor }">{{ form.appName || '统一认证中心' }}</h3>
              <p class="text-sm text-text-500">企业统一单点登录平台</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 品牌基本信息 -->
      <div class="card p-6 mb-6 animate-fade-in-up" style="animation-delay: 0.08s">
        <div class="flex items-center gap-2 mb-5">
          <svg class="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
          <h2 class="text-lg font-semibold text-text-800">基本信息</h2>
        </div>

        <div class="space-y-5">
          <div>
            <label class="block text-sm font-medium text-text-600 mb-1.5">应用名称</label>
            <input v-model="form.appName" type="text" class="input-field" placeholder="统一认证中心" />
            <p class="text-xs text-text-400 mt-1.5">显示在浏览器标题、登录页面和导航栏</p>
          </div>

          <div>
            <label class="block text-sm font-medium text-text-600 mb-1.5">Logo URL</label>
            <input v-model="form.logoUrl" type="url" class="input-field" placeholder="https://example.com/logo.png" />
            <p class="text-xs text-text-400 mt-1.5">留空则显示默认图标，建议使用 PNG 或 SVG 格式</p>
          </div>

          <div>
            <label class="block text-sm font-medium text-text-600 mb-1.5">主色调</label>
            <div class="flex items-center gap-3">
              <input v-model="form.primaryColor" type="color" class="w-12 h-10 rounded border border-border cursor-pointer" />
              <input v-model="form.primaryColor" type="text" class="input-field font-mono" placeholder="#C96442" />
            </div>
            <p class="text-xs text-text-400 mt-1.5">用于按钮、链接和强调色，影响整个系统风格</p>
          </div>
        </div>
      </div>

      <!-- 自定义 CSS -->
      <div class="card p-6 mb-6 animate-fade-in-up" style="animation-delay: 0.16s">
        <div class="flex items-center gap-2 mb-5">
          <svg class="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"/></svg>
          <h2 class="text-lg font-semibold text-text-800">自定义 CSS</h2>
        </div>

        <div>
          <textarea v-model="form.customCss" class="input-field font-mono text-sm" rows="8" placeholder="/* 在这里输入自定义 CSS，会注入到页面 */
/* 例如：修改登录页背景
body {
  background: #f0f0f0;
}
*/"></textarea>
          <p class="text-xs text-text-400 mt-1.5">自定义 CSS 会注入到所有页面，可用于深度定制样式</p>
        </div>
      </div>

      <!-- 操作区 -->
      <div class="flex items-center justify-end gap-3">
        <p v-if="successMsg" class="text-sm text-success-600 mr-auto">{{ successMsg }}</p>
        <p v-if="errorMsg" class="text-sm text-error-600 mr-auto">{{ errorMsg }}</p>
        <button @click="loadBrand" :disabled="saving" class="btn-secondary text-sm">重置</button>
        <button @click="saveBrand" :disabled="saving" class="btn-primary text-sm" :style="{ background: form.primaryColor, borderColor: form.primaryColor }">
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

interface BrandForm {
  appName: string
  logoUrl: string | null
  primaryColor: string
  customCss: string | null
}

const form = ref<BrandForm>({
  appName: '统一认证中心',
  logoUrl: null,
  primaryColor: '#C96442',
  customCss: null
})

const adjustColor = (hex: string, amount: number): string => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!result) return hex
  const r = Math.max(0, Math.min(255, parseInt(result[1]!, 16) + amount))
  const g = Math.max(0, Math.min(255, parseInt(result[2]!, 16) + amount))
  const b = Math.max(0, Math.min(255, parseInt(result[3]!, 16) + amount))
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)
}

const loadBrand = async () => {
  loading.value = true
  errorMsg.value = ''
  successMsg.value = ''
  try {
    const data = await $fetch('/api/admin/brand')
    form.value = {
      appName: data.appName ?? '统一认证中心',
      logoUrl: data.logoUrl ?? null,
      primaryColor: data.primaryColor ?? '#C96442',
      customCss: data.customCss ?? null
    }
  } catch (e: any) {
    errorMsg.value = e.data?.message || '加载品牌配置失败'
  } finally {
    loading.value = false
  }
}

const saveBrand = async () => {
  if (saving.value) return
  saving.value = true
  errorMsg.value = ''
  successMsg.value = ''
  try {
    await $fetch('/api/admin/brand', {
      method: 'PUT',
      body: {
        appName: form.value.appName,
        logoUrl: form.value.logoUrl,
        primaryColor: form.value.primaryColor,
        customCss: form.value.customCss
      }
    })
    successMsg.value = '品牌配置已保存'
  } catch (e: any) {
    errorMsg.value = e.data?.message || '保存品牌配置失败'
  } finally {
    saving.value = false
  }
}

onMounted(loadBrand)
</script>
