<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-text-800">事件管理</h1>
        <p class="text-sm text-text-500 mt-1">管理 Webhook 配置与查看事件日志</p>
      </div>

      <!-- 标签页切换 -->
      <div class="flex gap-1 mb-6 border-b" style="border-color: #ebebeb">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          @click="activeTab = tab.key"
          class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors"
          :class="activeTab === tab.key ? 'border-brand-500 text-brand-600' : 'border-transparent text-text-500 hover:text-text-700'"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Webhook 配置 -->
      <div v-if="activeTab === 'webhooks'">
        <div class="card p-4 mb-6 flex items-center gap-4">
          <div class="flex-1"></div>
          <button @click="openCreate" class="btn-primary text-sm">
            <svg class="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
            创建 Webhook
          </button>
        </div>

        <div class="card overflow-hidden">
          <div v-if="webhookLoading" class="flex items-center justify-center py-20">
            <svg class="animate-spin h-8 w-8 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
          </div>
          <table v-else class="w-full">
            <thead>
              <tr>
                <th class="table-header">名称</th>
                <th class="table-header">回调 URL</th>
                <th class="table-header">订阅事件</th>
                <th class="table-header">状态</th>
                <th class="table-header">创建时间</th>
                <th class="table-header text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="wh in webhookList" :key="wh.id" class="table-row border-t" style="border-color: #ebebeb">
                <td class="table-cell font-medium">{{ wh.name }}</td>
                <td class="table-cell text-xs text-text-500 max-w-[220px] truncate" :title="wh.url">{{ wh.url }}</td>
                <td class="table-cell">
                  <div class="flex flex-wrap gap-1">
                    <span v-for="evt in wh.events" :key="evt" class="inline-block px-2 py-0.5 text-xs rounded-full bg-brand-100 text-brand-700 font-medium">{{ evt }}</span>
                  </div>
                </td>
                <td class="table-cell">
                  <span class="badge" :class="wh.enabled === 1 ? 'badge-success' : 'badge-danger'">{{ wh.enabled === 1 ? '启用' : '禁用' }}</span>
                </td>
                <td class="table-cell text-text-500">{{ formatDate(wh.createdAt ?? 0) }}</td>
                <td class="table-cell text-right">
                  <button @click="editWebhook(wh)" class="text-brand-500 hover:text-brand-700 text-sm font-medium mr-3">编辑</button>
                  <button @click="deleteWebhook(wh.id)" class="text-error-500 hover:text-error-700 text-sm font-medium">删除</button>
                </td>
              </tr>
              <tr v-if="webhookList.length === 0">
                <td colspan="6" class="px-6 py-16 text-center text-text-400">暂无 Webhook 配置</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p v-if="webhookError" class="mt-4 text-sm text-center bg-error-50 text-error-600 py-2.5 rounded-lg">{{ webhookError }}</p>
      </div>

      <!-- 事件日志 -->
      <div v-if="activeTab === 'logs'">
        <div class="card overflow-hidden">
          <div v-if="eventLoading" class="flex items-center justify-center py-20">
            <svg class="animate-spin h-8 w-8 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
          </div>
          <table v-else class="w-full">
            <thead>
              <tr>
                <th class="table-header">事件名称</th>
                <th class="table-header">用户 ID</th>
                <th class="table-header">数据</th>
                <th class="table-header">时间</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="evt in eventList" :key="evt.id" class="table-row border-t" style="border-color: #ebebeb">
                <td class="table-cell">
                  <span class="inline-block px-2 py-0.5 text-xs rounded-full bg-brand-100 text-brand-700 font-medium">{{ evt.eventName }}</span>
                </td>
                <td class="table-cell font-mono text-xs text-text-500">{{ evt.userId || '-' }}</td>
                <td class="table-cell text-xs text-text-500 max-w-[300px] truncate">{{ evt.payload ? JSON.stringify(evt.payload) : '-' }}</td>
                <td class="table-cell text-text-500">{{ formatDate(evt.createdAt ?? 0) }}</td>
              </tr>
              <tr v-if="eventList.length === 0">
                <td colspan="4" class="px-6 py-16 text-center text-text-400">暂无事件记录</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p v-if="eventError" class="mt-4 text-sm text-center bg-error-50 text-error-600 py-2.5 rounded-lg">{{ eventError }}</p>

        <!-- 分页 -->
        <div class="flex items-center justify-between mt-6">
          <span class="text-sm text-text-500">第 {{ eventPage }} 页，共 {{ eventTotal }} 条</span>
          <div class="flex gap-2">
            <button @click="eventPage--" :disabled="eventPage <= 1 || eventLoading" class="btn-secondary text-sm">上一页</button>
            <button @click="eventPage++" :disabled="eventPage * eventLimit >= eventTotal || eventLoading" class="btn-secondary text-sm">下一页</button>
          </div>
        </div>
      </div>

      <!-- 创建/编辑 Webhook 弹窗 -->
      <div v-if="showModal" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="showModal = false"></div>
        <div class="relative card p-6 w-full max-w-md animate-fade-in-up">
          <h2 class="text-lg font-semibold text-text-800 mb-5">{{ editingWebhook ? '编辑 Webhook' : '创建 Webhook' }}</h2>
          <form @submit.prevent="saveWebhook">
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">名称</label>
              <input v-model="form.name" type="text" class="input-field" placeholder="例如：我的应用通知" required />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">回调 URL</label>
              <input v-model="form.url" type="url" class="input-field" placeholder="https://example.com/webhook" required />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">签名密钥（可选）</label>
              <input v-model="form.secret" type="text" class="input-field" placeholder="用于 HMAC-SHA256 签名验证" />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">订阅事件</label>
              <div class="space-y-2 mt-1">
                <label v-for="evt in availableEvents" :key="evt" class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" :value="evt" v-model="form.events" class="w-4 h-4 rounded border-border text-brand-500 focus:ring-brand-500" />
                  <span class="text-sm text-text-700">{{ evt }}</span>
                </label>
              </div>
            </div>
            <div class="mb-6">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" v-model="form.enabled" class="w-4 h-4 rounded border-border text-brand-500 focus:ring-brand-500" />
                <span class="text-sm text-text-700">启用</span>
              </label>
            </div>
            <div class="flex gap-3">
              <button type="button" @click="showModal = false" class="btn-secondary flex-1">取消</button>
              <button type="submit" :disabled="saving" class="btn-primary flex-1">{{ saving ? '保存中...' : '保存' }}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: ['auth']
})

