# Eysnter Images Web

[Eysnter Images](https://github.com/Eysnter/Eysnter-Images) 的 Vue 3 前端，包含照片墙、图片预览、上传和管理界面。

## 本地开发

先启动图床后端，然后在本仓库根目录运行以下命令。

```sh
npm ci
npm run serve
```

打开 [本地图库](http://127.0.0.1:3000)。开发服务器默认代理到 `http://127.0.0.1:8080`。若后端地址不同，在本地 `.env.local` 中设置 `VUE_APP_BACKEND_URL` 后重启开发服务器。

## 测试与构建

```sh
npm test
npm run build
```

构建产物位于 `dist/`。生产环境需要同域的图床接口。使用一体化部署时，将 `dist/` 内的文件同步到后端仓库的 `frontend-dist/`，再按后端仓库的部署说明构建。前端仓库的提交不会自动更新后端仓库中的静态文件。

## 许可

保留原作者 MarSeventh 的 [MIT 许可](LICENSE)。
