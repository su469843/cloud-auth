<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-slate-800">应用管理</h1>
        <p class="text-sm text-slate-500 mt-1">管理 OAuth 2.0 客户端应用</p>
      </div>

      <!-- 工具栏 -->
      <div class="card p-4 mb-6 flex items-center gap-4">
        <div class="relative flex-1 max-w-xs">
          <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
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
        <table class="w-full">
          <thead>
            <tr>
              <th class="table-header">应用名称</th>
              <th class="table-header">Client ID</th>
              <th class="table-header">回调地址</th>
              <th class="table-header">状态</th>
              <th class="table-header">创建时间</th>
              <th class="table-header text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="client in clients" :key="client.id" class="table-row border-t border-slate-100">
              <td class="table-cell font-medium">{{ client.name }}</td>
              <td class="table-cell font-mono text-xs text-slate-500 max-w-[180px] truncate" :title="client.clientId">{{ client.clientId }}</td>
              <td class="table-cell text-xs text-slate-500 max-w-[200px] truncate" :title="client.redirectUri">{{ client.redirectUri }}</td>
              <td class="table-cell"><span class="badge" :class="client.enabled === '启用' ? 'badge-success' : 'badge-danger'">{{ client.enabled }}</span></td>
              <td class="table-cell text-slate-500">{{ formatDate(client.createdAt) }}</td>
              <td class="table-cell text-right">
                <button @click="editClient(client)" class="text-indigo-500 hover:text-indigo-700 text-sm font-medium mr-3">编辑</button>
                <button @click="deleteClient(client.id)" class="text-red-500 hover:text-red-700 text-sm font-medium">删除</button>
              </td>
            </tr>
            <tr v-if="clients.length === 0">
              <td colspan="6" class="px-6 py-16 text-center text-slate-400">暂无应用数据</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 分页 -->
      <div class="flex items-center justify-between mt-6">
        <span class="text-sm text-slate-500">第 {{ page }} 页</span>
        <div class="flex gap-2">
          <button @click="page--; loadClients()" :disabled="page <= 1" class="btn-secondary text-sm">上一页</button>
          <button @click="page++; loadClients()" :disabled="clients.length < limit" class="btn-secondary text-sm">下一页</button>
        </div>
      </div>

      <!-- 创建/编辑弹窗 -->
      <div v-if="showModal" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="showModal = false"></div>
        <div class="relative card p-6 w-full max-w-md animate-fade-in-up">
          <h2 class="text-lg font-semibold text-slate-800 mb-5">{{ editingClient ? '编辑应用' : '创建应用' }}</h2>
          <form @submit.prevent="saveClient">
            <div class="mb-4">
              <label class="block text-sm font-medium text-slate-600 mb-1.5">应用名称</label>
              <input v-model="form.name" type="text" class="input-field" required />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-slate-600 mb-1.5">回调地址</label>
              <input v-model="form.redirectUri" type="url" class="input-field" placeholder="https://example.com/callback" required />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-slate-600 mb-1.5">首页地址</label>
              <input v-model="form.homepage" type="url" class="input-field" placeholder="https://example.com" />
            </div>
            <div class="mb-6">
              <label class="block text-sm font-medium text-slate-600 mb-1.5">描述</label>
              <textarea v-model="form.description" class="input-field" rows="2"></textarea>
            </div>
            <div class="flex gap-3">
              <button type="button" @click="showModal = false" class="btn-secondary flex-1">取消</button>
              <button type="submit" class="btn-primary flex-1">保存</button>
            </div>
          </form>
          <div v-if="createdClient" class="mt-4 p-4 rounded-xl bg-green-50 border border-green-200">
            <p class="font-semibold text-green-700 mb-2">应用创建成功</p>
            <p class="text-sm text-slate-600">Client ID: <code class="font-mono bg-white px-1.5 py-0.5 rounded text-xs">{{ createdClient.clientId }}</code></p>
            <p class="text-sm text-slate-600">Client Secret: <code class="font-mono bg-white px-1.5 py-0.5 rounded text-xs">{{ createdClient.clientSecret }}</code></p>
            <p class="text-xs text-red-500 mt-2">请妥善保存 Client Secret，关闭后将无法再次查看</p>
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

const clients = ref<any[]>([])
const search = ref('')
const page = ref(1)
const limit = 20
const showModal = ref(false)
const editingClient = ref<any>(null)
const createdClient = ref<any>(null)

const form = ref({
  name: '',
  redirectUri: '',
  homepage: '',
  description: ''
})

const loadClients = async () => {
  try {
    const response = await $fetch('/api/admin/clients', { params: { page: page.value, limit, search: search.value } })
    clients.value = response.clients
  } catch (e) {
    console.error('获取应用列表失败:', e)
  }
}

const openCreate = () => {
  editingClient.value = null
  createdClient.value = null
  form.value = { name: '', redirectUri: '', homepage: '', description: '' }
  showModal.value = true
}

const editClient = (client: any) => {
  editingClient.value = client
  createdClient.value = null
  form.value = { name: client.name, redirectUri: client.redirectUri, homepage: client.homepage || '', description: client.description || '' }
  showModal.value = true
}

const saveClient = async () => {
  try {
    if (editingClient.value) {
      await $fetch(`/api/admin/clients?id=${editingClient.value.id}`, { method: 'PATCH', body: form.value })
    } else {
      const response = await $fetch('/api/admin/clients', { method: 'POST', body: form.value })
      createdClient.value = response.client
      form.value = { name: '', redirectUri: '', homepage: '', description: '' }
    }
    loadClients()
  } catch (e) {
    console.error('保存应用失败:', e)
  }
}

const deleteClient = async (id: string) => {
  if (!confirm('确定要删除该应用吗？')) return
  try {
    await $fetch(`/api/admin/clients?id=${id}`, { method: 'DELETE' })
    loadClients()
  } catch (e) {
    console.error('删除应用失败:', e)
  }
}

const formatDate = (date: string) => new Date(date).toLocaleString('zh-CN')

onMounted(loadClients)
watch(page, () => loadClients())
</script>