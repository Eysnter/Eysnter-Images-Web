<template>
  <div class="upload-wallpaper" aria-hidden="true">
    <img id="bg1" class="background-image1" alt="">
    <img id="bg2" class="background-image2" alt="">
  </div>
</template>
<script>
import backgroundManager from '@/mixins/backgroundManager'
export default {
  mixins:[backgroundManager],
  mounted(){
    this.initializeBackground('uploadBkImg', '.photo-page.upload-open')
  }
}
</script>
<style>
.upload-wallpaper {position:fixed; inset:0; pointer-events:none; z-index:-1; overflow:hidden; isolation:isolate}
.ey-ui.photo-page.upload-open.wallpaper-background-active {background:var(--paper)!important}
.ey-ui.photo-page.upload-open.wallpaper-background-active .ey-work {background:color-mix(in srgb,var(--paper) 90%,transparent);backdrop-filter:blur(16px);padding:clamp(12px,3vw,26px)}
</style>
