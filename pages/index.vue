<template>
  <div class="min-h-screen" style="background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)">
    <!-- 导航栏 -->
    <nav class="bg-white/80 backdrop-blur border-b border-slate-200 sticky top-0 z-50">
      <div class="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg flex items-center justify-center" style="background: linear-gradient(135deg, #6366f1, #8b5cf6)">
            <svg class="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
            </svg>
          </div>
          <span class="font-bold text-lg text-slate-800">Cloud Auth</span>
        </div>
        <div class="flex items-center gap-4">
          <NuxtLink to="/login" class="btn-secondary text-sm">登录</NuxtLink>
          <NuxtLink to="/admin" class="btn-primary text-sm">管理后台</NuxtLink>
        </div>
      </div>
    </nav>

    <!-- 主内容 -->
    <main class="max-w-6xl mx-auto px-6 py-20">
      <div class="text-center mb-20 animate-fade-in-up">
        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-50 text-indigo-600 text-sm font-medium mb-6">
          <span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
          企业级私有部署
        </div>
        <h1 class="text-5xl font-extrabold text-slate-900 mb-4 tracking-tight">
          统一认证中心
        </h1>
        <p class="text-xl text-slate-500 max-w-lg mx-auto leading-relaxed">
          安全、可靠的自部署单点登录系统，为您的所有应用提供统一的身份认证
        </p>
        <div class="flex items-center justify-center gap-4 mt-8">
          <NuxtLink to="/login" class="btn-primary text-base px-8 py-3">
            立即开始
            <svg class="w-4 h-4 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"/></svg>
          </NuxtLink>
          <NuxtLink to="/admin" class="btn-secondary text-base px-8 py-3">
            管理后台
          </NuxtLink>
        </div>
      </div>

      <!-- 特性卡片 -->
      <div class="grid md:grid-cols-3 gap-8 mb-20">
        <div v-for="(feat, i) in features" :key="i" class="card card-hover p-8 text-center" :style="{ animationDelay: `${i * 0.1}s` }" :class="'animate-fade-in-up'">
          <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-5" :style="{ background: feat.bg }">
            <svg class="w-7 h-7" :style="{ color: feat.color }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
              <path stroke-linecap="round" stroke-linejoin="round" :d="feat.icon" />
            </svg>
          </div>
          <h3 class="text-lg font-semibold text-slate-800 mb-2">{{ feat.title }}</h3>
          <p class="text-slate-500 text-sm leading-relaxed">{{ feat.desc }}</p>
        </div>
      </div>

      <!-- 技术栈 -->
      <div class="card p-8 text-center animate-fade-in-up" style="animation-delay: 0.4s">
        <h3 class="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-6">技术栈</h3>
        <div class="flex flex-wrap items-center justify-center gap-3">
          <span v-for="tech in techs" :key="tech" class="px-4 py-2 rounded-lg bg-slate-50 text-sm font-medium text-slate-600 border border-slate-200">{{ tech }}</span>
        </div>
      </div>
    </main>

    <!-- 页脚 -->
    <footer class="border-t border-slate-200 py-8">
      <div class="max-w-6xl mx-auto px-6 text-center text-sm text-slate-400">
        Cloud Auth — Enterprise SSO Platform
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
const features = [
  {
    icon: 'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z',
    title: 'OAuth 2.0 标准',
    desc: '遵循 OAuth 2.0 授权码模式，支持标准化的第三方应用接入，兼容所有主流客户端',
    bg: '#eef2ff',
    color: '#6366f1'
  },
  {
    icon: 'M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z',
    title: '安全可靠',
    desc: 'PBKDF2 密码加密、JWT 令牌认证、HTTPS 传输加密，全方位保障账户安全',
    bg: '#fef3c7',
    color: '#d97706'
  },
  {
    icon: 'M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5',
    title: 'Cloudflare 驱动',
    desc: '基于 Cloudflare Pages、Workers、D1 和 KV 构建，全球边缘网络，毫秒级响应',
    bg: '#dbeafe',
    color: '#2563eb'
  }
]

const techs = ['Nuxt 3', 'Cloudflare Pages', 'Workers', 'D1 Database', 'KV Storage', 'Tailwind CSS', 'TypeScript', 'OAuth 2.0']
</script>