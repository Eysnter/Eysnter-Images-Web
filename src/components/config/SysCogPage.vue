<template>
    <div class="page-settings" v-loading="loading">
        <p v-if="loadError" role="alert">{{ loadError }} <button type="button" @click="$emit('retry')">{{ isEn?'Reload settings':'重新加载' }}</button></p>
        <section v-for="group in groupedSettings" :key="group.id" class="settings-group">
            <h2>{{ isEn ? group.en : group.zh }}</h2>
            <el-form :model="settings" class="settings-rows">
                <el-form-item
                    v-for="setting in group.items"
                    :key="setting.id"
                    :class="{
                        'announcement-manual-height': setting.id === 'announcement'
                            && announcementManualHeight !== null
                    }"
                    :style="setting.id === 'announcement' && announcementManualHeight !== null
                        ? { '--announcement-manual-height': `${announcementManualHeight}px` }
                        : undefined">
                    <template #label>
                        {{ setting.id === 'logoUrl' && $i18n.locale === 'zh-CN' ? '图库与后台头像' : localized(setting, 'label') }}
                        <el-tooltip v-if="setting.tooltip" :content="localized(setting, 'tooltip')" placement="top" raw-content>
                            <font-awesome-icon icon="question-circle" style="margin-left: 5px; cursor: pointer;"/>
                        </el-tooltip>
                    </template>
                    <div v-if="setting.id === 'bkOpacity'" class="setting-range">
                        <input type="range" min="0" max="1" step="0.01" :value="opacityValue" :disabled="setting.fixed" :aria-label="localized(setting,'label')" @input="setNumber(setting,$event.target.value)" />
                        <output>{{ Math.round(opacityValue * 100) }}%</output>
                    </div>
                    <div v-else-if="['bkInterval','defaultCompressBar','defaultCompressQuality'].includes(setting.id)" class="setting-unit">
                        <el-input v-model="setting.value" :disabled="setting.fixed" :placeholder="localized(setting,'placeholder')" inputmode="decimal" />
                        <span>{{ setting.id === 'bkInterval' ? 'ms' : 'MB' }}</span>
                    </div>
                    <el-select v-else-if="setting.type === 'select'" v-model="setting.value" :disabled="setting.fixed" :placeholder="localized(setting, 'placeholder')" style="width: 100%">
                        <el-option
                            v-for="option in setting.options"
                            :key="option.value"
                            :label="localizedOption(option)"
                            :value="option.value">
                        </el-option>
                    </el-select>
                    <!-- 如果是channelName类型则使用渠道名选择器 -->
                    <el-select v-else-if="setting.type === 'channelName'" v-model="setting.value" :disabled="!currentUploadChannel || currentChannelList.length === 0" :placeholder="$t('sysPage.channelSelectPlaceholder')" clearable style="width: 100%">
                        <el-option
                            v-for="ch in currentChannelList"
                            :key="ch.name"
                            :label="ch.name"
                            :value="ch.name">
                        </el-option>
                    </el-select>
                    <!-- 如果是boolean类型则使用切换按钮 -->
                    <el-switch v-else-if="setting.type === 'boolean'" v-model="setting.value" :disabled="setting.fixed"></el-switch>
                    <!-- 如果是textarea类型则使用可拖拽文本域 -->
                    <el-input
                        v-else-if="setting.type === 'textarea'"
                        v-model="setting.value"
                        type="textarea"
                        :autosize="{ minRows: 2, maxRows: setting.id === 'announcement' ? 8 : undefined }"
                        resize="vertical"
                        :disabled="setting.fixed"
                        :placeholder="localized(setting, 'placeholder')"
                        @mousedown="handleAnnouncementResizeStart($event, setting)">
                    </el-input>
                    <!-- 否则使用输入框 -->
                    <el-input v-else v-model="setting.value" :disabled="setting.fixed" :placeholder="localized(setting, 'placeholder')"></el-input>
                    <div v-if="setting.id === 'announcement'" class="announcement-refresh-option">
                        <el-checkbox v-model="refreshAnnouncement">
                            {{ $t('sysPage.refreshAnnouncement') }}
                        </el-checkbox>
                    </div>
                </el-form-item>
            </el-form>
            <div v-if="group.id==='theme'" class="theme-preview" aria-live="polite">
              <div class="theme-preview-sample" :class="{'is-light':themeValue==='light'}" :style="{'--preview-opacity':opacityValue}"><span>Aa</span></div>
              <div>{{ isEn?'Theme sample':'主题与透明度示意' }} · {{Math.round(opacityValue*100)}}%<br>{{ isEn?'Illustrative background, not a live site change.':'示意背景；保存后才应用到网站。' }}</div>
            </div>
        </section>
        <FloatingSaveButton inline :show="!loading && !loadError" :loading="saving" :dirty="hasUnsavedChanges" @click="saveSettings" />
    </div>
</template>

