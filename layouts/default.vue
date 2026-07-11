<template>
  <div style="min-height: 100vh; background: var(--claude-background);">
    <slot />
  </div>
</template>

<script setup lang="ts">
// 品牌配置：读取品牌信息用于文档标题和自定义 CSS
const { data: brand } = await useAsyncData('brand-config', () =>
  $fetch('/api/admin/brand').catch(() => null)
)

// 文档标题使用品牌 appName
useHead(() => ({
  title: brand.value?.appName || '统一认证中心'
}))

// 注入自定义 CSS（响应式）
useHead(() => {
  const css = brand.value?.customCss
  return css ? { style: [{ innerHTML: css }] } : {}
})

// 提供品牌配置给子组件
provide('brandConfig', brand)
</script>