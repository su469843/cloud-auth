<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-text-800">服务商凭据</h1>
        <p class="text-sm text-text-500 mt-1">管理邮件/短信服务商的 API 密钥（加密存储）</p>
      </div>

      <!-- 提示信息 -->
      <div v-if="errorMsg" class="mb-4 p-4 rounded-xl bg-error-50 border border-error-200 text-error-600 text-sm">
        {{ errorMsg }}
      </div>

      <!-- 工具栏 -->
      <div class="card p-4 mb-6 flex items-center gap-4">
        <div class="flex-1"></div>
        <button @click="openCreate" class="btn-primary text-sm">
          <svg class="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          添加凭据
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
              <th class="table-header">ID</th>
              <th class="table-header">服务商名称</th>
              <th class="table-header">类型</th>
              <th class="table-header">状态</th>
              <th class="table-header">更新时间</th>
              <th class="table-header text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="cred in credentials" :key="cred.id" class="table-row border-t" style="border-color: #ebebeb">
              <td class="table-cell font-mono text-xs text-text-500">{{ cred.id }}</td>
              <td class="table-cell font-medium">{{ cred.providerName }}</td>
              <td class="table-cell"><span class="badge" :class="cred.providerType === 'email' ? 'badge-info' : 'badge-success'">{{ cred.providerType === 'email' ? '邮件' : '短信' }}</span></td>
              <td class="table-cell"><span class="badge" :class="cred.enabled === 1 ? 'badge-success' : 'badge-danger'">{{ cred.enabled === 1 ? '启用' : '禁用' }}</span></td>
              <td class="table-cell text-text-500">{{ formatDate(cred.updatedAt) }}</td>
              <td class="table-cell text-right">
                <button @click="editCredential(cred)" class="text-brand-500 hover:text-brand-700 text-sm font-medium mr-3">编辑</button>
                <button @click="deleteCredential(cred.id)" class="text-error-500 hover:text-error-700 text-sm font-medium">删除</button>
              </td>
            </tr>
            <tr v-if="credentials.length === 0">
              <td colspan="6" class="px-6 py-16 text-center text-text-400">暂无凭据数据</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 创建/编辑弹窗 -->
      <div v-if="showModal" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="showModal = false"></div>
        <div class="relative card p-6 w-full max-w-md animate-fade-in-up">
          <h2 class="text-lg font-semibold text-text-800 mb-5">{{ editingCredential ? '编辑凭据' : '添加凭据' }}</h2>
          <form @submit.prevent="saveCredential">
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">ID</label>
              <input v-model="form.id" type="text" class="input-field font-mono" placeholder="resend, sms_aliyun" required :disabled="!!editingCredential" />
              <p class="text-xs text-text-400 mt-1">唯一标识，如 resend、sms_aliyun、sms_tencent</p>
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">服务商名称</label>
              <input v-model="form.providerName" type="text" class="input-field" placeholder="Resend / 阿里云短信" required />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">类型</label>
              <select v-model="form.providerType" class="input-field">
                <option value="email">邮件</option>
                <option value="sms">短信</option>
              </select>
            </div>
            <div class="mb-6">
              <label class="block text-sm font-medium text-text-600 mb-1.5">凭据内容（JSON 格式）</label>
              <textarea v-model="form.credential" class="input-field font-mono text-xs" rows="4" :placeholder="editingCredential ? '留空则不修改' : '{&quot;apiKey&quot;:&quot;re_xxx&quot;,&quot;fromEmail&quot;:&quot;noreply@example.com&quot;}'"></textarea>
              <p class="text-xs text-text-400 mt-1">JSON 格式，如 {"apiKey":"re_xxx","fromEmail":"noreply@example.com"}</p>
            </div>
            <div class="flex gap-3">
              <button type="button" @click="showModal = false" class="btn-secondary flex-1">取消</button>
              <button type="submit" :disabled="saving" class="btn-primary flex-1">
                <span v-if="saving">保存中...</span>
                <span v-else>保存</span>
              </button>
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

const credentials = ref<any[]>([])
const loading = ref(true)
const errorMsg = ref('')
const showModal = ref(false)
const editingCredential = ref<any>(null)
const saving = ref(false)

const form = ref({
  id: '',
  providerName: '',
  providerType: 'email',
  credential: ''
})

const loadCredentials = async () => {
  loading.value = true
  errorMsg.value = ''
  try {
    const response = await $fetch('/api/admin/credentials')
    credentials.value = response.credentials
  } catch (e: any) {
    errorMsg.value = e.data?.message || '获取凭据列表失败'
  } finally {
    loading.value = false
  }
}

const openCreate = () => {
  editingCredential.value = null
  form.value = { id: '', providerName: '', providerType: 'email', credential: '' }
  showModal.value = true
}

const editCredential = (cred: any) => {
  editingCredential.value = cred
  form.value = { id: cred.id, providerName: cred.providerName, providerType: cred.providerType, credential: '' }
  showModal.value = true
}

const saveCredential = async () => {
  saving.value = true
  errorMsg.value = ''
  try {
    await $fetch('/api/admin/credentials', {
      method: 'PUT',
      body: {
        id: form.value.id,
        providerName: form.value.providerName,
        providerType: form.value.providerType,
        credential: form.value.credential ? JSON.parse(form.value.credential) : undefined
      }
    })
    showModal.value = false
    await loadCredentials()
  } catch (e: any) {
    errorMsg.value = e.data?.message || '保存凭据失败'
  } finally {
    saving.value = false
  }
}

const deleteCredential = async (id: string) => {
  if (!confirm('确定要删除该凭据吗？')) return
  try {
    await $fetch(`/api/admin/credentials?id=${id}`, { method: 'DELETE' })
    await loadCredentials()
  } catch (e: any) {
    errorMsg.value = e.data?.message || '删除凭据失败'
  }
}

const formatDate = (date: number) => new Date(date).toLocaleString('zh-CN')

onMounted(loadCredentials)
</script>
