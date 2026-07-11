<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-text-800">仪表盘</h1>
        <p class="text-sm text-text-500 mt-1">系统运行状态概览</p>
      </div>

      <div v-if="loading" class="flex items-center justify-center py-20">
        <svg class="animate-spin h-8 w-8 text-brand-500" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
      </div>

      <p v-else-if="errorMsg" class="card p-8 text-center text-red-500">{{ errorMsg }}</p>

      <div v-else class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
        <div v-for="(card, i) in statCards" :key="i" class="card p-6 card-hover animate-fade-in-up" :style="{ animationDelay: `${i * 0.08}s` }">
          <div class="flex items-center justify-between mb-4">
            <span class="text-sm font-medium text-text-500">{{ card.label }}</span>
            <div class="w-10 h-10 rounded-xl flex items-center justify-center" :style="{ background: card.bg }">
              <svg class="w-5 h-5" :style="{ color: card.color }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path :d="card.icon" />
              </svg>
            </div>
          </div>
          <p class="text-3xl font-bold text-text-800">{{ card.value }}</p>
          <p class="text-xs text-text-400 mt-2">{{ card.sub }}</p>
        </div>
        <!-- 在线会话卡片（可点击跳转到会话管理页面） -->
        <NuxtLink to="/admin/sessions" class="card p-6 card-hover animate-fade-in-up block" :style="{ animationDelay: '0.32s' }">
          <div class="flex items-center justify-between mb-4">
            <span class="text-sm font-medium text-text-500">在线会话</span>
            <div class="w-10 h-10 rounded-xl flex items-center justify-center" style="background: #f4e0d5">
              <svg class="w-5 h-5" style="color: #934828" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25" />
              </svg>
            </div>
          </div>
          <p class="text-3xl font-bold text-text-800">{{ sessionCount }}</p>
          <p class="text-xs text-text-400 mt-2">点击查看详情</p>
        </NuxtLink>
      </div>
    </div>
  </NuxtLayout>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: ['auth']
})

const loading = ref(true)
const stats = ref<any>(null)
const errorMsg = ref('')
const sessionCount = ref(0)

const statCards = computed(() => [
  {
    label: '用户总数',
    value: stats.value?.totalUsers ?? 0,
    sub: '所有注册用户',
    icon: 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z',
    bg: '#f4e0d5',
    color: '#c96442'
  },
  {
    label: '应用总数',
    value: stats.value?.totalClients ?? 0,
    sub: '已接入的 OAuth 应用',
    icon: 'M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5',
    bg: '#ebc6b6',
    color: '#b0562f'
  },
  {
    label: '今日登录',
    value: stats.value?.todayLogins ?? 0,
    sub: '24 小时内登录次数',
    icon: 'M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9',
    bg: '#f4e0d5',
    color: '#c96442'
  },
  {
    label: '今日成功',
    value: stats.value?.todaySuccessLogins ?? 0,
    sub: '成功登录次数',
    icon: 'M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
    bg: '#ebc6b6',
    color: '#934828'
  }
])

onMounted(async () => {
  try {
    stats.value = await $fetch('/api/admin/stats')
  } catch (e: any) {
    errorMsg.value = e.data?.message || '获取统计数据失败'
  } finally {
    loading.value = false
  }
  // 会话数量为非关键数据，单独获取不阻塞主流程
  try {
    const sessionsData = await $fetch('/api/admin/sessions')
    sessionCount.value = sessionsData.sessions?.length ?? 0
  } catch {
    // 忽略会话数量获取失败
  }
})
</script>