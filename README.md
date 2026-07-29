# 字芽

一个移动端优先的小学生识字 MVP。孩子可以拍摄书本、路牌或包装上的印刷体，在浏览器本地完成 OCR，确认后把单字加入 MySQL 识字库。

## 隐私设计

- OCR 使用 Tesseract.js 在浏览器 Web Worker 中运行。
- 原始图片不会上传到后端，也不会写入 MySQL 或文件系统。
- 页面只使用临时 Blob URL 预览图片，离开识别流程后立即释放。
- 后端只接收用户确认的汉字和最多 500 字的 OCR 来源文本。
- Tesseract Worker、WASM 和中文模型均由本站同源提供，不依赖海外 CDN。
- Tesseract 中文模型可能被浏览器缓存，以减少后续等待，但缓存内容不包含用户照片。

## 本地运行

1. 安装依赖：

   ```bash
   npm install
   ```

2. 创建数据库和表：

   ```bash
   mysql -u root -p < database/schema.sql
   ```

3. 创建环境变量：

   ```bash
   cp .env.example .env.local
   ```

   修改 `.env.local` 中的 MySQL 账号和密码。

4. 启动：

   ```bash
   npm run dev
   ```

5. 打开 `http://localhost:3000`。手机摄像头在非 localhost 环境中需要 HTTPS。

## 使用 Docker Compose 启动

Docker Compose 只启动 `db` 数据库容器。数据库默认绑定到本机
`127.0.0.1:3307`，可通过 `MYSQL_HOST_PORT` 修改。Next.js 页面和
API 不进入 Docker，仍在本机通过 `npm run dev` 启动。

1. 创建 Docker 环境变量：

   ```bash
   cp .env.docker.example .env
   ```

   正式使用前请修改 `.env` 中的两个数据库密码。

2. 启动 MySQL：

   ```bash
   npm run backend:start
   ```

3. 查看服务状态：

   ```bash
   docker compose ps
   docker compose logs -f db
   ```

4. 在另一个终端启动 Next.js：

   ```bash
   npm run dev
   ```

   然后打开 `http://localhost:3000`。

5. 停止服务：

   ```bash
   docker compose down
   ```

MySQL 数据保存在 `mysql_data` 命名卷中，普通的 `docker compose down` 不会删除数据。建表脚本只会在数据库卷第一次初始化时执行。

如果只想进入容器查看数据库：

```bash
docker compose exec db mysql -u kidlearn -p kidlearn
```

健康检查地址为 `GET /api/health`，只有本机 Next.js 和 Docker MySQL
都可用时才返回 `200`。

## 当前功能

- 手机拍照和相册选择
- 免费中文 OCR
- 单字去重与人工勾选
- 汉字拼音自动生成
- MySQL 识字库
- 汉字搜索与语音朗读
- 简单的间隔复习
- 移动端布局、暗色模式、减少动态效果支持

## 生产建议

首次识别时浏览器需要从本站加载 Tesseract Worker、WASM 和精简中文模型，之后会使用浏览器缓存。OCR 仍完全在浏览器本地运行，不会上传用户照片。
