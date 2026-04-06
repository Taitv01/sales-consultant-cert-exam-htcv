"use client";

import { useState, useCallback } from "react";
import candidates from "@/data/candidates.json";

interface CandidateInfo {
  name: string;
  phone: string;
  position: string;
  dealer: string;
}

export default function LoginPage() {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const normalizePhone = (p: string): string => {
    let cleaned = p.replace(/[\s\-\.]/g, "").trim();
    if (!cleaned.startsWith("0") && cleaned.length >= 9) {
      cleaned = "0" + cleaned;
    }
    return cleaned;
  };

  const handleLogin = useCallback(() => {
    setError("");
    setIsLoading(true);

    const normalizedInput = normalizePhone(phone);

    if (normalizedInput.length < 10) {
      setError("Vui lòng nhập số điện thoại hợp lệ (10 số)");
      setIsLoading(false);
      return;
    }

    // Find candidate by phone number
    const candidate = (candidates as CandidateInfo[]).find(
      (c) => normalizePhone(c.phone) === normalizedInput
    );

    if (!candidate) {
      setError("Số điện thoại không có trong danh sách thí sinh đăng ký");
      setIsLoading(false);
      return;
    }

    // Store candidate info and redirect to exam
    if (typeof window !== "undefined") {
      localStorage.setItem(
        "exam-candidate",
        JSON.stringify({
          name: candidate.name,
          phone: normalizedInput,
          position: candidate.position,
          dealer: candidate.dealer,
        })
      );
      window.location.href = "/exam";
    }
  }, [phone]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleLogin();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh p-6 relative z-10">
      {/* Logo / Title */}
      <div className="glass-card p-8 max-w-sm w-full space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-white">
            Chứng Chỉ Tư Vấn Bán Hàng
          </h1>
          <p className="text-sm text-slate-400">
            Hyundai Thương Mại — Bài thi năng lực 2026
          </p>
        </div>

        {/* Divider */}
        <div className="h-px bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />

        {/* Login Form */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2">
              Số điện thoại đăng ký
            </label>
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setError("");
              }}
              onKeyDown={handleKeyDown}
              placeholder="Nhập số điện thoại..."
              className="w-full px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all text-base"
              id="phone-input"
              autoFocus
              autoComplete="tel"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
              <svg className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          <button
            onClick={handleLogin}
            disabled={isLoading || !phone.trim()}
            className="submit-btn w-full py-3.5 text-base"
            id="login-btn"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="spinner w-4 h-4 border-2 border-white/30 border-t-white rounded-full" />
                Đang xác thực...
              </span>
            ) : (
              "🚀 Vào phòng thi"
            )}
          </button>
        </div>

        {/* Info */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Thời gian: 25 phút | 25 câu trắc nghiệm</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Đăng nhập bằng SĐT đã đăng ký với đại lý</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <p className="text-xs text-slate-600 mt-6">
        © 2026 Hyundai Thương Mại Việt Nam
      </p>
    </div>
  );
}
