export const settingSections = [
  { id: 'status', icon: 'Activity', zh: '概览', en: 'Overview', subtitle: '运行状态、统计与版本', subtitleEn: 'Health, statistics and version' },
  { id: 'gallery', icon: 'Images', zh: '展示', en: 'Display', subtitle: '管理首页可见照片与收藏', subtitleEn: 'Homepage visibility and favorites' },
  { id: 'page', icon: 'Palette', zh: '外观', en: 'Appearance', subtitle: '网站品牌、主题、背景与页脚', subtitleEn: 'Brand, theme, backgrounds and footer' },
  { id: 'upload', icon: 'CloudUpload', zh: '上传', en: 'Upload', subtitle: '存储渠道、上传格式与有效期', subtitleEn: 'Storage channels, file formats and expiry' },
  { id: 'performance', icon: 'Gauge', zh: '性能', en: 'Performance', subtitle: '照片墙预览图与加载优化', subtitleEn: 'Preview images and loading optimization' },
  { id: 'security', icon: 'ShieldCheck', zh: '安全', en: 'Security', subtitle: '账号、上传审核与访问规则', subtitleEn: 'Accounts, moderation and access rules' },
  { id: 'others', icon: 'Plug', zh: '集成', en: 'Integrations', subtitle: '随机图片接口、公开浏览、WebDAV 与 Cloudflare', subtitleEn: 'Image API, public browsing, WebDAV and Cloudflare' },
  { id: 'ai', icon: 'Sparkles', zh: '智能', en: 'AI', subtitle: '模型、提示词与自动标签', subtitleEn: 'Models, prompts and automatic tags' },
  { id: 'maintenance', icon: 'Wrench', zh: '维护', en: 'Maintenance', subtitle: '索引、备份、恢复及内容检查', subtitleEn: 'Index, backups, restore and content checks' }
];
export const normalizeSettingsHash = value => {
  const id = String(value || '').replace(/^#/, '');
  return id === 'upload-defaults' || settingSections.some(s => s.id === id) ? id : 'status';
};
export const activeSettingsSection = value => normalizeSettingsHash(value) === 'upload-defaults' ? 'upload' : normalizeSettingsHash(value);
const sections = [
  { id:'brand', zh:'网站品牌', en:'Site identity', ids:['siteTitle','ownerName','siteIcon','logoUrl','logoLink','urlPrefix'] },
  { id:'theme', zh:'主题与背景', en:'Theme and backgrounds', ids:['defaultTheme','bkInterval','bkOpacity'] },
  { id:'public', zh:'访客页面', en:'Public pages', ids:['announcement','loginBkImg','uploadBkImg','footerLink','disableFooter'] },
  { id:'admin', zh:'管理端背景', en:'Admin backgrounds', ids:['adminLoginBkImg','adminBkImg'] },
  { id:'defaults', zh:'上传默认项', en:'Upload defaults', ids:['showDirectorySuggestions','defaultUploadChannel','defaultChannelName','defaultUploadFolder','defaultUploadNameType'], upload:true },
  { id:'compression', zh:'转换与压缩', en:'Conversion and compression', ids:['defaultConvertToWebp','defaultCustomerCompress','defaultCompressBar','defaultCompressQuality'], upload:true }
];
export function groupPageSettings(fields = [], upload = false) {
  const known = new Set(sections.flatMap(s=>s.ids));
  const result = sections.filter(s=>!!s.upload===upload).map(s=>({...s,items:fields.filter(f=>s.ids.includes(f.id))})).filter(s=>s.items.length);
  if (!upload) {
    const unknown = fields.filter(f=>!known.has(f.id));
    if (unknown.length) result.push({id:'more',zh:'其他设置',en:'Other settings',items:unknown});
  }
  return result;
}
export function visibleChannelTypes(types, filter, getChannels) {
  return types.filter(type=>filter ? type.value===filter : getChannels(type.value).length>0);
}
