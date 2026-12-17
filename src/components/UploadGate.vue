<template>
  <dialog ref="modal" class="upload-gate" @cancel.prevent="cancel" @click.self="cancel">
    <form @submit.prevent="submit">
      <header>
        <LockKeyhole /><button type="button" @click="cancel" aria-label="关闭"><X /></button>
      </header>
      <h2>{{ admin ? '登录管理端' : '登录后上传' }}</h2>
      <p>{{ admin ? '输入登录密码，继续管理图库。' : '浏览照片无需登录，上传新图片需要验证密码。' }}</p>
      <label for="gate-password">密码</label>
      <input
        id="gate-password"
        type="password"
        v-model="password"
        autocomplete="current-password"
        required
        autofocus
        placeholder="请输入密码"
        :disabled="busy"
      />
      <p v-if="error" role="alert">{{ error }}</p>
      <button type="submit" :disabled="busy">
        {{ busy ? '正在验证…' : admin ? '进入管理端' : '登录并上传' }} <ArrowRight />
      </button>
    </form>
  </dialog>
</template>
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { LockKeyhole, X, ArrowRight } from 'lucide-vue-next';
import api from '@/utils/axios';
const modal = ref(),
  password = ref(''),
  busy = ref(false),
  error = ref('');
const route = useRoute(),
  router = useRouter(),
  store = useStore();
const admin = route.query.login === 'admin';
const next = admin
  ? ['/dashboard', '/customerConfig', '/systemConfig'].includes(route.query.next) ||
    /^\/systemConfig#[a-zA-Z]+$/.test(route.query.next)
    ? route.query.next
    : '/dashboard'
  : '/add';
function cancel() {
  if (!busy.value) router.replace({ query: { ...route.query, login: undefined, next: undefined } });
}
async function submit() {
  if (busy.value || !password.value) return;
  busy.value = true;
  error.value = '';
  try {
    await api.post('/api/auth/login', { authCode: password.value });
    const { data } = await api.get('/api/auth/sessionCheck');
    if (!data.valid) {
      error.value = '无法确认登录，请检查浏览器 Cookie。';
      return;
    }
    store.commit('setUserLoggedIn', true);
    await router.replace(next);
  } catch (e) {
    const { status, data } = e.response || {};
    if (data?.code === 'DATABASE_BINDING_ERROR') {
      error.value = '图库数据库未连接，请管理员检查 KV 或 D1 绑定。';
    } else {
      error.value = status === 401 ? '密码不正确，请重试。' : '登录失败，请检查服务后重试。';
    }
  } finally {
    busy.value = false;
    password.value = '';
  }
}
onMounted(() => modal.value.showModal());
onBeforeUnmount(() => modal.value?.close());
</script>
