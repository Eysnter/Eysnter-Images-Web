<template>
  <header class="admin-header-spacer photo-page">
    <div
      class="photo-bar admin-header-content"
      @keydown.esc="
        menuOpen = false;
        searchOpen = false;
      "
    >
      <GalleryIdentity :owner="owner" :count="count" back="返回图库" @home="$router.push('/')" />
      <div class="photo-actions">
        <button
          class="menu-toggle"
          aria-label="管理导航"
          :aria-expanded="menuOpen"
          @click="
            menuOpen = !menuOpen;
            searchOpen = false;
          "
        >
          <Menu />
        </button>
        <nav
          class="studio-nav"
          :class="{ expanded: menuOpen }"
          @click="menuOpen = false"
          aria-label="管理导航"
        >
          <router-link
            v-for="entry in sections"
            :key="entry.url"
            :to="entry.url"
            :title="entry.label"
            :aria-label="entry.label"
            :class="{ 'studio-active': entry.active }"
          >
            <component :is="entry.icon" /><span>{{ entry.label }}</span>
          </router-link>
        </nav>
        <button
          v-if="$slots.search"
          class="search-switch"
          title="搜索和筛选"
          aria-label="搜索和筛选"
          :aria-expanded="searchOpen"
          @click="toggleSearch"
        >
          <Search />
        </button>
        <AdminHeaderActions
          :show-link-format="showLinkFormat"
          :disable-tooltip="isMobile"
          @link-format="$emit('link-format')"
          @logout="handleLogout"
        />
      </div>
      <div v-if="$slots.search" v-show="searchOpen" ref="search" class="admin-header-search">
        <slot name="search" />
      </div>
    </div>
  </header>
</template>
<script>
import { House, Images, PanelsTopLeft, Users, Settings, Menu, Search } from 'lucide-vue-next';
import GalleryIdentity from '../GalleryIdentity.vue';
import AdminHeaderActions from './AdminHeaderActions.vue';
export default {
  name: 'AdminHeader',
  components: { GalleryIdentity, AdminHeaderActions, Menu, Search },
  props: { activeTab: { type: String, default: 'dashboard' }, showLinkFormat: Boolean, count: Number },
  emits: ['link-format'],
  data() {
    return { menuOpen: false, searchOpen: false, isMobile: innerWidth <= 768 };
  },
  computed: {
    owner() {
      return String(this.$store.getters.userConfig?.ownerName ?? '').trim() || 'Eysnter';
    },
    sections() {
      const path = this.$route.path,
        gallery = path === '/systemConfig' && this.$route.hash === '#gallery';
      return [
        { url: '/', icon: House, label: '返回首页', active: false },
        { url: '/dashboard', icon: Images, label: '文件', active: path === '/dashboard' },
        { url: '/systemConfig#gallery', icon: PanelsTopLeft, label: '首页展示', active: gallery },
        { url: '/customerConfig', icon: Users, label: '访客', active: path === '/customerConfig' },
        {
          url: '/systemConfig#status',
          icon: Settings,
          label: '设置',
          active: path === '/systemConfig' && !gallery,
        },
      ];
    },
  },
  methods: {
    toggleSearch() {
      this.menuOpen = false;
      this.searchOpen = !this.searchOpen;
      if (this.searchOpen) this.$nextTick(() => this.$refs.search?.querySelector('input')?.focus());
    },
    closeOutside(e) {
      if (!this.$el.contains(e.target) && !e.target.closest('.el-popper,.el-overlay')) {
        this.menuOpen = false;
        this.searchOpen = false;
      }
    },
    resize() {
      this.isMobile = innerWidth <= 768;
    },
    handleLogout() {
      const url = process.env.NODE_ENV === 'production' ? '/api/auth/logout' : '/api/api/auth/logout';
      fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }).finally(() => {
        this.$store.commit('setAdminLoggedIn', false);
        window.location.assign('/');
      });
    },
  },
  mounted() {
    document.addEventListener('pointerdown', this.closeOutside);
    window.addEventListener('resize', this.resize);
  },
  beforeUnmount() {
    document.removeEventListener('pointerdown', this.closeOutside);
    window.removeEventListener('resize', this.resize);
  },
};
</script>
<style src="../../styles/gallery-admin.css"></style>
