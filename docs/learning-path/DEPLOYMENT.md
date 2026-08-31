# 交大 STEM 学习路径部署指南

## 前置条件

- Docker Engine 24+
- Docker Compose v2
- 可用的 DeepSeek API Key

## 配置

```bash
cp deploy.env.example .env.local
```

编辑 `.env.local`，将 `DEEPSEEK_API_KEY` 替换为真实 Key。该文件已被 Git 和
Docker 构建上下文忽略，不会进入仓库或镜像。

## 启动

```bash
docker compose up -d --build
docker compose ps
```

默认访问地址为 `http://localhost:3000`。如需更换宿主机端口，修改
`.env.local` 中的 `APP_PORT`。

## 验收

```bash
curl --fail http://127.0.0.1:3000/api/health
docker compose ps
docker compose logs --tail=100 learning-path
```

验收标准：

- 容器状态为 `healthy`。
- `/api/health` 返回 HTTP 200 和 `status: ok`。
- 首页可完成四道选择题。
- 提交后能生成至少两个学习阶段，结果页无浏览器控制台错误。

## 常用命令

```bash
# 查看日志
docker compose logs -f learning-path

# 重启
docker compose restart learning-path

# 更新代码后重建
git pull --ff-only
docker compose up -d --build

# 停止服务
docker compose down
```

## 安全注意

- 不要在工单、截图、日志或 `docker compose config` 输出中公开 API Key。
- 如果 Key 曾出现在终端共享记录中，应在 DeepSeek 控制台立即轮换。
- 对外服务建议放在 HTTPS 反向代理后，并配置请求频率限制。
