# STEM 学习路径资源目录

`activity-catalog.json` 已同步自：

```text
OpenMAIC_LearningPath_ThreePerson_Handoff/
  inputs/上海交通大学学院活动汇总_按线上线下.docx
```

当前目录包含 43 条活动/资源，保留学院或机构、时间、地点或平台、线上/线下形式、原文链接、来源备注和开放状态字段。

重新导入同格式 Word 文件：

```bash
python scripts/import-sjtu-activity-catalog.py \
  "/path/to/上海交通大学学院活动汇总_按线上线下.docx"
```

注意：

- `source-provided` 表示信息或链接来自原文，不代表今天仍可报名。
- `requires-confirmation` 表示历史活动、待确认信息或当前开放方式不明确。
- 页面不得为原文没有链接的活动虚构网址。
- `activity-catalog.legacy.json` 是合并前的 7 条历史示例，仅供比较，不参与运行。
