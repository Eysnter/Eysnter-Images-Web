<template>
  <div class="container studio-admin studio-settings settings-workbench" :class="{'nav-collapsed':isSidebarCollapse}">
    <AdminHeader active-tab="systemConfig" />
    <SysConfigTabs :active-index="activeIndex" v-model:isCollapse="isSidebarCollapse" @update:active-index="navigate" />
    <main class="settings-main" @settings-discard="discard">
      <header class="settings-page-heading">
        <div><h1>{{ isEn ? activeSection.en : activeSection.zh }}</h1><p>{{ isEn ? activeSection.subtitleEn : activeSection.subtitle }}</p></div>
        <router-link v-if="activeIndex==='gallery'" to="/" class="settings-heading-link">{{ isEn?'View gallery':'查看首页' }} ↗</router-link>
      </header>
      <nav v-if="activeIndex==='upload'" class="settings-subnav" :aria-label="isEn?'Upload settings':'上传设置'">
        <button :aria-current="sectionHash==='upload'?'page':undefined" @click="navigate('upload')">{{isEn?'Channels and rules':'渠道和规则'}}</button>
        <button :aria-current="sectionHash==='upload-defaults'?'page':undefined" @click="navigate('upload-defaults')">{{isEn?'Upload defaults':'上传默认项'}}</button>
      </nav>
      <component :is="currentComponent" ref="activePanel" :key="sectionHash + ':' + resetVersion" :section="sectionHash" class="settings-panel" @retry="resetVersion++" />
    </main>
  </div>
</template>
<script>
import AdminHeader from '@/components/dashboard/AdminHeader.vue';
import GallerySettings from '@/components/config/GallerySettings.vue';
import SysConfigTabs from '@/components/config/SysConfigTabs.vue';
import SysCogStatus from '@/components/config/SysCogStatus.vue';
import SysCogUpload from '@/components/config/SysCogUpload.vue';
import SysCogSecurity from '@/components/config/SysCogSecurity.vue';
import SysCogPage from '@/components/config/SysCogPage.vue';
import SysCogOthers from '@/components/config/SysCogOthers.vue';
import SysCogAI from '@/components/config/SysCogAI.vue';
import backgroundManager from '@/mixins/backgroundManager';
import { settingSections, normalizeSettingsHash, activeSettingsSection } from '@/utils/settingsNavigation';
const panels={status:SysCogStatus, gallery:GallerySettings, page:SysCogPage, upload:SysCogUpload, 'upload-defaults':SysCogPage, performance:GallerySettings, security:SysCogSecurity, others:SysCogOthers, ai:SysCogAI, maintenance:SysCogStatus};
export default {
 name:'SystemConfig',
 components:{AdminHeader,SysConfigTabs},
 mixins:[backgroundManager],
 data(){return {isSidebarCollapse:false,resetVersion:0}},
 computed:{
   isEn(){return this.$i18n.locale==='en'},
   sectionHash(){return normalizeSettingsHash(this.$route.hash)},
   activeIndex(){return activeSettingsSection(this.sectionHash)},
   activeSection(){return settingSections.find(section=>section.id===this.activeIndex)},
   currentComponent(){return panels[this.sectionHash]}
 },
 methods:{
   navigate(value){if(value!==this.sectionHash)this.$router.push({hash:'#'+value})},
   canLeave(){const p=this.$refs.activePanel;if(!p)return true;if(p.saving||p.savingUploadRules||p.isProcessing||p.processing){this.$message.warning(this.isEn?'Wait for the current operation to complete.':'请等待当前操作完成。');return false}return !(p.hasUnsavedChanges||p.uploadRulesDirty) || window.confirm(this.isEn?'Discard unsaved changes?':'尚有未保存的修改，确定放弃吗？')},
   discard(){if(this.canLeave())this.resetVersion++}
 },
 beforeRouteUpdate(to,from){return to.hash===from.hash||this.canLeave()},
 beforeRouteLeave(){return this.canLeave()},
 mounted(){this.initializeBackground('adminBkImg','.container',false,true);if(!this.$route.hash)this.$router.replace({hash:'#status'})}
};
</script>
<style scoped>
.settings-workbench{--settings-nav-width:218px;min-height:100dvh;overflow-x:clip}
.settings-workbench.nav-collapsed{--settings-nav-width:58px}
.settings-main{box-sizing:border-box;margin-left:var(--settings-nav-width);padding:28px clamp(20px,3vw,52px) 52px;min-width:0;transition:margin-left .18s ease;text-align:left}
.settings-main > *{max-width:1440px;margin-inline:auto}
.settings-page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:26px}
.settings-page-heading h1{margin:0;font-size:28px;line-height:1.3;font-weight:700;letter-spacing:-.025em;color:var(--ink)}
.settings-page-heading p{margin:7px 0 0;color:var(--secondary);font-size:14px;line-height:1.6}
.settings-heading-link{display:inline-flex;white-space:nowrap;align-items:center;padding:9px 13px;border:1px solid var(--stroke);color:var(--ink);border-radius:7px;text-decoration:none;background:var(--card)}
.settings-subnav{display:flex;gap:6px;margin-bottom:24px;border-bottom:1px solid var(--stroke)}
.settings-subnav button{font:inherit;color:var(--secondary);border:0;border-bottom:2px solid transparent;background:none;cursor:pointer;padding:12px 15px}
.settings-subnav button[aria-current='page']{color:var(--accent);border-color:var(--accent);font-weight:650}
.settings-panel{min-width:0}
@media(max-width:768px){.settings-main{margin-left:0;padding:20px 14px 44px}.settings-page-heading{margin-bottom:20px}.settings-page-heading h1{font-size:24px}.settings-page-heading p{font-size:13px}.settings-heading-link{font-size:12px}}
@media(prefers-reduced-motion:reduce){.settings-main{transition:none}}
</style>
