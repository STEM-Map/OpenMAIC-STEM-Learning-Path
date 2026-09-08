'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  Beaker,
  Binary,
  BookOpenCheck,
  BrainCircuit,
  Check,
  ChevronLeft,
  Cpu,
  Dna,
  FlaskConical,
  GraduationCap,
  Lightbulb,
  MapPin,
  Palette,
  Rocket,
  Sparkles,
  Target,
  Wrench,
} from 'lucide-react';
import styles from './home.module.css';

type QuestionId = 'age' | 'subject' | 'goal' | 'style';

interface QuestionOption {
  value: string;
  label: string;
  description: string;
  icon: ReactNode;
}

interface Question {
  id: QuestionId;
  eyebrow: string;
  title: string;
  description: string;
  options: QuestionOption[];
}

const questions: Question[] = [
  {
    id: 'age',
    eyebrow: '先从你的学习阶段开始',
    title: '你目前处于哪个年龄阶段？',
    description: '我们会据此调整内容难度、活动节奏和完成标准。',
    options: [
      {
        value: 'primary',
        label: '小学高年级',
        description: '9–12 岁 · 从好奇心和动手体验出发',
        icon: <Sparkles aria-hidden="true" />,
      },
      {
        value: 'middle',
        label: '初中',
        description: '13–15 岁 · 建立概念并完成实践挑战',
        icon: <BookOpenCheck aria-hidden="true" />,
      },
      {
        value: 'high',
        label: '高中',
        description: '16–18 岁 · 深入探究并连接未来方向',
        icon: <GraduationCap aria-hidden="true" />,
      },
    ],
  },
  {
    id: 'subject',
    eyebrow: '选择这次旅程的方向',
    title: '你最想探索哪个学科？',
    description: '选择一个主方向，路径中仍会自然融入跨学科知识。',
    options: [
      {
        value: 'math',
        label: '数学',
        description: '规律、推理与建模',
        icon: <BrainCircuit aria-hidden="true" />,
      },
      {
        value: 'physics',
        label: '物理',
        description: '力、能量与宇宙',
        icon: <Atom aria-hidden="true" />,
      },
      {
        value: 'chemistry',
        label: '化学',
        description: '物质、反应与实验',
        icon: <FlaskConical aria-hidden="true" />,
      },
      {
        value: 'biology',
        label: '生物与生命科学',
        description: '生命、生态与健康',
        icon: <Dna aria-hidden="true" />,
      },
      {
        value: 'computing',
        label: '计算机与人工智能',
        description: '编程、算法与智能系统',
        icon: <Cpu aria-hidden="true" />,
      },
      {
        value: 'engineering',
        label: '工程与机器人',
        description: '设计、制造与自动化',
        icon: <Wrench aria-hidden="true" />,
      },
      {
        value: 'stem',
        label: '综合 STEM',
        description: '跨学科解决真实问题',
        icon: <Rocket aria-hidden="true" />,
      },
    ],
  },
  {
    id: 'goal',
    eyebrow: '告诉我们你想抵达哪里',
    title: '你希望达到什么学习目标？',
    description: '不同目标会形成不同的阶段顺序、任务强度和成果形式。',
    options: [
      {
        value: 'explore',
        label: '兴趣启蒙探索',
        description: '发现学科魅力，建立持续探索的兴趣',
        icon: <Lightbulb aria-hidden="true" />,
      },
      {
        value: 'skills',
        label: '知识技能构建',
        description: '系统学习核心概念，掌握实用技能',
        icon: <Binary aria-hidden="true" />,
      },
      {
        value: 'future',
        label: '衔接未来发展',
        description: '了解专业方向，为下一阶段学习做准备',
        icon: <Target aria-hidden="true" />,
      },
      {
        value: 'competition',
        label: '学科竞赛备战',
        description: '强化问题解决、作品表达和挑战训练',
        icon: <Rocket aria-hidden="true" />,
      },
    ],
  },
  {
    id: 'style',
    eyebrow: '选择最适合你的探索方式',
    title: '你更喜欢怎样学习？',
    description: '我们会优先安排与你偏好匹配的活动和学习资源。',
    options: [
      {
        value: 'hands-on',
        label: '工程驱动与实践探索',
        description: '通过制作、实验和项目来学习',
        icon: <Wrench aria-hidden="true" />,
      },
      {
        value: 'theory',
        label: '理论理解与系统学习',
        description: '通过阅读、推导和结构化知识来学习',
        icon: <Beaker aria-hidden="true" />,
      },
      {
        value: 'creative',
        label: '创造性表达与展示',
        description: '通过创作、讲解和成果展示来学习',
        icon: <Palette aria-hidden="true" />,
      },
    ],
  },
];

const ageMap = {
  primary: { age: 11, weeklyHours: 2 },
  middle: { age: 14, weeklyHours: 3 },
  high: { age: 17, weeklyHours: 4 },
} as const;

const styleMap = {
  'hands-on': ['hands-on', 'project-based', 'offline'],
  theory: ['reading', 'online'],
  creative: ['project-based', 'discussion', 'hands-on'],
} as const;

function optionLabel(questionId: QuestionId, value: string) {
  return questions
    .find((question) => question.id === questionId)
    ?.options.find((option) => option.value === value)?.label;
}

