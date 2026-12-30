<template>
  <div class="album-catalog" :aria-busy="loading">
    <header>
      <h1>{{t('albums')}}</h1>
      <p>{{t('albumIntro')}}</p>
    </header>
    <p v-if="loading" role="status">{{t('loading')}}…</p>
    <div v-else-if="error" role="alert" class="album-empty">
      <p>{{t('albumUnavailable')}}</p><button type="button" @click="$emit('retry')">{{t('retry')}}</button>
    </div>
    <p v-else-if="!albums.length" class="album-empty">{{t('noAlbums')}}</p>
    <div v-else class="album-grid">
      <button v-for="item in albums" :key="item.id" type="button" class="album-card" @click="$emit('open',item.id)">
        <div class="album-cover">
          <ImageIcon aria-hidden="true"/>
          <img v-if="albumCover(item)" :src="albumCover(item)" loading="lazy" decoding="async" alt="" @error="hideBroken"/>
          <span>{{item.count}} {{t('albumPhotos')}}</span>
        </div>
        <div class="album-caption">
          <strong :title="item.title">{{item.title}}</strong>
          <p v-if="item.description">{{item.description}}</p>
        </div>
      </button>
    </div>
  </div>
</template>
<script setup>
import { Image as ImageIcon } from 'lucide-vue-next';
import { albumCover } from './publicAlbums';
defineProps({albums:{type:Array,default:()=>[]},loading:Boolean,error:Boolean,t:Function});
defineEmits(['open','retry']);
function hideBroken(e){e.target.style.visibility='hidden'}
</script>
<style scoped>
.album-catalog{max-width:1320px;margin:0 auto;padding:32px clamp(16px,4vw,48px) 48px}
.album-catalog header{margin:0 0 24px}
.album-catalog h1{margin:0 0 8px;font-size:clamp(24px,3vw,35px);font-weight:650;letter-spacing:-.04em}
.album-catalog header p,.album-empty{color:var(--secondary);margin:0;line-height:1.55}
.album-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:24px}
.album-catalog .album-card{min-width:0;display:block;width:100%;text-align:left;color:var(--ink);border-radius:8px;overflow:hidden;}
.album-card:focus-visible,.album-empty button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.album-cover{position:relative;aspect-ratio:4/3;overflow:hidden;border-radius:8px;background:var(--inset);display:grid;place-items:center;color:var(--secondary)}
.album-cover>svg{width:32px;height:32px}
.album-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .24s ease}
.album-card:hover img{transform:scale(1.025)}
.album-cover span{position:absolute;right:8px;bottom:8px;background:rgba(20,20,22,.74);color:#fff;font-size:12px;padding:5px 8px;border-radius:5px;font-variant-numeric:tabular-nums}
.album-caption{padding:12px 0 3px;min-width:0}
.album-caption strong{display:block;color:var(--ink);font-weight:650;font-size:16px;overflow-wrap:anywhere}
.album-caption p{margin:5px 0 0;font-size:13px;line-height:1.5;color:var(--secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.album-empty{padding:24px 0}
.album-empty button{text-decoration:underline;color:var(--accent);margin-top:12px}
@media(max-width:600px){.album-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 12px}.album-caption strong{font-size:14px}.album-caption p{font-size:12px}.album-cover span{font-size:11px;right:5px;bottom:5px}.album-catalog{padding-top:22px}}
@media(prefers-reduced-motion:reduce){.album-cover img{transition:none}}
</style>
