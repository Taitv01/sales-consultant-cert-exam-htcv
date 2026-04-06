"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  generateExam,
  generateExamSeed,
  EXAM_DURATION_SECONDS,
  TOTAL_QUESTIONS,
  PASS_SCORE,
  SECTION_CONFIG,
  type GeneratedExam,
  type ExamQuestion,
} from "@/lib/examGenerator";
import {
  submitWithJitter,
  copyExamDataToClipboard,
  type SubmitStatus,
  type ExamSubmission,
} from "@/lib/submitEngine";

const STORAGE_KEY = "war-room-exam-state-v2";

interface CandidateInfo {
  name: string;
  phone: string;
  position: string;
  dealer: string;
}

interface ExamState {
  answers: Record<number, string>;
  remainingTime: number;
  userId: string;
  startedAt: number;
  submitted: boolean;
  candidate: CandidateInfo;
  examSeed: string;
}

function generateUserId(): string {
  return `USER-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .substring(2, 6)
    .toUpperCase()}`;
}

function loadState(): ExamState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw) as ExamState;
    const elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
    const remaining = EXAM_DURATION_SECONDS - elapsed;
    if (remaining <= 0 || state.submitted) return state;
    return { ...state, remainingTime: remaining };
  } catch {
    return null;
  }
}

function saveState(state: ExamState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function clearState(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

function loadCandidate(): CandidateInfo | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("exam-candidate");
    if (!raw) return null;
    return JSON.parse(raw) as CandidateInfo;
  } catch {
    return null;
  }
}

