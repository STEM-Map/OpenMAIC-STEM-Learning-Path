import type { LearningPathNode, LearningPath } from './types';

/**
 * 将 STEM 学习路径中的缺失节点
 * 转换为 OpenMAIC 可理解的课堂生成需求
 *
 * 后续接入 RAG 时：
 * relatedResources 可以传入已有数据库资源
 */
export function buildClassroomRequirementForMissingNode(
  node: LearningPathNode,
  path: LearningPath,
  relatedResources?: string[],
): string {
  const learner = path.learnerProfile;

  return `
# 任务

你需要为 STEM 个性化学习路径生成一个缺失节点补充学习资源。

该资源将用于 STEM 智慧地图，
帮助学习者完成当前学习路径。


# 学习路径信息

学习路径名称：
${path.title}


# 当前需要补充的学习节点

节点名称：
${node.title}


节点描述：
${node.description || '暂无描述'}


所属领域：
${node.subject || 'STEM综合领域'}


学习阶段：
${node.level || learner?.grade || '未指定'}


学习目标：
${node.learningObjective || '帮助学习者理解该知识点的基本概念'}


核心概念：
${node.keyConcepts?.join('、') || node.title}


预计学习时间：
${node.estimatedTime || '5-10分钟'}



# 学习者画像

年龄/阶段：
${learner?.grade || '未知'}


兴趣方向：
${learner?.interest?.join('、') || '未知'}


所在地区：
${learner?.location || '未知'}


学习动机：
${learner?.motivation || '未知'}



# 已有相关资源（RAG检索结果）

${
  relatedResources && relatedResources.length > 0
    ? relatedResources.join('\n')
    : '当前数据库暂无相关资源'
}



# 生成要求


请生成一个适合该学习路径节点的 STEM 微型互动课堂。


要求：

1.
不要生成完整课程，
只补充当前缺失节点。


2.
课堂时长控制在5-10分钟。


3.
课堂内容需要包含：

- 一个核心知识解释
- 一个现实案例
- 一个简单互动问题或小测验


4.
内容难度必须符合学习者画像。


5.
如果该主题适合，
可以加入：

- 图示
- 简单实验
- 模拟探索


6.
避免重复已有资源，
重点补充数据库缺失内容。


7.
课堂定位：

不是传统学校课堂，
而是 STEM 智慧地图中的自主探索学习资源。


8.
语言：
中文。


请输出适合 OpenMAIC 课堂生成系统进一步处理的教学需求。
`.trim();
}
