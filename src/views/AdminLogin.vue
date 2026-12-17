<template>
  <div class="studio-login">
    <header class="login-bar">
      <router-link to="/" class="back"><ArrowLeft :size="17" />返回首页</router-link>
      <button type="button" class="mode" aria-label="切换亮暗模式" @click="toggleTheme">
        <Sun v-if="$store.getters.useDarkMode" /><Moon v-else />
      </button>
    </header>
    <main>
      <form @submit.prevent="handleLogin(form)">
        <div class="owner"><span><img v-if="avatar && !failed" :src="avatar" alt="" @error="failed=true"><Camera v-else /></span>{{ config.ownerName || 'Eysnter' }}’s Photo Gallery</div>
        <h1>管理端登录</h1>
        <label for="account">{{ $t('login.username') }}</label>
        <div class="field"><UserRound/><input id="account" v-model.trim="form.username" autocomplete="username" required :placeholder="$t('login.usernamePlaceholder')" /></div>
        <label for="password">{{ $t('login.password') }}</label>
        <div class="field"><LockKeyhole/><input id="password" v-model="form.password" :type="reveal?'text':'password'" autocomplete="current-password" required :placeholder="$t('login.adminPasswordPlaceholder')" />
          <button type="button" :aria-label="reveal?'隐藏密码':'显示密码'" @click="reveal=!reveal"><EyeOff v-if="reveal"/><Eye v-else/></button>
        </div>
        <button type="submit" class="submit" :disabled="isLoading">{{ isLoading ? '正在验证…' : '登录管理端' }} <ArrowRight /></button>
      </form>
    </main>
  </div>
</template>
<script>
import { UserRound, LockKeyhole, Eye, EyeOff, Camera, ArrowLeft, ArrowRight, Moon, Sun } from 'lucide-vue-next'
import backgroundManager from '@/mixins/backgroundManager'
import axios from '@/utils/axios'
export default {
    mixins:[backgroundManager],
    mounted(){ this.initializeBackground('adminLoginBkImg', '.studio-login', false, true) },
    components:{ UserRound, LockKeyhole, Eye, EyeOff, Camera, ArrowLeft, ArrowRight, Moon, Sun },
    data() {
        return { isLoading:false, reveal:false, failed:false, form:{username:'',password:''} }
    },
    computed:{
        config(){ return this.$store.getters.userConfig || {} },
        avatar(){ return this.config.logoUrl || this.config.siteIcon }
    },
    methods: {
        toggleTheme(){
            this.$store.commit('setCusDarkMode',true)
            this.$store.commit('setUseDarkMode',!this.$store.getters.useDarkMode)
        },
        async handleLogin(formData) {
            if (this.isLoading) return;
            const { username, password } = formData;
            
            this.isLoading = true;
            
            const loginPromise = axios.post('/api/auth/adminLogin', {
                username,
                password
            }, {
                withCredentials: true
            }).then(response => ({ response })).catch(error => ({ error }));

            try {
                const result = await loginPromise;
                
                if (result.response && result.response.status === 200) {
                    // 认证成功，标记已登录状态（不再存储密码）
                    // 会话 Token 已通过 HttpOnly Cookie 由后端设置
                    this.$store.commit('setAdminLoggedIn', true);
                    const target=this.$route.query.next
                    this.$router.replace(typeof target==='string' && /^\/(dashboard|customerConfig|systemConfig)(#[a-zA-Z]+)?$/.test(target) ? target : '/dashboard');
                } else {
                    const error = result.error || new Error('Unknown error');
                    this.isLoading = false;
                    if (error.response && error.response.status === 401) {
                        this.$message.error(this.$t('login.adminFailed'));
                    } else {
                        this.$message.error(this.$t('login.serverError'));
                    }
                }
            } catch (error) {
                // Should not reach here due to inner catch, but just in case
                this.isLoading = false;
                this.$message.error(this.$t('login.systemError'));
            }
        }
    }
}
</script>

<style scoped>
.studio-login {background:var(--surface);color:var(--ink);min-height:100dvh;text-align:left;font:14px/1.5 Inter,"Microsoft YaHei",sans-serif}
.login-bar, .back, .owner, button, .field {display:flex;align-items:center;gap:10px}
.studio-login.wallpaper-background-active :is(.back,.mode) {background:var(--card);border-radius:8px;padding:8px}
.login-bar {justify-content:space-between;padding:12px 5vw}
button,.back {cursor:pointer;color:inherit;text-decoration:none;border:0;background:none;font:inherit;padding:6px}
button:hover,.back:hover {color:var(--accent)}
svg {width:18px;height:18px;flex:none}
main {display:grid;place-items:center;min-height:calc(100dvh - 115px);padding:18px;box-sizing:border-box}
form {width:min(100%,400px);box-sizing:border-box;padding:clamp(22px,5vw,36px);background:var(--card);border:1px solid var(--stroke);border-radius:20px;box-shadow:0 18px 68px #10101714}
.owner {font-weight:600;letter-spacing:-.25px}
.owner span {display:grid;place-items:center;background:var(--tint);color:var(--accent);height:36px;width:36px;border-radius:10px;overflow:hidden}
img {width:36px;height:36px;object-fit:cover}
h1 {font-size:25px;margin:28px 0 24px}
label {font-weight:550;display:block;margin:17px 0 7px}
.field {height:46px;background:var(--surface);border:1px solid var(--stroke);border-radius:10px;padding:0 12px;color:var(--secondary)}
.field:focus-within {border-color:var(--accent);box-shadow:0 0 0 3px var(--tint)}
input {min-width:0;flex:1;color:var(--ink);font:inherit;background:none;outline:0;border:none}
input:-webkit-autofill {-webkit-text-fill-color:var(--ink);box-shadow:0 0 0 50px var(--surface) inset}
.submit {margin-top:28px;width:100%;height:47px;border-radius:10px;background:var(--ink);color:var(--card);padding:0 16px;font-weight:650;justify-content:space-between}
.submit:hover {background:var(--accent);color:var(--card)}
</style>
