<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-text-800">应用管理</h1>
        <p class="text-sm text-text-500 mt-1">管理 OAuth 2.0 客户端应用</p>
      </div>

      <!-- 工具栏 -->
      <div class="card p-4 mb-6 flex items-center gap-4">
        <div class="relative flex-1 max-w-xs">
          <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
          <input v-model="search" type="text" placeholder="搜索应用..." class="input-field pl-10" @keyup.enter="loadClients" />
        </div>
        <button @click="loadClients" class="btn-secondary text-sm">搜索</button>
        <div class="flex-1"></div>
        <button @click="openCreate" class="btn-primary text-sm">
          <svg class="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          创建应用
        </button>
      </div>

      <!-- 表格 -->
      <div class="card overflow-hidden">
        <div v-if="loading" class="flex items-center justify-center py-20">
          <svg class="animate-spin h-8 w-8 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
        </div>
        <table v-else class="w-full">
          <thead>
            <tr>
              <th class="table-header">应用名称</th>
              <th class="table-header">Client ID</th>
              <th class="table-header">可见范围</th>
              <th class="table-header">状态</th>
              <th class="table-header">创建时间</th>
              <th class="table-header text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="client in clients" :key="client.id" class="table-row border-t" style="border-color: #ebebeb">
              <td class="table-cell font-medium">
                <NuxtLink :to="`/admin/clients/${client.id}`" class="text-brand-500 hover:text-brand-700 hover:underline">
                  {{ client.name }}
                </NuxtLink>
              </td>
              <td class="table-cell font-mono text-xs text-text-500 max-w-[180px] truncate" :title="client.clientId">{{ client.clientId }}</td>
              <td class="table-cell text-xs text-text-500">
                <span class="badge" :class="visibilityBadgeClass(client.visibility)">
                  {{ visibilityLabel(client.visibility) }}
                </span>
              </td>
              <td class="table-cell"><span class="badge" :class="client.enabled === '启用' ? 'badge-success' : 'badge-danger'">{{ client.enabled }}</span></td>
              <td class="table-cell text-text-500">{{ formatDate(client.createdAt) }}</td>
              <td class="table-cell text-right">
                <NuxtLink :to="`/admin/clients/${client.id}`" class="text-brand-500 hover:text-brand-700 text-sm font-medium mr-3">详情</NuxtLink>
                <button @click="deleteClient(client.id)" class="text-error-500 hover:text-error-700 text-sm font-medium">删除</button>
              </td>
            </tr>
            <tr v-if="clients.length === 0">
              <td colspan="6" class="px-6 py-16 text-center text-text-400">暂无应用数据</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="errorMsg" class="mt-4 text-sm text-center bg-error-50 text-error-600 py-2.5 rounded-lg">{{ errorMsg }}</p>

      <!-- 分页 -->
      <div class="flex items-center justify-between mt-6">
        <span class="text-sm text-text-500">第 {{ page }} 页</span>
        <div class="flex gap-2">
          <button @click="page--" :disabled="page <= 1 || loading" class="btn-secondary text-sm">上一页</button>
          <button @click="page++" :disabled="clients.length < limit || loading" class="btn-secondary text-sm">下一页</button>
        </div>
      </div>

      <!-- 创建弹窗 -->
      <div v-if="showModal" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="showModal = false"></div>
        <div class="relative card p-6 w-full max-w-md animate-fade-in-up">
          <h2 class="text-lg font-semibold text-text-800 mb-5">创建应用</h2>
          <form @submit.prevent="saveClient">
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">应用名称</label>
              <input v-model="form.name" type="text" class="input-field" required placeholder="如：我的网站" />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">应用类型</label>
              <select v-model="form.appType" class="input-field">
                <option value="web">网页应用</option>
                <option value="spa">单点应用（SSO）</option>
                <option value="mobile">移动端应用</option>
              </select>
              <p class="text-xs text-text-400 mt-1">
                <template v-if="form.appType === 'web'">标准 OAuth 2.0 授权码流程，适用于服务端渲染网站</template>
                <template v-else-if="form.appType === 'spa'">单点登录，适用于多个应用共享同一身份认证</template>
                <template v-else>使用 PKCE 流程，适用于原生移动 App，无需 Client Secret</template>
              </p>
            </div>
            <p class="text-xs text-text-500 mb-4 p-3 bg-bg-200 rounded-lg">
              创建完成后将自动生成 APP ID 和 APP Secret，随后可在详情页配置回调地址等。
            </p>
            <div class="flex gap-3">
              <button type="button" @click="showModal = false" class="btn-secondary flex-1">取消</button>
              <button type="submit" :disabled="saving" class="btn-primary flex-1">{{ saving ? '创建中...' : '创建应用' }}</button>
            </div>
          </form>
          <div v-if="createdClient" class="mt-4 p-4 rounded-xl bg-success-50 border border-success-200">
            <p class="font-semibold text-success-700 mb-2">应用创建成功</p>
            <p class="text-sm text-text-600">APP ID: <code class="font-mono bg-white px-1.5 py-0.5 rounded text-xs">{{ createdClient.clientId }}</code></p>
            <p class="text-sm text-text-600 mt-1">APP Secret: <code class="font-mono bg-white px-1.5 py-0.5 rounded text-xs">{{ createdClient.clientSecret }}</code></p>
            <p class="text-xs text-error-500 mt-2">请妥善保存 APP Secret，关闭后将无法再次查看完整内容</p>
            <NuxtLink :to="redirectUrl" class="btn-primary text-sm mt-3 inline-block">前往应用详情配置 →</NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: ['auth']
})

