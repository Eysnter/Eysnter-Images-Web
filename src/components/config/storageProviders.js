export function endpointFor(provider, region) {
  const code = region.trim().replace(/^oss-/, '')
  if (provider === 'cos') return 'https://cos.' + code + '.myqcloud.com'
  if (provider === 'oss') return 'https://s3.oss-' + code + '.aliyuncs.com'
  return ''
}

export function preset(provider) {
  const region = {cos:'ap-guangzhou', oss:'cn-hangzhou', s3:'auto'}[provider]
  return {provider, region, endpoint:endpointFor(provider, region), pathStyle:false}
}

export function prepareStorage(channel) {
  if (channel.fixed) return
  if (channel.provider === 'oss') channel.region = channel.region.trim().replace(/^oss-/, '')
  if (channel.provider === 'cos') {
    const suffix = channel.bucketName.match(/-(\d+)$/)?.[1]
    if (channel.appId && !/^\d+$/.test(channel.appId)) return 'AppID 应为数字'
    if (suffix && channel.appId && suffix !== channel.appId) return '桶名与 AppID 不一致'
    if (!suffix && !channel.appId) return '请填写 AppID 或包含 AppID 的完整桶名'
    if (!suffix) channel.bucketName += '-' + channel.appId
  }
  if (['cos','oss'].includes(channel.provider)) {
    if (!/^[a-z]+-[a-z0-9-]+$/.test(channel.region)) return '请检查存储地域'
    if (!/^https?:\/\//.test(channel.endpoint)) channel.endpoint = 'https://' + channel.endpoint
    if (!/^https:\/\/[^/?#@\s]+\/?$/.test(channel.endpoint)) return '请使用 HTTPS 服务端点，不要包含路径'
    channel.pathStyle = false
  }
  if (channel.cdnDomain && !/^https?:\/\/[^\s?#]+$/.test(channel.cdnDomain)) return '请填写完整的自定义域名'
  if (/(^|\/)\.{1,2}(\/|$)|[\\?#]/.test(channel.storagePath || '')) return '存储路径无效'
  if (channel.urlSuffix && !/^\?[^#\s]+$/.test(channel.urlSuffix)) return '网址后缀应以 ? 开头'
}