export default function HomePage() {
  const router = useRouter();
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Partial<Record<QuestionId, string>>>({});
  const question = questions[currentQuestion];
  const selectedValue = answers[question.id];
  const isLastQuestion = currentQuestion === questions.length - 1;
  const progress = ((currentQuestion + 1) / questions.length) * 100;

  const answerSummary = useMemo(
    () =>
      questions
        .map((item) => {
          const value = answers[item.id];
          return value ? optionLabel(item.id, value) : null;
        })
        .filter(Boolean),
    [answers],
  );

  const selectOption = (value: string) => {
    setAnswers((current) => ({ ...current, [question.id]: value }));
    if (!isLastQuestion) {
      window.setTimeout(() => setCurrentQuestion((current) => current + 1), 180);
    }
  };

  const generatePath = () => {
    const { age, subject, goal, style } = answers;
    if (!age || !subject || !goal || !style) return;

    const ageProfile = ageMap[age as keyof typeof ageMap];
    const subjectLabel = optionLabel('subject', subject) ?? subject;
    const goalLabel = optionLabel('goal', goal) ?? goal;
    const styleLabel = optionLabel('style', style) ?? style;
    const request = {
      requirement: `${subjectLabel} · ${goalLabel} · ${styleLabel}`,
      selections: {
        age: optionLabel('age', age),
        subject: subjectLabel,
        goal: goalLabel,
        style: styleLabel,
      },
      profile: {
        age: ageProfile.age,
        interests: [subjectLabel],
        currentKnowledge: [],
        goals: [`围绕${subjectLabel}完成“${goalLabel}”学习目标`],
        preferredModes: [...styleMap[style as keyof typeof styleMap]],
        weeklyHours: ageProfile.weeklyHours,
      },
      mode: 'learning-science' as const,
    };

    sessionStorage.setItem('stemLearningPathRequest', JSON.stringify(request));
    sessionStorage.removeItem('stemLearningPathResult');
    router.push('/learning-path');
  };

  return (
    <main className={styles.page}>
      <div className={styles.illustration} aria-hidden="true" />
      <div className={styles.wash} aria-hidden="true" />

      <header className={styles.header}>
        <a href="#assessment" className={styles.brand} aria-label="上海交通大学 STEM 学习路径首页">
          <span className={styles.brandMark}>
            <Image
              src="/learning-path/sjtu-logo-official-red.png"
              alt="上海交通大学"
              width={4283}
              height={1408}
              priority
            />
          </span>
          <span>
            <strong>上海交通大学 STEM 学习路径</strong>
            <small>SJTU LEARNING JOURNEY</small>
          </span>
        </a>
        <span className={styles.headerNote}>为 9–18 岁学习者定制</span>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>
            <MapPin size={16} aria-hidden="true" /> 一张属于你的 STEM 探险地图
          </p>
          <h1>让好奇心带你出发</h1>
          <p>
            回答四道简单问题，我们会根据你的年龄、兴趣和目标，生成一条可以边学边玩的个性化学习路径。
          </p>
          <a href="#assessment" className={styles.startButton}>
            生成我的学习路径 <ArrowRight aria-hidden="true" />
          </a>
          <div className={styles.heroTrail} aria-label="学习路径特色">
            <span>年龄适配</span>
            <ArrowRight aria-hidden="true" />
            <span>学科探索</span>
            <ArrowRight aria-hidden="true" />
            <span>资源匹配</span>
          </div>
        </div>
      </section>

      <section id="assessment" className={styles.assessment} aria-labelledby="question-title">
        <div className={styles.assessmentTop}>
          <div>
            <span className={styles.stepLabel}>
              问题 {currentQuestion + 1} / {questions.length}
            </span>
            <span className={styles.percent}>{Math.round(progress)}%</span>
          </div>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-valuenow={currentQuestion + 1}
            aria-valuemin={1}
            aria-valuemax={questions.length}
            aria-label="评估进度"
          >
            <span style={{ width: `${progress}%` }} />
          </div>
        </div>

        <div className={styles.questionCopy}>
          <p>{question.eyebrow}</p>
          <h2 id="question-title">{question.title}</h2>
          <span>{question.description}</span>
        </div>

        <div className={styles.options} data-count={question.options.length}>
          {question.options.map((option) => {
            const selected = selectedValue === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className={styles.option}
                data-selected={selected}
                aria-pressed={selected}
                onClick={() => selectOption(option.value)}
              >
                <span className={styles.optionIcon}>{option.icon}</span>
                <span className={styles.optionText}>
                  <strong>{option.label}</strong>
                  <small>{option.description}</small>
                </span>
                <span className={styles.optionCheck} aria-hidden="true">
                  {selected ? <Check /> : <ArrowRight />}
                </span>
              </button>
            );
          })}
        </div>

        <footer className={styles.assessmentFooter}>
          <button
            type="button"
            className={styles.backButton}
            disabled={currentQuestion === 0}
            onClick={() => setCurrentQuestion((current) => Math.max(0, current - 1))}
          >
            <ChevronLeft aria-hidden="true" /> 上一题
          </button>

          {isLastQuestion ? (
            <button
              type="button"
              className={styles.generateButton}
              disabled={!selectedValue}
              onClick={generatePath}
            >
              生成我的学习路径 <Rocket aria-hidden="true" />
            </button>
          ) : (
            <span className={styles.autoHint}>点击选项后自动进入下一题</span>
          )}
        </footer>

        {answerSummary.length > 0 && (
          <div className={styles.answerSummary} aria-label="已选择内容">
            {answerSummary.map((answer) => (
              <span key={answer}>{answer}</span>
            ))}
          </div>
        )}
      </section>

      <footer className={styles.footer}>
        <span>上海交通大学教育创新实践</span>
        <span className={styles.footerRoute}>
          <ArrowLeft aria-hidden="true" /> 饮水思源 · 探索未来
        </span>
      </footer>
    </main>
  );
}
