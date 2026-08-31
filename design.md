# Design — 上海交通大学 STEM 学习路径

这是本项目首页与学习路径页共用的设计系统。页面应优先让 9–18 岁学习者感到好奇、清晰和可信，并以官方上海交通大学标识、校园建筑原型和手绘科普插画建立归属感。

## Genre

Playful campus adventure：像一本 1960 年代儿童科普杂志里的校园探险地图，友好但不幼稚；使用有纸张肌理的手绘插画、左侧路线轨道、路标和少量贴纸式提示，不使用玻璃拟态、网格纸背景或报告式排版。

## Macrostructure family

- 首页：Illustrated map cover，第一屏只展示卡通 STEM 地图、居中邀请语和主按钮；四步评估必须位于首屏之后，由按钮平滑带入。
- 学习路径：Map / Diagram，以左侧独立轨道和横向学习工作台表现进程；开篇必须先展示全部节点并支持点击直达。
- 功能浮层：轻量工具面板，仅用于学习同伴等必须保持上下文的交互。

## Theme

- `--color-path-paper`: `oklch(97% 0.008 88)`
- `--color-path-paper-2`: `oklch(94% 0.012 88)`
- `--color-path-ink`: `oklch(19% 0.018 62)`
- `--color-path-ink-2`: `oklch(32% 0.015 62)`
- `--color-path-rule`: `oklch(78% 0.014 84)`
- `--color-path-accent`: `oklch(42% 0.17 35)`
- `--color-path-accent-ink`: `oklch(97% 0.008 88)`
- `--color-path-focus`: `oklch(42% 0.16 250)`

## Typography

- Display：Geist Sans / PingFang SC，700–850，正体；禁止使用宋体式巨型标题。
- Body：Inter / PingFang SC，400–600。
- English eyebrow：Inter，700，少量字距。
- 所有标题保持正体，不使用斜体或渐变文字。

## Spacing

沿用根目录 `tokens.css` 中的 4 点间距标记。主要内容最大宽度 84–92rem；移动端最小内边距 1rem。

## Motion

- 只对进度、聊天流式回复、详情展开和按钮按压提供短动效。
- 不做整页滚动入场动画。
- `prefers-reduced-motion` 下取消位移和连续动画。

## Microinteractions stance

- 所有触控目标至少 44px。
- 键盘焦点使用高对比蓝色轮廓。
- 异步操作保留明确的 loading / error / success 文案。
- 学习同伴流式显示回答，不伪装成人类在线状态。

## CTA voice

- Primary：上海交通大学红色实心按钮，短动词开头。
- Secondary：无填充文字按钮或细线按钮。
- 按钮文字保持单行。

## What pages MUST share

- 官方校徽与“上海交通大学”全称；英文缩写只使用 “SJTU”。
- “饮水思源，爱国荣校”校训表达。
- 上海交通大学红、暖白背景、天空蓝与草地绿辅助色、手绘校园插画与真实校园摄影。
- 统一的按钮、焦点、间距和正文排版。

## What pages MAY differ on

- 首页可以使用不带学校标识的卡通 STEM 探险地图；学习路径页仍可使用校园插画或照片。
- 学习路径页允许固定学习同伴入口；首页不出现工具浮层。

## Collision rules

- 路线、虚线和装饰图形只能位于文字容器之外；禁止穿过标题、正文、按钮和资料包。
- 每个学习节点桌面端目标高度接近一屏；长资料默认折叠，展开后允许自然延长。
- 插画不得承载校徽、校名或校训文字；所有品牌文字与官方校徽必须由网页独立渲染。