<script>
import fetchWithAuth from '@/utils/fetchWithAuth';
import axios from '@/utils/axios';
import FloatingSaveButton from '@/components/FloatingSaveButton.vue';
import unsavedSettings from '@/mixins/unsavedSettings';
import { groupPageSettings } from '@/utils/settingsNavigation';

export default {
mixins: [unsavedSettings],
props:{section:{type:String,default:'page'}},
emits:['retry'],
components: {
    FloatingSaveButton
},
data() {
    return {
        settings: {
            config: []
        },
        // 加载状态
        loading: true,
        loadError: '',
        saving: false,
        // 即使公告内容未变化，也在本次保存时刷新公告已读状态
        refreshAnnouncement: false,
        // 公告文本域手动拖拽后的高度
        announcementManualHeight: null,
        announcementResizeMouseUpHandler: null,
        // 可用渠道列表
        availableChannels: {}
    };
},
computed: {
    editableSettings() {
        return {
            config: this.settings.config.map(({ id, value }) => ({ id, value })),
            refreshAnnouncement: this.refreshAnnouncement
        };
    },
    isEn() {
        return this.$i18n.locale === 'en';
    },
    groupedSettings() { return groupPageSettings(this.settings.config || [], this.section==='upload-defaults'); },
    themeValue(){return this.settings.config?.find(s=>s.id==='defaultTheme')?.value || 'dark'},
    opacityValue(){const v=this.settings.config?.find(s=>s.id==='bkOpacity')?.value;const n=v===''||v===null||v===undefined?1:Number(v);return Number.isFinite(n)?Math.min(1,Math.max(0,n)):1},
    // 当前选择的上传渠道
    currentUploadChannel() {
        const channelSetting = this.settings.config?.find(s => s.id === 'defaultUploadChannel');
        return channelSetting?.value || '';
    },
    // 当前渠道类型对应的渠道列表
    currentChannelList() {
        return this.availableChannels[this.currentUploadChannel] || [];
    }
},
watch: {
    // 监听上传渠道变化，清空渠道名称（如果不在新列表中）
    currentUploadChannel(newVal, oldVal) {
        if (!this.loading && newVal !== oldVal) {
            const channelNameSetting = this.settings.config?.find(s => s.id === 'defaultChannelName');
            if (channelNameSetting) {
                const newChannelList = this.availableChannels[newVal] || [];
                if (!newChannelList.some(ch => ch.name === channelNameSetting.value)) {
                    channelNameSetting.value = '';
                }
            }
        }
    }
},
methods: {
    setNumber(setting,value){setting.value=typeof setting.value==='number'?Number(value):String(value)},
    localized(item, field) {
        if (this.isEn && item[field + '_en']) return item[field + '_en'];
        return item[field] || '';
    },
    localizedOption(option) {
        if (this.isEn && option.label_en) return option.label_en;
        return option.label;
    },
    handleAnnouncementResizeStart(event, setting) {
        if (setting.id !== 'announcement') return;

        const textarea = event.target.closest?.('textarea');
        if (!textarea) return;

        const rect = textarea.getBoundingClientRect();
        const resizeHandleSize = 24;
        const isResizeHandle = event.clientX >= rect.right - resizeHandleSize
            && event.clientY >= rect.bottom - resizeHandleSize;
        if (!isResizeHandle) return;

        const formItem = textarea.closest('.el-form-item');
        if (this.announcementResizeMouseUpHandler) {
            window.removeEventListener('mouseup', this.announcementResizeMouseUpHandler);
        }

        const startHeight = textarea.offsetHeight;
        textarea.style.height = `${startHeight}px`;
        formItem?.classList.remove('announcement-manual-height');
        this.announcementResizeMouseUpHandler = () => {
            const resizedHeight = textarea.offsetHeight;
            const manualHeight = Math.abs(resizedHeight - startHeight) > 1
                ? resizedHeight
                : this.announcementManualHeight;
            if (manualHeight !== null) {
                this.announcementManualHeight = manualHeight;
                formItem?.style.setProperty('--announcement-manual-height', `${manualHeight}px`);
                formItem?.classList.add('announcement-manual-height');
            }
            this.announcementResizeMouseUpHandler = null;
        };
        window.addEventListener('mouseup', this.announcementResizeMouseUpHandler, { once: true });
    },
    async saveSettings() {
        if (this.saving) return;
        const submitted = JSON.parse(JSON.stringify({ ...this.settings, refreshAnnouncement: this.refreshAnnouncement }));
        this.saving = true;
        try {
            const response = await fetchWithAuth('/api/manage/sysConfig/page', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(submitted)
            });
            if (!response.ok) throw new Error(this.$t('floatingSave.failed'));
            if (this.refreshAnnouncement === submitted.refreshAnnouncement) this.refreshAnnouncement = false;
            this.markSettingsSaved({
                config: submitted.config.map(({ id, value }) => ({ id, value })),
                refreshAnnouncement: false
            });
            await this.$store.dispatch('fetchUserConfig');
            this.$message.success(this.$t('sysPage.settingsSaved'));
        } catch {
            this.$message.error(this.$t('floatingSave.failed'));
        } finally {
            this.saving = false;
        }
    },
    // 获取可用渠道列表
    async fetchAvailableChannels() {
        try {
            const response = await axios.get('/api/channels');
            if (response.data) {
                this.availableChannels = response.data;
            }
        } catch (error) {
            console.error('Failed to fetch available channels:', error);
        }
    }
},
beforeUnmount() {
    if (this.announcementResizeMouseUpHandler) {
        window.removeEventListener('mouseup', this.announcementResizeMouseUpHandler);
    }
},
mounted() {
    this.loading = true;
    // 获取可用渠道列表
    this.fetchAvailableChannels();
    // 获取上传设置
    fetchWithAuth('/api/manage/sysConfig/page')
    .then((response) => {if(!response.ok)throw new Error('settings unavailable');return response.json()})
    .then(async (data) => {
        if(!Array.isArray(data?.config))throw new Error('settings unavailable');
        this.settings = data;
        // 初始化配置项默认值，并规范化布尔类型
        if (this.settings.config) {
            this.settings.config.forEach(setting => {
                if ((setting.value === undefined || setting.value === null || setting.value === '')
                    && setting.default !== undefined) {
                    setting.value = setting.default;
                }
                if (setting.type === 'boolean') {
                    // 将字符串转换为布尔值
                    if (typeof setting.value === 'string') {
                        setting.value = setting.value === 'true';
                    }
                }
            });
        }
        await this.$nextTick();
        this.markSettingsSaved();
    })
    .catch(()=>{this.loadError=this.isEn?'Unable to load settings.':'无法读取设置，请刷新重试。'})
    .finally(() => {
        this.loading = false;
    });
}
};
</script>