export default function ExamPage() {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [remainingTime, setRemainingTime] = useState(EXAM_DURATION_SECONDS);
  const [userId, setUserId] = useState("");
  const [startedAt, setStartedAt] = useState(0);
  const [candidate, setCandidate] = useState<CandidateInfo | null>(null);
  const [exam, setExam] = useState<GeneratedExam | null>(null);
  const [examSeed, setExamSeed] = useState("");
  const [submitStatus, setSubmitStatus] = useState<SubmitStatus>("idle");
  const [submitDetail, setSubmitDetail] = useState("");
  const [submissionId, setSubmissionId] = useState("");
  const [score, setScore] = useState<number | null>(null);
  const [percentage, setPercentage] = useState<number | null>(null);
  const [passed, setPassed] = useState<boolean | null>(null);
  const [showNav, setShowNav] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const isSubmittingRef = useRef(false);

  // Initialize
  useEffect(() => {
    const cand = loadCandidate();
    if (!cand) {
      window.location.href = "/";
      return;
    }
    setCandidate(cand);

    const savedRaw = loadState();
    // Only use saved state if it belongs to the EXACT same candidate
    const saved = savedRaw && savedRaw.candidate?.phone === cand.phone ? savedRaw : null;
    
    if (saved && !saved.submitted && saved.examSeed) {
      // Resume existing exam
      setAnswers(saved.answers);
      setRemainingTime(saved.remainingTime);
      setUserId(saved.userId);
      setStartedAt(saved.startedAt);
      setExamSeed(saved.examSeed);
      const generatedExam = generateExam(saved.examSeed);
      setExam(generatedExam);
    } else if (saved && saved.submitted) {
      setSubmitStatus("success");
      setUserId(saved.userId);
      setAnswers(saved.answers);
      setExamSeed(saved.examSeed);
      if (saved.examSeed) {
        const generatedExam = generateExam(saved.examSeed);
        setExam(generatedExam);
      }
    } else {
      // New exam
      const newUserId = generateUserId();
      const now = Date.now();
      const seed = generateExamSeed(cand.phone);
      const generatedExam = generateExam(seed);

      setUserId(newUserId);
      setStartedAt(now);
      setExamSeed(seed);
      setExam(generatedExam);

      saveState({
        answers: {},
        remainingTime: EXAM_DURATION_SECONDS,
        userId: newUserId,
        startedAt: now,
        submitted: false,
        candidate: cand,
        examSeed: seed,
      });
    }
    setIsInitialized(true);
  }, []);

  // Countdown
  useEffect(() => {
    if (!isInitialized || submitStatus !== "idle") return;
    const interval = setInterval(() => {
      setRemainingTime((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized, submitStatus]);

  // Persist
  useEffect(() => {
    if (!isInitialized || !userId || !candidate) return;
    saveState({
      answers,
      remainingTime,
      userId,
      startedAt,
      submitted: submitStatus === "success",
      candidate,
      examSeed,
    });
  }, [answers, remainingTime, userId, startedAt, submitStatus, isInitialized, candidate, examSeed]);

  const handleAnswer = useCallback(
    (questionId: number, option: string) => {
      if (submitStatus !== "idle") return;
      setAnswers((prev) => ({ ...prev, [questionId]: option }));
    },
    [submitStatus]
  );

  const handleSubmit = useCallback(async () => {
    if (isSubmittingRef.current || !exam) return;
    isSubmittingRef.current = true;

    const cand = loadCandidate();
    const submission: ExamSubmission = {
      userId,
      answers,
      timestamp: Date.now(),
      examDuration: EXAM_DURATION_SECONDS - remainingTime,
      candidateName: cand?.name || "",
      candidatePhone: cand?.phone || "",
      candidateDealer: cand?.dealer || "",
      candidatePosition: cand?.position || "",
      examSeed,
    };

    const result = await submitWithJitter(submission, (status, detail) => {
      setSubmitStatus(status);
      setSubmitDetail(detail || "");
    });

    if (result.status === "success") {
      setSubmissionId(result.submissionId || "");
      setScore(result.score ?? null);
      setPercentage(result.percentage ?? null);
      setPassed(result.passed ?? null);
      saveState({
        answers,
        remainingTime,
        userId,
        startedAt,
        submitted: true,
        candidate: cand || { name: "", phone: "", position: "", dealer: "" },
        examSeed,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, answers, remainingTime, startedAt, exam, examSeed]);

  const handlePlanZ = useCallback(async () => {
    const cand = loadCandidate();
    const submission: ExamSubmission = {
      userId,
      answers,
      timestamp: Date.now(),
      examDuration: EXAM_DURATION_SECONDS - remainingTime,
      candidateName: cand?.name || "",
      candidatePhone: cand?.phone || "",
      candidateDealer: cand?.dealer || "",
      candidatePosition: cand?.position || "",
      examSeed,
    };
    const success = await copyExamDataToClipboard(submission);
    setCopied(success);
    if (success) setTimeout(() => setCopied(false), 3000);
  }, [userId, answers, remainingTime, examSeed]);

  const handleResetExam = useCallback(() => {
    clearState();
    localStorage.removeItem("exam-candidate");
    window.location.href = "/";
  }, []);

  const formatTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  if (!isInitialized || !exam) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="spinner w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const questions = exam.questions;
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(answers).length;
  const currentQ = questions[currentQuestion];
  const isUrgent = remainingTime <= 5 * 60;
  const progress = (answeredCount / totalQuestions) * 100;

  // Get current section info  
  const currentSectionLabel = currentQ?.sectionLabel || "";
  
  // Group questions by section for nav
  const sectionGroups = SECTION_CONFIG.map((sec) => ({
    ...sec,
    questions: questions.filter((q) => q.section === sec.key),
  }));

  // Submit overlay
  if (submitStatus !== "idle") {
    return (
      <div className="status-overlay flex flex-col items-center justify-center min-h-dvh p-6 relative z-10">
        {(submitStatus === "jitter-waiting" || submitStatus === "submitting" || submitStatus === "retrying") && (
          <div className="glass-card p-8 max-w-sm w-full text-center space-y-6">
            <div className="spinner w-12 h-12 border-3 border-indigo-500 border-t-transparent rounded-full mx-auto" />
            <div>
              <h2 className="text-xl font-bold text-white mb-2">
                {submitStatus === "jitter-waiting" ? "🔐 Mã hóa dữ liệu" : submitStatus === "submitting" ? "📡 Đang gửi bài" : "🔄 Đang thử lại"}
              </h2>
              <p className="text-slate-400 text-sm">{submitDetail}</p>
            </div>
            <p className="text-xs text-slate-500">Vui lòng không đóng trình duyệt</p>
          </div>
        )}

        {submitStatus === "success" && (
          <div className="glass-card p-8 max-w-sm w-full text-center space-y-6">
            <div className="success-check w-20 h-20 rounded-full bg-green-500/20 border-2 border-green-500 flex items-center justify-center mx-auto">
              <svg className="w-10 h-10 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white mb-2">
                🎉 Nộp bài thành công!
              </h2>
              <p className="text-slate-400 text-sm">
                Bài thi của bạn đã được ghi nhận
              </p>
            </div>

            <div className="bg-slate-800/50 rounded-lg p-4 space-y-2 text-left">
              {candidate && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Thí sinh:</span>
                  <span className="text-white font-semibold text-right max-w-[180px] truncate">{candidate.name}</span>
                </div>
              )}
              {candidate?.dealer && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Đại lý:</span>
                  <span className="text-indigo-400 font-medium">{candidate.dealer}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Đã trả lời:</span>
                <span className="text-white font-semibold">{answeredCount}/{totalQuestions} câu</span>
              </div>
              {submissionId && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Mã nộp bài:</span>
                  <span className="text-green-400 font-mono text-xs">{submissionId.substring(0, 8)}...</span>
                </div>
              )}
            </div>

            {/* HTCV notification */}
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <svg className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-sm text-indigo-300 leading-relaxed text-left">
                  <strong>Bộ phận Phát triển Đại lý – HTCV</strong> sẽ thông báo kết quả chính thức đến Đại lý Hyundai của bạn.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Cảm ơn bạn đã tham gia bài thi chứng chỉ TVBH Hyundai Thương Mại 2026
            </p>
          </div>
        )}

        {submitStatus === "plan-z" && (
          <div className="glass-card p-8 max-w-sm w-full text-center space-y-6 border-red-500/30">
            <div className="w-16 h-16 rounded-full bg-red-500/20 border-2 border-red-500 flex items-center justify-center mx-auto">
              <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-red-400 mb-2">⚠️ LỖI MẠNG</h2>
              <p className="text-slate-400 text-sm">Không thể gửi bài thi. Vui lòng sao chép dữ liệu và gửi cho giám thị.</p>
            </div>
            <button onClick={handlePlanZ} className="plan-z-btn w-full py-4 px-6 text-base" id="plan-z-copy-btn">
              {copied ? "✅ ĐÃ SAO CHÉP" : "📋 COPY DỮ LIỆU BÀI THI"}
            </button>
            <button onClick={() => { isSubmittingRef.current = false; setSubmitStatus("idle"); }} className="w-full py-2 rounded-lg bg-slate-700/50 hover:bg-slate-600/50 text-slate-300 text-sm transition-colors">
              ← Quay lại bài thi
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-dvh relative z-10">
      {/* Header */}
      <header className="sticky top-0 z-50 glass-card rounded-none border-x-0 border-t-0 px-4 py-3 safe-area-top">
        {candidate && (
          <div className="flex items-center justify-between max-w-2xl mx-auto mb-1.5 text-xs">
            <span className="text-indigo-400 font-medium truncate max-w-[200px]">👤 {candidate.name}</span>
            <span className="text-slate-500 truncate max-w-[120px]">{candidate.dealer}</span>
          </div>
        )}
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <div className={`timer-text text-2xl font-bold tracking-wider ${isUrgent ? "text-red-400 timer-urgent" : "text-white"}`}>
              {formatTime(remainingTime)}
            </div>
            {isUrgent && (
              <span className="text-[10px] font-medium text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full">SẮP HẾT GIỜ</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs text-slate-400">Đã trả lời</div>
              <div className="text-sm font-bold text-white">{answeredCount}/{totalQuestions}</div>
            </div>
            <button onClick={() => setShowNav(!showNav)} className="w-9 h-9 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 hover:bg-indigo-500/30 transition-colors" id="toggle-nav-btn" aria-label="Bảng câu hỏi">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
          </div>
        </div>
        <div className="max-w-2xl mx-auto mt-2">
          <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${progress}%`, background: "var(--accent-gradient)" }} />
          </div>
        </div>
      </header>

      {/* Question Nav — grouped by section */}
      {showNav && (
        <div className="fixed inset-0 z-40 bg-black/60" onClick={() => setShowNav(false)}>
          <div className="glass-card absolute top-0 left-0 right-0 mt-[100px] mx-4 p-4 max-w-2xl lg:mx-auto border-t-0 rounded-t-none max-h-[70vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-sm font-semibold text-slate-300">Bảng câu hỏi</h3>
              <div className="flex gap-3 text-[10px] text-slate-500">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-indigo-500 inline-block" /> Đã trả lời</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-700 border border-slate-600 inline-block" /> Chưa</span>
              </div>
            </div>
            {sectionGroups.map((sg) => (
              sg.questions.length > 0 && (
                <div key={sg.key} className="mb-3">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    {sg.shortLabel} ({sg.questions.filter(q => answers[q.id]).length}/{sg.questions.length})
                  </div>
                  <div className="grid grid-cols-10 gap-1.5">
                    {sg.questions.map((q) => {
                      const idx = questions.findIndex(qq => qq.id === q.id);
                      return (
                        <button
                          key={q.id}
                          onClick={() => { setCurrentQuestion(idx); setShowNav(false); }}
                          className={`q-dot w-full aspect-square flex items-center justify-center text-xs font-medium ${
                            answers[q.id] ? "answered" : currentQuestion === idx ? "current bg-slate-800" : "unanswered"
                          }`}
                        >
                          {q.id}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            ))}
          </div>
        </div>
      )}

      {/* Main */}
      <main className="flex-1 px-4 py-6 max-w-2xl mx-auto w-full">
        {/* Section badge */}
        <div className="mb-3">
          <span className="text-[10px] font-semibold text-indigo-400/70 uppercase tracking-wider">
            {currentSectionLabel}
          </span>
        </div>

        <div className="glass-card p-5 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xs font-semibold text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-full">
              Câu {currentQ.id}/{totalQuestions}
            </span>
            {answers[currentQ.id] && (
              <span className="text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded-full">✓ Đã chọn</span>
            )}
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-white leading-relaxed">
            {currentQ.question}
          </h2>
        </div>

        <div className="space-y-3 mb-6">
          {currentQ.options.map((option) => {
            const optionLetter = option.charAt(0);
            const isSelected = answers[currentQ.id] === optionLetter;
            return (
              <button
                key={option}
                onClick={() => handleAnswer(currentQ.id, optionLetter)}
                className={`option-btn w-full text-left p-4 flex items-start gap-3 ${isSelected ? "selected" : ""}`}
                id={`option-${currentQ.id}-${optionLetter}`}
              >
                <span className={`flex-shrink-0 w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-colors ${isSelected ? "bg-indigo-500 border-indigo-500 text-white" : "border-slate-600 text-slate-400"}`}>
                  {optionLetter}
                </span>
                <span className={`text-sm leading-relaxed pt-0.5 ${isSelected ? "text-white" : "text-slate-300"}`}>
                  {option.substring(3)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => setCurrentQuestion((p) => Math.max(0, p - 1))}
            disabled={currentQuestion === 0}
            className="flex-1 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 font-medium text-sm hover:bg-slate-700 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            id="prev-btn"
          >
            ← Trước
          </button>
          {currentQuestion < totalQuestions - 1 ? (
            <button
              onClick={() => setCurrentQuestion((p) => Math.min(totalQuestions - 1, p + 1))}
              className="flex-1 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 font-medium text-sm hover:bg-slate-700 transition-colors"
              id="next-btn"
            >
              {answers[currentQ.id] ? "Tiếp →" : "Bỏ qua →"}
            </button>
          ) : (
            <button onClick={handleSubmit} className="submit-btn flex-1 py-3 text-sm" id="submit-btn">
              📤 Nộp bài ({answeredCount}/{totalQuestions})
            </button>
          )}
        </div>
      </main>

      {answeredCount === totalQuestions && currentQuestion < totalQuestions - 1 && (
        <div className="sticky bottom-0 z-30 p-4 safe-area-bottom">
          <div className="max-w-2xl mx-auto">
            <button onClick={handleSubmit} className="submit-btn w-full py-4 text-base" id="quick-submit-btn">
              ✅ Đã hoàn thành — Nộp bài ngay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
