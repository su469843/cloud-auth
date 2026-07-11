<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-text-800">用户管理</h1>
        <p class="text-sm text-text-500 mt-1">管理系统中的所有用户账户</p>
      </div>

      <!-- 工具栏 -->
      <div class="card p-4 mb-6 flex items-center gap-4">
        <div class="relative flex-1 max-w-xs">
          <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
          <input
            v-model="search"
            type="text"
            placeholder="搜索用户名..."
            class="input-field pl-10"
            @keyup.enter="loadUsers"
          />
        </div>
        <button @click="loadUsers" class="btn-secondary text-sm">搜索</button>
        <div class="flex-1"></div>
        <button @click="openCreate" class="btn-primary text-sm">
          <svg class="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          创建用户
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
              <th class="table-header">邮箱</th>
              <th class="table-header">昵称</th>
              <th class="table-header">角色</th>
              <th class="table-header">状态</th>
              <th class="table-header">创建时间</th>
              <th class="table-header text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in users" :key="user.id" class="table-row border-t" style="border-color: #ebebeb">
              <td class="table-cell font-medium">{{ user.username }}</td>
              <td class="table-cell text-text-500">{{ user.email || '-' }}</td>
              <td class="table-cell">{{ user.nickname || '-' }}</td>
              <td class="table-cell"><span class="badge" :class="user.role === 'admin' ? 'badge-info' : 'badge-success'">{{ user.role === 'admin' ? '管理员' : '用户' }}</span></td>
              <td class="table-cell"><span class="badge" :class="user.status === '启用' ? 'badge-success' : 'badge-danger'">{{ user.status }}</span></td>
              <td class="table-cell text-text-500">{{ formatDate(user.createdAt) }}</td>
              <td class="table-cell text-right">
                <button @click="editUser(user)" class="text-brand-500 hover:text-brand-700 text-sm font-medium mr-3">编辑</button>
                <button @click="deleteUser(user.id)" class="text-error-500 hover:text-error-700 text-sm font-medium">删除</button>
              </td>
            </tr>
            <tr v-if="users.length === 0">
              <td colspan="7" class="px-6 py-16 text-center text-text-400">暂无用户数据</td>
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
          <button @click="page++" :disabled="users.length < limit || loading" class="btn-secondary text-sm">下一页</button>
        </div>
      </div>

      <!-- 创建/编辑弹窗 -->
      <div v-if="showModal" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="showModal = false"></div>
        <div class="relative card p-6 w-full max-w-md animate-fade-in-up">
          <h2 class="text-lg font-semibold text-text-800 mb-5">{{ editingUser ? '编辑用户' : '创建用户' }}</h2>
          <form @submit.prevent="saveUser">
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">用户名</label>
              <input v-model="form.username" type="text" class="input-field" required :disabled="!!editingUser" />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">{{ editingUser ? '新密码（留空不修改）' : '密码' }}</label>
              <input v-model="form.password" type="password" class="input-field" :required="!editingUser" />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">邮箱</label>
              <input v-model="form.email" type="email" class="input-field" />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-text-600 mb-1.5">昵称</label>
              <input v-model="form.nickname" type="text" class="input-field" />
            </div>
            <div class="mb-6">
              <label class="block text-sm font-medium text-text-600 mb-1.5">角色</label>
              <select v-model="form.role" class="input-field">
                <option value="user">普通用户</option>
                <option value="admin">管理员</option>
              </select>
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

const users = ref<any[]>([])
const search = ref('')
const page = ref(1)
const limit = 20
const showModal = ref(false)
const editingUser = ref<any>(null)
const loading = ref(false)
const errorMsg = ref('')
const saving = ref(false)
let requestId = 0

const form = ref({
  username: '',
  password: '',
  email: '',
  nickname: '',
  role: 'user'
})

const loadUsers = async () => {
  const currentId = ++requestId
  loading.value = true
  errorMsg.value = ''
  try {
    const response = await $fetch('/api/admin/users', { params: { page: page.value, limit, search: search.value } })
    if (currentId === requestId) users.value = response.users
  } catch (e: any) {
    if (currentId === requestId) errorMsg.value = e.data?.message || '获取用户列表失败'
  } finally {
    if (currentId === requestId) loading.value = false
  }
}

const openCreate = () => {
  editingUser.value = null
  form.value = { username: '', password: '', email: '', nickname: '', role: 'user' }
  showModal.value = true
}

const editUser = (user: any) => {
  editingUser.value = user
  form.value = { username: user.username, password: '', email: user.email || '', nickname: user.nickname || '', role: user.role }
  showModal.value = true
}

const saveUser = async () => {
  if (saving.value) return
  saving.value = true
  try {
    if (editingUser.value) {
      const body: any = { username: form.value.username, email: form.value.email, nickname: form.value.nickname, role: form.value.role }
      if (form.value.password) body.password = form.value.password
      await $fetch(`/api/admin/users?id=${editingUser.value.id}`, { method: 'PATCH', body })
    } else {
      await $fetch('/api/admin/users', { method: 'POST', body: form.value })
    }
    showModal.value = false
    loadUsers()
  } catch (e: any) {
    errorMsg.value = e.data?.message || '保存用户失败'
  } finally {
    saving.value = false
  }
}

const deleteUser = async (id: string) => {
  if (!confirm('确定要删除该用户吗？')) return
  try {
    await $fetch(`/api/admin/users?id=${id}`, { method: 'DELETE' })
    loadUsers()
  } catch (e: any) {
    errorMsg.value = e.data?.message || '删除用户失败'
  }
}

const formatDate = (date: string) => new Date(date).toLocaleString('zh-CN')

onMounted(loadUsers)
watch(page, () => loadUsers())
</script>
