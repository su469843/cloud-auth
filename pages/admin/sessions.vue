<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-text-800">会话管理</h1>
        <p class="text-sm text-text-500 mt-1">查看在线会话并执行强制下线操作</p>
      </div>

      <!-- 工具栏 -->
      <div class="card p-4 mb-6 flex items-center gap-4">
        <span class="text-sm text-text-500">共 <span class="font-semibold text-text-700">{{ sessions.length }}</span> 个在线会话</span>
        <div class="flex-1"></div>
        <button @click="loadSessions" :disabled="loading" class="btn-secondary text-sm">
          <svg class="w-4 h-4 mr-1.5 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"/></svg>
          刷新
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
              <th class="table-header">用户名</th>
              <th class="table-header">角色</th>
              <th class="table-header">登录时间</th>
              <th class="table-header">IP 地址</th>
              <th class="table-header">User-Agent</th>
              <th class="table-header">过期时间</th>
              <th class="table-header text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in sessions" :key="s.sessionId" class="table-row border-t" style="border-color: #ebebeb">
              <td class="table-cell font-medium">{{ s.username }}</td>
              <td class="table-cell"><span class="badge" :class="s.role === 'admin' ? 'badge-info' : 'badge-success'">{{ s.role === 'admin' ? '管理员' : '用户' }}</span></td>
              <td class="table-cell text-text-500">{{ formatDate(s.loginTime) }}</td>
              <td class="table-cell text-text-500">{{ s.ip }}</td>
              <td class="table-cell text-text-500 max-w-xs truncate" :title="s.userAgent">{{ s.userAgent }}</td>
              <td class="table-cell text-text-500">{{ formatDate(s.expiresAt) }}</td>
              <td class="table-cell text-right">
                <button @click="terminateSession(s.sessionId, s.username)" :disabled="terminatingId === s.sessionId" class="text-error-500 hover:text-error-700 text-sm font-medium disabled:opacity-50">
                  {{ terminatingId === s.sessionId ? '处理中...' : '强制下线' }}
                </button>
              </td>
            </tr>
            <tr v-if="sessions.length === 0">
              <td colspan="7" class="px-6 py-16 text-center text-text-400">暂无在线会话</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="errorMsg" class="mt-4 text-sm text-center bg-error-50 text-error-600 py-2.5 rounded-lg">{{ errorMsg }}</p>
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: ['auth']
})

const sessions = ref<any[]>([])
const loading = ref(false)
const errorMsg = ref('')
const terminatingId = ref('')

const loadSessions = async () => {
  loading.value = true
  errorMsg.value = ''
  try {
    const response = await $fetch('/api/admin/sessions')
    sessions.value = response.sessions || []
  } catch (e: any) {
    errorMsg.value = e.data?.message || '获取会话列表失败'
  } finally {
    loading.value = false
  }
}

const terminateSession = async (sessionId: string, username: string) => {
  if (!confirm(`确定要强制下线用户 "${username}" 的会话吗？`)) return
  terminatingId.value = sessionId
  try {
    await $fetch(`/api/admin/sessions?sessionId=${encodeURIComponent(sessionId)}`, { method: 'DELETE' })
    await loadSessions()
  } catch (e: any) {
    errorMsg.value = e.data?.message || '强制下线失败'
  } finally {
    terminatingId.value = ''
  }
}

const formatDate = (ts: number) => new Date(ts).toLocaleString('zh-CN')

onMounted(loadSessions)
</script>