const router = useRouter()
const clients = ref<any[]>([])
const search = ref('')
const page = ref(1)
const limit = 20
const showModal = ref(false)
const createdClient = ref<any>(null)
const redirectUrl = ref('')
const loading = ref(false)
const errorMsg = ref('')
const saving = ref(false)
let requestId = 0

const form = ref({
  name: '',
  appType: 'web'
})

const visibilityLabel = (v: string | null) => {
  if (v === 'web') return 'Web 端'
  if (v === 'mobile') return '移动端'
  return '全部'
}

const visibilityBadgeClass = (v: string | null) => {
  if (v === 'web') return 'badge-info'
  if (v === 'mobile') return 'badge-warning'
  return 'badge-success'
}

const loadClients = async () => {
  const currentId = ++requestId
  loading.value = true
  errorMsg.value = ''
  try {
    const response = await $fetch('/api/admin/clients', { params: { page: page.value, limit, search: search.value } })
    if (currentId === requestId) clients.value = response.clients
  } catch (e: any) {
    if (currentId === requestId) errorMsg.value = e.data?.message || '获取应用列表失败'
  } finally {
    if (currentId === requestId) loading.value = false
  }
}

const openCreate = () => {
  createdClient.value = null
  redirectUrl.value = ''
  form.value = {
    name: '',
    appType: 'web'
  }
  showModal.value = true
}

const saveClient = async () => {
  if (saving.value) return
  saving.value = true
  try {
    const body = {
      name: form.value.name,
      appType: form.value.appType
    }

    const response = await $fetch('/api/admin/clients', { method: 'POST', body })
    createdClient.value = response.client
    redirectUrl.value = `${response.redirectUrl}?secret=${encodeURIComponent(response.client.clientSecret)}`
    form.value = {
      name: '',
      appType: 'web'
    }
    loadClients()
  } catch (e: any) {
    errorMsg.value = e.data?.message || '保存应用失败'
  } finally {
    saving.value = false
  }
}

const deleteClient = async (id: string) => {
  if (!confirm('确定要删除该应用吗？')) return
  try {
    await $fetch(`/api/admin/clients?id=${id}`, { method: 'DELETE' })
    loadClients()
  } catch (e: any) {
    errorMsg.value = e.data?.message || '删除应用失败'
  }
}

const formatDate = (date: string) => new Date(date).toLocaleString('zh-CN')

onMounted(loadClients)
watch(page, () => loadClients())
</script>
