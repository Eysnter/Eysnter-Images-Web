<template>
  <el-form-item label="对象存储">
    <el-select :model-value="provider" :disabled="channel.fixed" @change="choose">
      <el-option value="s3" label="通用 S3" />
      <el-option value="cos" label="腾讯云 COS" />
      <el-option value="oss" label="阿里云 OSS" />
    </el-select>
  </el-form-item>
  <el-form-item label="存储地域" prop="region">
    <el-input :model-value="channel.region" :disabled="channel.fixed" @input="changeRegion"
      :placeholder="cos ? 'ap-guangzhou' : oss ? 'cn-hangzhou' : 'auto'" />
  </el-form-item>
  <el-form-item label="Bucket" prop="bucketName">
    <el-input v-model.trim="fields.bucketName" :disabled="channel.fixed" :placeholder="cos ? '名称-APPID' : '存储桶名称'" />
  </el-form-item>
  <el-form-item v-if="cos" label="AppID">
    <el-input v-model.trim="fields.appId" placeholder="完整桶名已带 AppID 时可留空" />
  </el-form-item>
  <el-form-item :label="cos ? 'SecretId' : 'AccessKey ID'" prop="accessKeyId">
    <el-input v-model.trim="fields.accessKeyId" :disabled="channel.fixed" type="password" show-password autocomplete="off" />
  </el-form-item>
  <el-form-item :label="cos ? 'SecretKey' : oss ? 'AccessKey Secret' : 'Secret Access Key'" prop="secretAccessKey">
    <el-input v-model.trim="fields.secretAccessKey" :disabled="channel.fixed" type="password" show-password autocomplete="new-password" />
  </el-form-item>
  <el-form-item label="Endpoint" prop="endpoint">
    <el-input v-model.trim="fields.endpoint" :disabled="channel.fixed" placeholder="https://…（不含桶名）" />
  </el-form-item>
  <el-form-item label="存储路径" v-if="!channel.fixed">
    <el-input v-model.trim="fields.storagePath" placeholder="可选，如 blog/，不改变图库目录" />
  </el-form-item>
  <el-form-item label="自定义域名">
    <el-input v-model.trim="fields.cdnDomain" placeholder="可选，如 https://img.example.com" />
  </el-form-item>
  <el-form-item label="网址后缀" v-if="!channel.fixed">
    <el-input v-model.trim="fields.urlSuffix" :placeholder="oss ? '?x-oss-process=…' : '?imageMogr2/…'" />
  </el-form-item>
  <el-form-item label="User-Agent">
    <el-input v-model.trim="fields.userAgent" placeholder="可选" />
  </el-form-item>
  <el-form-item v-if="provider === 's3'" :label="$t('sysUpload.pathStyle')">
    <el-switch v-model="fields.pathStyle" :disabled="channel.fixed" />
  </el-form-item>
</template>
<script setup>
import { computed } from 'vue'
import { preset, endpointFor } from './storageProviders'
const props = defineProps({channel: {type: Object, required: true}})
const fields = computed(() => props.channel)
const provider = computed(() => props.channel.provider || 's3')
const cos = computed(() => provider.value === 'cos')
const oss = computed(() => provider.value === 'oss')
function choose(value) {
  Object.assign(fields.value, preset(value), {accessKeyId:'', secretAccessKey:'', bucketName:'', appId:''})
}
function changeRegion(value) {
  const channel = fields.value
  if (provider.value !== 's3' && (!channel.endpoint || channel.endpoint === endpointFor(provider.value, channel.region))) {
    channel.endpoint = endpointFor(provider.value, value)
  }
  channel.region = value
}
</script>