const availableEvents = ['user.register', 'user.login']

const tabs = [
  { key: 'webhooks', label: 'Webhook 配置' },
  { key: 'logs', label: '事件日志' }
]

const activeTab = ref('webhooks')

const { data: webhookData, pending: webhookLoading, error: webhookFetchError, refresh: refreshWebhooks } = useFetch('/api/admin/webhooks', {
  server: false,
  immediate: true
})
const webhookError = computed(() => webhookFetchError.value ? (webhookFetchError.value.data?.message || '获取 Webhook 列表失败') : '')
const webhookList = computed(() => webhookData.value?.webhooks || [])

const eventPage = ref(1)
const eventLimit = 20

const { data: eventData, pending: eventLoading, error: eventFetchError, refresh: refreshEvents } = useFetch('/api/admin/events', {
  server: false,
  immediate: false,
  params: computed(() => ({ page: eventPage.value, limit: eventLimit }))
})
const eventError = computed(() => eventFetchError.value ? (eventFetchError.value.data?.message || '获取事件日志失败') : '')
const eventList = computed(() => eventData.value?.events || [])
const eventTotal = computed(() => eventData.value?.pagination?.total || 0)

onMounted(() => {
  refreshEvents()
})

const showModal = ref(false)
const editingWebhook = ref<any>(null)
const saving = ref(false)

const form = ref({
  name: '',
  url: '',
  secret: '',
  events: [] as string[],
  enabled: true
})

const openCreate = () => {
  editingWebhook.value = null
  form.value = { name: '', url: '', secret: '', events: [], enabled: true }
  showModal.value = true
}

const editWebhook = (wh: any) => {
  editingWebhook.value = wh
  form.value = {
    name: wh.name,
    url: wh.url,
    secret: wh.secret || '',
    events: [...wh.events],
    enabled: wh.enabled === 1
  }
  showModal.value = true
}

const saveWebhook = async () => {
  if (saving.value) return
  saving.value = true
  try {
    if (editingWebhook.value) {
      await $fetch('/api/admin/webhooks', {
        method: 'PUT',
        body: { id: editingWebhook.value.id, ...form.value }
      })
    } else {
      await $fetch('/api/admin/webhooks', {
        method: 'POST',
        body: form.value
      })
    }
    showModal.value = false
    refreshWebhooks()
  } catch (e: any) {
  } finally {
    saving.value = false
  }
}

const deleteWebhook = async (id: string) => {
  if (!confirm('确定要删除该 Webhook 吗？')) return
  try {
    await $fetch(`/api/admin/webhooks?id=${id}`, { method: 'DELETE' })
    refreshWebhooks()
  } catch { /* handled by useFetch */ }
}

const formatDate = (ts: number) => {
  return new Date(ts).toLocaleString('zh-CN')
}

watch(activeTab, (val) => {
  if (val === 'webhooks') refreshWebhooks()
  if (val === 'logs') refreshEvents()
})

watch(eventPage, () => refreshEvents())
</script>
