<template>
    <div v-if="inline" v-show="show" class="settings-save-bar" :class="{'is-dirty':dirty || loading}" role="group" :aria-label="$i18n.locale==='en'?'Save settings':'保存设置'">
        <span class="settings-save-status" role="status"><span v-if="dirty" class="settings-save-dot" />{{ loading ? $t('floatingSave.saving') : dirty ? ($i18n.locale==='en'?'Unsaved changes':'有未保存的修改') : ($i18n.locale==='en'?'No unsaved changes':'无未保存的修改') }}</span>
        <div class="settings-save-actions">
            <button v-if="dirty" type="button" :disabled="loading" class="settings-discard" @click="requestDiscard">{{ $i18n.locale==='en'?'Discard':'撤销修改' }}</button>
            <button type="button" class="settings-save-action" :disabled="loading || !dirty" @click="handleClick"><font-awesome-icon :icon="loading?'spinner':'save'" :spin="loading" /> {{ loading ? $t('floatingSave.saving') : $t('floatingSave.save') }}</button>
        </div>
    </div>
    <transition v-else name="fade-up">
        <div 
            v-show="visible"
            class="floating-save-btn" 
            :class="{ 'is-loading': loading }"
            @click="handleClick"
        >
            <span v-if="dirty" class="unsaved-dot" role="img" :aria-label="$t('floatingSave.unsaved')" />
            <font-awesome-icon v-if="loading" icon="spinner" spin />
            <font-awesome-icon v-else icon="save" />
            <span class="save-text">{{ loading ? $t('floatingSave.saving') : $t('floatingSave.save') }}</span>
        </div>
    </transition>
</template>

<script>
export default {
    name: 'FloatingSaveButton',
    emits: ['click'],
    props: {
        inline: Boolean,
        dirty: {
            type: Boolean,
            default: false
        },
        loading: {
            type: Boolean,
            default: false
        },
        show: {
            type: Boolean,
            default: true
        }
    },
    data() {
        return {
            visible: false,
            visibilityTimer: null
        };
    },
    watch: {
        show: {
            immediate: true,
            handler(val) {
                clearTimeout(this.visibilityTimer);
                if (val) {
                    // 延迟显示，等待 Element Plus 加载遮罩淡出动画完成
                    this.visibilityTimer = setTimeout(() => {
                        this.visible = true;
                    }, 600);
                } else {
                    this.visible = false;
                }
            }
        }
    },
    beforeUnmount() {
        clearTimeout(this.visibilityTimer);
    },
    methods: {
        requestDiscard(event){event.currentTarget.dispatchEvent(new CustomEvent('settings-discard',{bubbles:true}))},
        handleClick() {
            if (!this.loading) {
                this.$emit('click');
            }
        }
    }
};
</script>

<style scoped>
.settings-save-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;position:relative;margin-top:26px;padding:12px 14px;border:1px solid var(--stroke);border-radius:10px;background:var(--card);color:var(--ink);z-index:50;text-align:left;box-sizing:border-box}
.settings-save-bar.is-dirty{position:sticky;bottom:12px}.settings-save-status{display:flex;align-items:center;gap:8px;color:var(--secondary);font-size:13px}.settings-save-dot{width:8px;height:8px;background:var(--accent);border-radius:50%;flex:none}
.settings-save-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.settings-save-actions button{min-height:38px;font:inherit;font-size:13px;white-space:nowrap;border-radius:7px;padding:8px 14px;cursor:pointer}.settings-discard{background:var(--inset);color:var(--ink);border:1px solid var(--stroke)}.settings-save-action{background:var(--action);color:var(--on-action);border:1px solid var(--action);font-weight:600}.settings-save-actions button:disabled{opacity:.55;cursor:default}.settings-save-actions button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(max-width:480px){.settings-save-bar{align-items:flex-start;flex-wrap:wrap;bottom:8px;padding:10px}.settings-save-actions{margin-left:auto}}

.floating-save-btn {
    position: fixed;
    right: var(--floating-btn-right, 24px);
    bottom: var(--floating-btn-bottom, 24px);
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 10px 18px;
    background: var(--primary-color);
    color: var(--floating-btn-color);
    border-radius: 50px;
    cursor: pointer;
    box-shadow: var(--floating-btn-shadow);
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    z-index: 100;
    font-weight: 500;
    font-size: 13px;
    user-select: none;
}

.floating-save-btn:hover {
    box-shadow: var(--floating-btn-shadow-hover);
}

.unsaved-dot {
    position: absolute;
    top: -3px;
    left: -3px;
    width: 10px;
    height: 10px;
    box-sizing: content-box;
    border: 2px solid var(--el-bg-color);
    border-radius: 50%;
    background: var(--el-color-danger);
    pointer-events: none;
}

.floating-save-btn:active {
    transform: translateY(-1px);
    box-shadow: var(--floating-btn-shadow);
}

.floating-save-btn.is-loading {
    cursor: not-allowed;
    opacity: 0.8;
}

.floating-save-btn.is-loading:hover {
    transform: none;
}

.floating-save-btn svg {
    font-size: 14px;
}

/* 进出场位移独立于按压反馈，透明度优先于保存中状态。 */
.fade-up-enter-active {
    transition: opacity 0.3s ease-out, translate 0.3s ease-out;
}

.fade-up-leave-active {
    transition: opacity 0.2s ease-in, translate 0.2s ease-in;
}

.floating-save-btn.fade-up-enter-from {
    opacity: 0;
    translate: 0 20px;
}

.floating-save-btn.fade-up-leave-to {
    opacity: 0;
    translate: 0 10px;
}

/* 移动端适配 */
@media (max-width: 768px) {
    .floating-save-btn {
        right: 16px;
        bottom: 16px;
        padding: 10px 16px;
        font-size: 12px;
    }
    
    .floating-save-btn svg {
        font-size: 12px;
    }
}

@media (max-width: 480px) {
    .floating-save-btn {
        right: 12px;
        bottom: 12px;
        width: 44px;
        height: 44px;
        box-sizing: border-box;
        justify-content: center;
        padding: 0;
        border-radius: 50%;
    }
    
    .save-text {
        display: none;
    }
    
    .floating-save-btn svg {
        font-size: 16px;
    }
}
</style>