<style scoped>
.page-settings{min-width:0}
.settings-group{margin:0 0 25px;text-align:left}
.settings-group h2{margin:0 0 10px;font-size:16px;color:var(--ink);font-weight:650}
.settings-rows{border:1px solid var(--stroke);border-radius:12px;background:var(--card);padding:0 18px;overflow:visible}
.settings-rows :deep(.el-form-item){margin:0;min-height:65px;display:grid;grid-template-columns:minmax(130px,1fr) minmax(0,460px);align-items:center;gap:22px;padding:13px 0;border-bottom:1px solid var(--stroke);box-sizing:border-box}
.settings-rows :deep(.el-form-item:last-child){border-bottom:0}
.settings-rows :deep(.el-form-item__label){width:auto!important;height:auto;line-height:1.45;padding:0;text-align:left;display:flex;justify-content:flex-start!important;align-items:center;gap:6px;font-weight:550;color:var(--ink)}
.settings-rows :deep(.el-form-item__content){width:100%;min-width:0;margin:0!important}
.settings-rows :deep(.el-input),.settings-rows :deep(.el-select){width:100%;min-width:0}
.settings-rows :deep(.el-switch){--el-switch-on-color:var(--accent);margin-left:auto}
.settings-rows :deep(.el-form-item:has(textarea)){align-items:start}
.settings-rows :deep(.el-form-item:has(textarea) .el-form-item__content){display:flex;flex-direction:column;align-items:start}
.announcement-manual-height :deep(.el-textarea__inner){height:var(--announcement-manual-height)!important}
.announcement-refresh-option{width:100%;margin-top:10px}
.setting-range{display:flex;align-items:center;gap:15px;width:100%;min-width:0}
.setting-range input{accent-color:var(--accent);flex:1;min-width:0;cursor:pointer}
.setting-range output{font-variant-numeric:tabular-nums;color:var(--ink);min-width:44px;text-align:right;font-size:13px}
.setting-unit{display:flex;align-items:center;gap:9px;width:100%;color:var(--secondary)}
.setting-unit span{flex:none}
.theme-preview{margin-top:10px;border:1px solid var(--stroke);border-radius:10px;padding:12px;display:flex;align-items:center;gap:14px;background:var(--card);color:var(--secondary);font-size:13px}
.theme-preview-sample{width:116px;height:66px;flex:none;border-radius:7px;background:#19191c;color:#eee;border:1px solid #7774;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}
.theme-preview-sample::before{content:'';position:absolute;inset:0;background:linear-gradient(145deg,#897eac,#ce99a7 50%,#627f9a);opacity:var(--preview-opacity)}
.theme-preview-sample.is-light{background:#fff;color:#252529}.theme-preview-sample span{position:relative;background:inherit;border-radius:4px;padding:5px 12px;z-index:1;font-weight:600}
@media(max-width:650px){.settings-rows{padding:0 12px}.settings-rows :deep(.el-form-item){grid-template-columns:1fr;gap:8px;padding:13px 0;min-height:auto}.settings-rows :deep(.el-form-item__label){font-size:13px}.settings-rows :deep(.el-switch){margin-left:0}.theme-preview{align-items:flex-start}.theme-preview-sample{width:96px}}
</style>
