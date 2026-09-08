export const SKILL_GOALS = [
  'Vibe Coding',
  '计算思维—问题分解',
  '计算思维—抽象与建模',
  '计算思维—测试与调试',
  '工程设计',
  '科学探究',
  '数据分析',
  '跨学科连接',
  '前沿视野',
] as const;

export type SkillGoalValue = (typeof SKILL_GOALS)[number];

type SkillProfile = {
  interests: string[];
  currentKnowledge: string[];
  learningGoals: string[];
};

const GENERAL_SEQUENCE: SkillGoalValue[] = [
  '前沿视野',
  '计算思维—问题分解',
  '科学探究',
  '跨学科连接',
];

export function inferSkillGoalSequence(profile: SkillProfile): SkillGoalValue[] {
  const text = [...profile.interests, ...profile.currentKnowledge, ...profile.learningGoals].join(
    ' ',
  );

  if (/机器人|机械|传感器|控制|搭建/.test(text)) {
    return ['计算思维—问题分解', '计算思维—抽象与建模', '工程设计', '计算思维—测试与调试'];
  }
  if (/人工智能|AI|数据科学|Python|机器学习|编程|代码/.test(text)) {
    return ['计算思维—问题分解', 'Vibe Coding', '数据分析', '计算思维—测试与调试'];
  }
  if (/环境|生态|水质|生命|化学|物理|天文|实验|观察/.test(text)) {
    return ['前沿视野', '科学探究', '数据分析', '跨学科连接'];
  }
  return GENERAL_SEQUENCE;
}

export function skillProgressionRank(goal: SkillGoalValue): number {
  const ranks: Record<SkillGoalValue, number> = {
    前沿视野: 1,
    科学探究: 1,
    '计算思维—问题分解': 1,
    '计算思维—抽象与建模': 2,
    'Vibe Coding': 2,
    数据分析: 2,
    跨学科连接: 3,
    工程设计: 3,
    '计算思维—测试与调试': 4,
  };
  return ranks[goal];
}
