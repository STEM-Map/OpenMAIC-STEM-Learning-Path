# DeepSeek 官网 API 配置

当前项目已经配置为：

```text
Provider: DeepSeek 官网
Base URL: https://api.deepseek.com/v1
Model: deepseek-v4-flash
Default model: deepseek:deepseek-v4-flash
```

## 只需要填写一个位置

打开项目根目录的 `.env.local`：

```env
DEEPSEEK_API_KEY=
```

把官网申请的 Key 粘贴到等号后面，例如：

```env
DEEPSEEK_API_KEY=你的真实Key
```

不要加引号，不要在等号两边加空格。其余三行不需要修改。

## 让配置生效

保存文件后，必须停止并重新启动开发服务器：

```bash
pnpm dev
```

刷新网页，模型选择器应显示：

```text
DeepSeek / DeepSeek V4 Flash
```

## 安全提醒

- `.env.local` 已被 Git 忽略，不要把 Key 放入 `.env.example`、源码、截图或交接 ZIP。
- 官网赠送余额可能让初期调用看起来免费，但 API 仍按 token 计费；以 DeepSeek 控制台余额和账单为准。
- 如果出现 `401`，检查 Key 是否完整或是否误加引号。
- 如果出现余额不足错误，检查官网账户余额。
- 如果页面仍显示 SJTU，清除该站点旧的浏览器设置或刷新；本项目已加入自动迁移到 DeepSeek V4 Flash 的逻辑。

官方参考：

- https://api-docs.deepseek.com/updates/
- https://api-docs.deepseek.com/api/list-models
- https://api-docs.deepseek.com/quick_start/pricing
