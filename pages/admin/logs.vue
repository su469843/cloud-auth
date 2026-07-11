<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-text-800">登录日志</h1>
        <p class="text-sm text-text-500 mt-1">查看用户登录活动记录</p>
      </div>

      <!-- 筛选栏 -->
      <div class="card p-4 mb-6 flex items-center gap-4 flex-wrap">
        <select v-model="loginType" class="input-field w-auto">
          <option value="">全部类型</option>
          <option value="password">密码登录</option>
          <option value="refresh">刷新Token</option>
          <option value="oauth">OAuth授权</option>
        </select>
        <select v-model="success" class="input-field w-auto">
          <option value="">全部状态</option>
          <option value="1">成功</option>
          <option value="0">失败</option>
        </select>
        <input v-model="startDate" type="date" class="input-field w-auto" />
        <span class="text-text-400 text-sm">至</span>
        <input v-model="endDate" type="date" class="input-field w-auto" />
        <button @click="loadLogs" class="btn-primary text-sm">查询</button>
      </div>

      <!-- 表格 -->
      <div class="card overflow-hidden">
        <div v-if="loading" class="flex items-center justify-center py-20">
          <svg class="animate-spin h-8 w-8 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
        </div>
        <table v-else class="w-full">
          <thead>
            <tr>
              <th class="table-header">用户ID</th>
              <th class="table-header">应用ID</th>
              <th class="table-header">登录类型</th>
              <th class="table-header">IP地址</th>
              <th class="table-header">状态</th>
              <th class="table-header">时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in logs" :key="log.id" class="table-row border-t" style="border-color: #ebebeb">
              <td class="table-cell font-mono text-xs text-text-500">{{ log.userId || '-' }}</td>
              <td class="table-cell font-mono text-xs text-text-500 max-w-[120px] truncate">{{ log.clientId || '-' }}</td>
              <td class="table-cell"><span class="badge badge-info">{{ log.loginType }}</span></td>
              <td class="table-cell font-mono text-xs text-text-500">{{ log.ip }}</td>
              <td class="table-cell"><span class="badge" :class="log.success === '成功' ? 'badge-success' : 'badge-danger'">{{ log.success }}</span></td>
              <td class="table-cell text-text-500 text-sm">{{ formatDate(log.createdAt) }}</td>
            </tr>
            <tr v-if="logs.length === 0">
              <td colspan="6" class="px-6 py-16 text-center text-text-400">暂无日志数据</td>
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
          <button @click="page++" :disabled="logs.length < limit || loading" class="btn-secondary text-sm">下一页</button>
        </div>
      </div>
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: ['auth']
})

const logs = ref<any[]>([])
const loginType = ref('')
const success = ref('')
const startDate = ref('')
const endDate = ref('')
const page = ref(1)
const limit = 20
const loading = ref(false)
const errorMsg = ref('')
let requestId = 0

const loadLogs = async () => {
  const currentId = ++requestId
  loading.value = true
  errorMsg.value = ''
  try {
    const response = await $fetch('/api/admin/logs', {
      params: {
        page: page.value, limit,
        loginType: loginType.value, success: success.value,
        startDate: startDate.value, endDate: endDate.value
      }
    })
    if (currentId === requestId) logs.value = response.logs
  } catch (e: any) {
    if (currentId === requestId) errorMsg.value = e.data?.message || '获取日志列表失败'
  } finally {
    if (currentId === requestId) loading.value = false
  }
}

const formatDate = (date: string) => new Date(date).toLocaleString('zh-CN')

onMounted(loadLogs)
watch(page, () => loadLogs())
</script>
