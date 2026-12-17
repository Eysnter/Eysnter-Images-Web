import './styles/gallery-theme.css'
import { createApp, nextTick } from 'vue'
import { createHead } from '@vueuse/head'; // 导入 createHead
import ElementPlus, { messageConfig } from 'element-plus'
import 'element-plus/es/components/message/style/css'
import 'element-plus/es/components/message-box/style/css'

import { library } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import fontAwesomeIcons from './utils/fontawesomeIcons';

import App from './App.vue'
import router from './router'
import store from './store'
import i18n, { initializeLocale } from './locales'

import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import 'element-plus/theme-chalk/dark/css-vars.css'
import './styles/global.css'

// OverlayScrollbars 悬浮滚动条
import 'overlayscrollbars/overlayscrollbars.css'


library.add(...fontAwesomeIcons);

// 保留首条消息的顶部间距，同时允许 Element Plus 动态计算后续消息的位置。
messageConfig.offset = 30;

const app = createApp(App);
const head = createHead(); // 创建 head 对象

app.component('font-awesome-icon', FontAwesomeIcon);
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
    app.component(key, component)
}

// 根据 useDarkMode 的值添加或移除 dark 类
const initDarkModeClass = () => {
    if (!store.state.cusDarkMode || store.state.useDarkMode === null) {
        store.commit('setUseDarkMode', store.getters.userConfig?.defaultTheme !== 'light');
    }
    applyDarkModeClass(store.state.useDarkMode);
};

const applyDarkModeClass = (isDarkMode) => {
    const htmlElement = document.documentElement;
    if (isDarkMode) {
        htmlElement.classList.add('dark');
    } else {
        htmlElement.classList.remove('dark');
    }
};

// 预设网站标题的函数
const presetSiteTitle = (userConfig) => {
    document.title = userConfig?.siteTitle || 'Eysnter Gallery';
};

// 预设和更新网站图标的函数
const presetSiteIcon = (isDarkMode, userConfig) => {
    // 同时更改 icon apple-touch-icon 和 mask-icon
    const existingIcons = document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="mask-icon"]');
    existingIcons.forEach(icon => icon.remove());

    const iconLink = document.createElement('link');
    const appleIconLink = document.createElement('link');
    const maskIconLink = document.createElement('link');
    iconLink.rel = 'icon';
    appleIconLink.rel = 'apple-touch-icon';
    maskIconLink.rel = 'mask-icon';

    if (isDarkMode) {
        iconLink.href = userConfig?.siteIcon || '/gallery.svg';
        appleIconLink.href = userConfig?.siteIcon || '/gallery.svg';
        maskIconLink.href = userConfig?.siteIcon || '/gallery.svg';
    } else {
        iconLink.href = userConfig?.siteIcon || '/gallery.svg';
        appleIconLink.href = userConfig?.siteIcon || '/gallery.svg';
        maskIconLink.href = userConfig?.siteIcon || '/gallery.svg';
    }

    document.head.appendChild(iconLink);
    document.head.appendChild(appleIconLink);
    document.head.appendChild(maskIconLink);
};

store.dispatch('fetchUserConfig', window.__siteEntryBootstrap?.configReady).then(() => {
    // 优先恢复用户选择；没有持久化选择时使用网页默认语言
    initializeLocale(store.getters.userConfig?.defaultLanguage);

    // 初始化时应用 dark 模式
    initDarkModeClass();

    // 预设网站标题和图标
    presetSiteTitle(store.getters.userConfig);
    presetSiteIcon(store.state.useDarkMode, store.getters.userConfig);

    // 监听 useDarkMode 和 cusDarkMode 的变化
    store.subscribe((mutation, state) => {
        if (mutation.type === 'setUseDarkMode' && store.state.cusDarkMode) {
            applyDarkModeClass(state.useDarkMode);
            // 同时更新网站图标
            presetSiteIcon(state.useDarkMode, store.getters.userConfig);
        }

        if (!state.cusDarkMode && ['setCusDarkMode', 'setUserConfig'].includes(mutation.type)) {
            initDarkModeClass();
            // 同时更新网站图标
            presetSiteIcon(store.state.useDarkMode, store.getters.userConfig);
        }
    });
}).catch(error => {
    console.error('Failed to load user configuration:', error);
    initializeLocale();
}).finally(async () => {
    window.__siteEntry?.updateConfig(store.getters.userConfig, i18n.global.locale, true);
    app.use(store).use(router).use(ElementPlus).use(i18n).use(head);
    // 等待初始鉴权重定向、路由组件与其样式，再挂载和启动入场过渡。
    try {
        await router.isReady();
    } catch (error) {
        console.error('Failed to initialize the first route:', error);
    }
    app.mount('#app');
    await nextTick();
    if (window.__siteEntry) {
        await window.__siteEntry.finish();
    } else {
        // 独立动画资源加载失败时，也保证页面正常显示和交互。
        document.documentElement.classList.remove('entry-loading');
        document.getElementById('app').removeAttribute('inert');
        document.getElementById('entry-loader')?.remove();
    }
})
