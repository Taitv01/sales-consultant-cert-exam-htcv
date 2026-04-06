/**
 * Exam Generator — Random Question Selection Engine
 * Generates a unique 25-question exam from a 200-question bank
 * structured into 6 sections with fixed quotas.
 */

import questionBank from "@/data/question-bank.json";

export interface ExamQuestion {
  id: number;
  section: string;
  sectionLabel: string;
  question: string;
  options: string[];
  answer: string;
}

interface BankQuestion {
  id: number;
  section: string;
  question: string;
  options: string[];
  answer: string;
}

export interface GeneratedExam {
  questions: ExamQuestion[];
  seed: string;
  generatedAt: number;
}

/** Section configuration */
const SECTION_CONFIG = [
  {
    key: "brand_knowledge",
    label: "Phần 1: Kiến thức Thương hiệu",
    shortLabel: "Thương hiệu",
    count: 5,
  },
  {
    key: "product_knowledge",
    label: "Phần 2: Kiến thức Sản phẩm",
    shortLabel: "Sản phẩm",
    count: 5,
  },
  {
    key: "sales_process_9mots",
    label: "Phần 3: Quy trình Bán hàng 9MOTs",
    shortLabel: "9MOTs",
    count: 8,
  },
  {
    key: "product_technical",
    label: "Phần 4: Kỹ thuật sản phẩm",
    shortLabel: "Kỹ thuật",
    count: 3,
  },
  {
    key: "project_sales",
    label: "Phần 5: Bán hàng Dự án",
    shortLabel: "Dự án",
    count: 2,
  },
  {
    key: "scenario_questions",
    label: "Phần 6: Tình huống giả định",
    shortLabel: "Tình huống",
    count: 2,
  },
] as const;

export const TOTAL_QUESTIONS = 25;
export const EXAM_DURATION_SECONDS = 25 * 60; // 25 minutes
export const PASS_THRESHOLD = 0.8; // 80%
export const PASS_SCORE = Math.ceil(TOTAL_QUESTIONS * PASS_THRESHOLD); // 20

export { SECTION_CONFIG };

/**
 * Seedable pseudorandom number generator (Mulberry32)
 * Ensures same seed produces same exam for reproducibility
 */
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates shuffle with seeded RNG
 */
function shuffleArray<T>(arr: T[], rng: () => number): T[] {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Generate a unique exam seed from candidate phone + timestamp
 */
export function generateExamSeed(phone: string): string {
  const timestamp = Date.now();
  return `${phone}-${timestamp}`;
}

/**
 * Convert string seed to numeric seed for RNG
 */
function seedToNumber(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Generate a random exam with 25 questions from the question bank
 */
export function generateExam(seed: string): GeneratedExam {
  const numericSeed = seedToNumber(seed);
  const rng = mulberry32(numericSeed);

  const bank = questionBank as unknown as Record<string, BankQuestion[]>;
  const selectedQuestions: ExamQuestion[] = [];
  let questionNumber = 1;

  for (const section of SECTION_CONFIG) {
    const pool = bank[section.key] || [];
    if (pool.length === 0) continue;

    // Shuffle and pick required count
    const shuffled = shuffleArray(pool, rng);
    const picked = shuffled.slice(0, section.count);

    // Assign sequential question numbers and section label
    for (const q of picked) {
      selectedQuestions.push({
        ...q,
        id: questionNumber++,
        sectionLabel: section.label,
      });
    }
  }

  return {
    questions: selectedQuestions,
    seed,
    generatedAt: Date.now(),
  };
}

/**
 * Score an exam by comparing answers against the generated exam
 */
export function scoreExam(
  exam: GeneratedExam,
  answers: Record<number, string>
): {
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  details: { questionId: number; correct: boolean; userAnswer: string; correctAnswer: string }[];
} {
  let score = 0;
  const details: { questionId: number; correct: boolean; userAnswer: string; correctAnswer: string }[] = [];

  for (const q of exam.questions) {
    const userAnswer = (answers[q.id] || "").toUpperCase();
    const correct = userAnswer === q.answer;
    if (correct) score++;
    details.push({
      questionId: q.id,
      correct,
      userAnswer,
      correctAnswer: q.answer,
    });
  }

  const percentage = Math.round((score / exam.questions.length) * 100);

  return {
    score,
    total: exam.questions.length,
    percentage,
    passed: score >= PASS_SCORE,
    details,
  };
}
