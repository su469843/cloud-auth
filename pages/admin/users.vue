<template>
  <NuxtLayout name="admin">
    <div>
      <div class="mb-8">
        <h1 class="text-2xl font-bold text-slate-800">用户管理</h1>
        <p class="text-sm text-slate-500 mt-1">管理系统中的所有用户账户</p>
      </div>

      <!-- 工具栏 -->
      <div class="card p-4 mb-6 flex items-center gap-4">
        <div class="relative flex-1 max-w-xs">
          <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>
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
        <table class="w-full">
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
            <tr v-for="user in users" :key="user.id" class="table-row border-t border-slate-100">
              <td class="table-cell font-medium">{{ user.username }}</td>
              <td class="table-cell text-slate-500">{{ user.email || '-' }}</td>
              <td class="table-cell">{{ user.nickname || '-' }}</td>
              <td class="table-cell"><span class="badge" :class="user.role === 'admin' ? 'badge-info' : 'badge-success'">{{ user.role === 'admin' ? '管理员' : '用户' }}</span></td>
              <td class="table-cell"><span class="badge" :class="user.status === '启用' ? 'badge-success' : 'badge-danger'">{{ user.status }}</span></td>
              <td class="table-cell text-slate-500">{{ formatDate(user.createdAt) }}</td>
              <td class="table-cell text-right">
                <button @click="editUser(user)" class="text-indigo-500 hover:text-indigo-700 text-sm font-medium mr-3">编辑</button>
                <button @click="deleteUser(user.id)" class="text-red-500 hover:text-red-700 text-sm font-medium">删除</button>
              </td>
            </tr>
            <tr v-if="users.length === 0">
              <td colspan="7" class="px-6 py-16 text-center text-slate-400">暂无用户数据</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 分页 -->
      <div class="flex items-center justify-between mt-6">
        <span class="text-sm text-slate-500">第 {{ page }} 页</span>
        <div class="flex gap-2">
          <button @click="page--; loadUsers()" :disabled="page <= 1" class="btn-secondary text-sm">上一页</button>
          <button @click="page++; loadUsers()" :disabled="users.length < limit" class="btn-secondary text-sm">下一页</button>
        </div>
      </div>

      <!-- 创建/编辑弹窗 -->
      <div v-if="showModal" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" @click="showModal = false"></div>
        <div class="relative card p-6 w-full max-w-md animate-fade-in-up">
          <h2 class="text-lg font-semibold text-slate-800 mb-5">{{ editingUser ? '编辑用户' : '创建用户' }}</h2>
          <form @submit.prevent="saveUser">
            <div class="mb-4">
              <label class="block text-sm font-medium text-slate-600 mb-1.5">用户名</label>
              <input v-model="form.username" type="text" class="input-field" required :disabled="!!editingUser" />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-slate-600 mb-1.5">{{ editingUser ? '新密码（留空不修改）' : '密码' }}</label>
              <input v-model="form.password" type="password" class="input-field" :required="!editingUser" />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-slate-600 mb-1.5">邮箱</label>
              <input v-model="form.email" type="email" class="input-field" />
            </div>
            <div class="mb-4">
              <label class="block text-sm font-medium text-slate-600 mb-1.5">昵称</label>
              <input v-model="form.nickname" type="text" class="input-field" />
            </div>
            <div class="mb-6">
              <label class="block text-sm font-medium text-slate-600 mb-1.5">角色</label>
              <select v-model="form.role" class="input-field">
                <option value="user">普通用户</option>
                <option value="admin">管理员</option>
              </select>
            </div>
            <div class="flex gap-3">
              <button type="button" @click="showModal = false" class="btn-secondary flex-1">取消</button>
              <button type="submit" class="btn-primary flex-1">保存</button>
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

const form = ref({
  username: '',
  password: '',
  email: '',
  nickname: '',
  role: 'user'
})

const loadUsers = async () => {
  try {
    const response = await $fetch('/api/admin/users', { params: { page: page.value, limit, search: search.value } })
    users.value = response.users
  } catch (e) {
    console.error('获取用户列表失败:', e)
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
  } catch (e) {
    console.error('保存用户失败:', e)
  }
}

const deleteUser = async (id: string) => {
  if (!confirm('确定要删除该用户吗？')) return
  try {
    await $fetch(`/api/admin/users?id=${id}`, { method: 'DELETE' })
    loadUsers()
  } catch (e) {
    console.error('删除用户失败:', e)
  }
}

const formatDate = (date: string) => new Date(date).toLocaleString('zh-CN')

onMounted(loadUsers)
watch(page, () => loadUsers())
</script>