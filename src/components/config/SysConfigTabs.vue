<template>
  <aside class="settings-navigation" :class="{ 'is-collapsed': isCollapse }">
    <div class="settings-nav-heading">
      <strong v-if="!isCollapse">{{ isEn ? 'Settings' : '系统设置' }}</strong>
      <button type="button" class="settings-collapse" :aria-label="isCollapse ? (isEn ? 'Expand menu' : '展开设置') : (isEn ? 'Collapse menu' : '收起设置')" @click="$emit('update:isCollapse', !isCollapse)">
        <PanelLeftClose v-if="!isCollapse" /><PanelLeftOpen v-else />
      </button>
    </div>
    <nav class="settings-nav-list" :aria-label="isEn ? 'System settings' : '系统设置'">
      <button v-for="item in sections" :key="item.id" type="button" :title="isEn ? item.en : item.zh" :aria-label="isEn ? item.en : item.zh" :aria-current="activeIndex === item.id ? 'page' : undefined" :class="{active:activeIndex===item.id}" @click="$emit('update:activeIndex',item.id)">
        <component :is="icons[item.icon]" aria-hidden="true" /><span v-if="!isCollapse">{{ isEn ? item.en : item.zh }}</span>
      </button>
    </nav>
    <div class="settings-mobile-picker">
      <label for="mobile-settings-nav">{{ isEn ? 'Settings' : '系统设置' }}</label>
      <select id="mobile-settings-nav" :value="activeIndex" @change="$emit('update:activeIndex',$event.target.value)">
        <option v-for="item in sections" :key="item.id" :value="item.id">{{ isEn ? item.en : item.zh }}</option>
      </select>
    </div>
  </aside>
</template>
<script>
import { Activity, Images, Palette, CloudUpload, Gauge, ShieldCheck, Plug, Sparkles, Wrench, PanelLeftClose, PanelLeftOpen } from 'lucide-vue-next';
import { settingSections } from '@/utils/settingsNavigation';
const icons={Activity,Images,Palette,CloudUpload,Gauge,ShieldCheck,Plug,Sparkles,Wrench};
export default {
 name:'SysConfigTabs',
 components:{PanelLeftClose,PanelLeftOpen},
 props:{activeIndex:{type:String,default:'status'},isCollapse:{type:Boolean,default:false}},
 emits:['update:activeIndex','update:isCollapse'],
 computed:{sections:()=>settingSections,icons:()=>icons,isEn(){return this.$i18n.locale==='en'}}
};
</script>
<style scoped>
.settings-navigation{position:fixed;z-index:1980;top:51px;bottom:0;left:0;width:var(--settings-nav-width);display:flex;flex-direction:column;box-sizing:border-box;border-right:1px solid var(--stroke);background:var(--card);padding:18px 12px;transition:width .18s ease;overflow:auto;}
.settings-nav-heading{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:0 4px 16px;color:var(--ink);font-size:15px;white-space:nowrap}
.settings-collapse,.settings-nav-list button{display:flex;align-items:center;gap:11px;border:0;border-radius:7px;color:var(--ink);background:transparent;cursor:pointer;font:inherit;text-align:left}
.settings-collapse{padding:8px;flex:none}.settings-collapse:hover,.settings-nav-list button:hover{background:var(--hover)}
.settings-nav-list{display:grid;gap:4px}.settings-nav-list button{width:100%;min-height:43px;padding:10px 12px;white-space:nowrap}.settings-nav-list button svg,.settings-collapse svg{width:18px;height:18px;flex:none;stroke-width:1.8}
.settings-nav-list button.active{background:var(--tint);color:var(--accent);font-weight:650}
.settings-nav-list button:focus-visible,.settings-collapse:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.settings-navigation.is-collapsed{padding-inline:7px}.is-collapsed .settings-nav-heading{justify-content:center;margin-inline:0}.is-collapsed .settings-nav-list button{justify-content:center;padding-inline:0}
.settings-mobile-picker{display:none}
@media(max-width:768px){.settings-navigation{position:sticky;top:51px;bottom:auto;width:100%;padding:10px 14px;z-index:1900;border-right:0;border-bottom:1px solid var(--stroke);overflow:visible}.settings-nav-heading,.settings-nav-list{display:none}.settings-mobile-picker{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--ink);font-size:14px;font-weight:600}.settings-mobile-picker select{max-width:64%;min-height:38px;border:1px solid var(--stroke);border-radius:7px;background:var(--inset);color:var(--ink);font:inherit;padding:7px 12px;flex:1}}
</style>
