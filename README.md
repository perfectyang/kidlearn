# 字芽

一个移动端优先的小学生识字应用。孩子可以拍摄书本、路牌或包装上的印刷体，在浏览器本地完成 OCR，确认后把单字加入 SQLite 识字库。

## 隐私设计

- OCR 使用 Tesseract.js 在浏览器 Web Worker 中运行。
- 原始图片不会上传到后端，也不会写入 SQLite 或文件系统。
- 页面只使用临时 Blob URL 预览图片，离开识别流程后立即释放。
- 后端只接收用户确认的汉字和最多 500 字的来源文本。
- Tesseract Worker、WASM 和中文模型均由本站同源提供。

## 本地运行

1. 安装依赖：

   ```bash
   npm install
   ```

2. 初始化 SQLite：

   ```bash
   npm run db:init
   ```

3. 如需自定义数据库位置，创建 `.env.local`：

   ```bash
   cp .env.example .env.local
   ```

   默认数据库文件是 `data/kidlearn.sqlite`。

4. 如需重新导入小学 1–6 年级生字：

   ```bash
   npm run db:import-primary
   ```

5. 启动应用：

   ```bash
   npm run dev
   ```

打开 `http://localhost:3000`。手机摄像头在非 localhost 环境中需要 HTTPS。

## 普通话音频

线上朗读使用 `public/pinyin-audio-hq/` 中的静态 MP3，不依赖孩子设备里的
系统语音，也不会把 TTS 模型打进 Vercel 或 EdgeOne 部署包。

- 默认使用 `audio-cmn` 的 Chen Wang 真人普通话音节录音，授权为 CC BY-SA。
- 手动添加词语时，系统会按上下文推荐多音字读音；有歧义的字可以逐个选择。
- 没有声调符号的拼音按轻声处理；原真人库的轻声历史上与对应基础音节共用录音。
- 检查数据库中每个读音是否有对应音频：

  ```bash
  npm run audio:audit
  ```

如需对比 Azure 专业播音音色，在本地环境变量中设置
`AZURE_SPEECH_KEY` 和 `AZURE_SPEECH_REGION`，然后运行：

```bash
npm run audio:sample:azure
```

脚本使用 `zh-CN-YunyangNeural` 的 `narration-professional` 风格和 SAPI
拼音音素，生成 30 个声母、前后鼻音、四声、轻声及多音字代表样本到
`/tmp/kidlearn-azure-speech-samples`。样本仅用于和当前真人库对比，不会直接
覆盖项目音频。旧的本地 CosyVoice 生成命令仍保留为可选实验工具，但不再作为
识字库默认音源。

## SQLite 数据

- 数据库结构定义在 `database/schema.sql`。
- 应用首次启动时也会自动创建缺失的表和索引。
- 数据文件、WAL 文件和共享内存文件位于 `data/`，已从 Git 中忽略。
- 备份时复制 `data/kidlearn.sqlite` 即可；应用运行期间备份时应同时保留同名的 `-wal` 文件，或先停止应用。
- 健康检查地址为 `GET /api/health`，成功时会返回 `engine: "sqlite"`。

## 部署到 Vercel

项目根目录包含 `vercel.json`，Vercel 会使用 `npm ci` 安装依赖并执行
`npm run build`。OCR 模型和笔顺数据接口也配置了长期缓存响应头。

当前生产地址：<https://kidlearn-peach.vercel.app>

Vercel Functions 的本地文件系统不能持久保存 SQLite 写入，因此线上环境使用
Turso Cloud 提供的 Serverless SQLite：

1. 在 Vercel 项目的 **Storage / Marketplace** 中安装 **Turso Cloud**。
2. 创建一个数据库并连接到当前项目。Vercel 会自动注入
   `TURSO_DATABASE_URL` 和 `TURSO_AUTH_TOKEN`。
3. 在项目目录拉取环境变量：

   ```bash
   npx vercel env pull .env.local
   ```

4. 把本地 SQLite 的现有数据首次导入空 Turso 数据库：

   ```bash
   npm run db:seed-turso
   ```

   为保护线上数据，目标数据库非空时脚本会停止，不会覆盖。

5. 重新部署生产环境：

   ```bash
   npx vercel --prod
   ```

本地未配置 Turso 时仍使用 `data/kidlearn.sqlite`，不影响原来的开发方式。

## 当前功能

- 手机拍照和相册选择
- 免费中文 OCR
- 单字去重与人工勾选
- 汉字拼音自动生成
- SQLite 识字库
- 按来源分类展示
- 汉字搜索、语音朗读和笔顺演示
- 书写练习
- 间隔复习
- 移动端布局、暗色模式、减少动态效果支持

## 生产提示

SQLite 适合当前单机或单实例部署。若部署到无持久磁盘或多实例平台，需要为 `SQLITE_PATH` 配置持久化共享存储，或改用支持多实例的数据库服务。
