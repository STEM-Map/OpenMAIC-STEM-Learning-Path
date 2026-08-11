/**
 * STEM 个性化学习路径相关类型定义
 *
 * 用于连接：
 * 1. 学习路径生成
 * 2. RAG资源检索
 * 3. OpenMAIC缺失节点课堂生成
 */

// =============================
// 单个学习节点
// =============================

export interface LearningPathNode {
  /**
   * 节点唯一ID
   */
  id: string;

  /**
   * 学习节点标题
   */
  title: string;

  /**
   * 节点简介
   */
  description?: string;

  /**
   * STEM学科方向
   * 例如：
   * AI
   * 生物
   * 机器人
   */
  subject?: string;

  /**
   * 学习阶段
   * 例如：
   * 初中
   * 高中
   * 大学基础
   */
  level?: string;

  /**
   * 预计学习时间
   */
  estimatedTime?: string;

  /**
   * 学习目标
   */
  learningObjective?: string;

  /**
   * 核心知识点
   *
   * 用于：
   * - RAG检索
   * - OpenMAIC课堂生成
   */
  keyConcepts?: string[];

  /**
   * 当前资源状态
   *
   * available:
   * 数据库已有资源
   *
   * missing:
   * 数据库没有，需要生成
   *
   * generating:
   * OpenMAIC正在生成
   *
   * generated:
   * OpenMAIC生成完成
   *
   * failed:
   * 生成失败
   */
  resourceStatus: 'available' | 'missing' | 'generating' | 'generated' | 'failed';

  /**
   * 已有资源ID
   *
   * 来自STEM资源数据库/RAG
   */
  existingResourceIds?: string[];

  /**
   * OpenMAIC生成课堂ID
   */
  generatedClassroomId?: string;

  /**
   * OpenMAIC生成课堂访问地址
   */
  generatedClassroomUrl?: string;

  /**
   * 资源类型
   *
   * existing:
   * 数据库已有资源
   *
   * openmaic_classroom:
   * AI生成课堂
   */
  generatedResourceType?: 'openmaic_classroom';

  /**
   * 生成失败原因
   */
  generationError?: string;

  /**
   * 生成完成时间
   */
  generatedAt?: number;
}

// =============================
// 完整学习路径
// =============================

export interface LearningPath {
  /**
   * 学习路径ID
   */
  id: string;

  /**
   * 学习路径标题
   *
   * 例如：
   * "面向高中生的人工智能探索路径"
   */
  title: string;

  /**
   * 学习者画像
   *
   * 用于个性化生成
   */
  learnerProfile?: {
    /**
     * 年级/阶段
     */
    grade?: string;

    /**
     * 兴趣方向
     */
    interest?: string[];

    /**
     * 地区
     *
     * 后续可以关联线下资源
     */
    location?: string;

    /**
     * 学习动机
     */
    motivation?: string;
  };

  /**
   * 学习路径中的所有节点
   */
  nodes: LearningPathNode[];
}
