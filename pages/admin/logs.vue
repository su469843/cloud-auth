<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-slate-800">登录日志</h1>
        <p class="text-sm text-slate-500 mt-1">查看用户登录活动记录</p>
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
        <span class="text-slate-400 text-sm">至</span>
        <input v-model="endDate" type="date" class="input-field w-auto" />
        <button @click="loadLogs" class="btn-primary text-sm">查询</button>
      </div>

      <!-- 表格 -->
      <div class="card overflow-hidden">
        <table class="w-full">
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
            <tr v-for="log in logs" :key="log.id" class="table-row border-t border-slate-100">
              <td class="table-cell font-mono text-xs text-slate-500">{{ log.userId || '-' }}</td>
              <td class="table-cell font-mono text-xs text-slate-500 max-w-[120px] truncate">{{ log.clientId || '-' }}</td>
              <td class="table-cell"><span class="badge badge-info">{{ log.loginType }}</span></td>
              <td class="table-cell font-mono text-xs text-slate-500">{{ log.ip }}</td>
              <td class="table-cell"><span class="badge" :class="log.success === '成功' ? 'badge-success' : 'badge-danger'">{{ log.success }}</span></td>
              <td class="table-cell text-slate-500 text-sm">{{ formatDate(log.createdAt) }}</td>
            </tr>
            <tr v-if="logs.length === 0">
              <td colspan="6" class="px-6 py-16 text-center text-slate-400">暂无日志数据</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 分页 -->
      <div class="flex items-center justify-between mt-6">
        <span class="text-sm text-slate-500">第 {{ page }} 页</span>
        <div class="flex gap-2">
          <button @click="page--; loadLogs()" :disabled="page <= 1" class="btn-secondary text-sm">上一页</button>
          <button @click="page++; loadLogs()" :disabled="logs.length < limit" class="btn-secondary text-sm">下一页</button>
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

const loadLogs = async () => {
  try {
    const response = await $fetch('/api/admin/logs', {
      params: {
        page: page.value, limit,
        loginType: loginType.value, success: success.value,
        startDate: startDate.value, endDate: endDate.value
      }
    })
    logs.value = response.logs
  } catch (e) {
    console.error('获取日志列表失败:', e)
  }
}

const formatDate = (date: string) => new Date(date).toLocaleString('zh-CN')

onMounted(loadLogs)
watch(page, () => loadLogs())
</script>