"use client";

import { useState, useEffect, useCallback } from "react";
import { generateExam } from "@/lib/examGenerator";

interface Submission {
  id: string;
  user_id: string;
  candidate_name: string;
  candidate_phone: string;
  candidate_dealer: string;
  candidate_position: string;
  score: number;
  total_questions: number;
  exam_duration: number;
  submitted_at: string;
  answers?: any;
}

interface Stats {
  totalSubmissions: number;
  avgScore: number;
  maxScore: number;
  minScore: number;
  passCount: number;
  passRate: number;
}

interface LoadTestResult {
  id: string;
  test_name: string;
  tested_at: string;
  target_url: string;
  target_vus: number;
  test_duration: string;
  passed: boolean;
  metrics: {
    totalRequests: number;
    totalSubmissions: number;
    successRate: number;
    httpFailureRate: number;
    checksPassRate: number;
    responseTime: {
      min: number;
      avg: number;
      p50: number;
      p95: number;
      p99: number;
      max: number;
    };
    httpReqDuration?: {
      avg: number;
      p95: number;
    };
  };
  thresholds: Record<string, string>;
}

type TabType = "submissions" | "loadtests";

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [dealers, setDealers] = useState<string[]>([]);
  const [selectedDealer, setSelectedDealer] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>("submissions");
  const [loadTests, setLoadTests] = useState<LoadTestResult[]>([]);
  const [selectedLoadTest, setSelectedLoadTest] = useState<LoadTestResult | null>(null);
  const [loadTestsLoading, setLoadTestsLoading] = useState(false);

  const fetchResults = useCallback(
    async (pwd?: string) => {
      const authPass = pwd || password;
      if (!authPass) return;

      try {
        setIsLoading(true);
        const params = new URLSearchParams({ password: authPass });
        if (selectedDealer) params.set("dealer", selectedDealer);

        const res = await fetch(`/api/admin/results?${params}`);
        const data = await res.json();

        if (!data.success) {
          setError(data.error || "Lỗi không xác định");
          if (data.error === "Unauthorized") {
            setIsAuthenticated(false);
          }
          return;
        }

        setIsAuthenticated(true);
        setSubmissions(data.submissions);
        setStats(data.stats);
        setDealers(data.dealers);
        setError("");
      } catch {
        setError("Không thể kết nối server");
      } finally {
        setIsLoading(false);
      }
    },
    [password, selectedDealer]
  );

  const fetchLoadTests = useCallback(
    async (pwd?: string) => {
      const authPass = pwd || password;
      if (!authPass) return;

      try {
        setLoadTestsLoading(true);
        const res = await fetch(`/api/admin/load-test?password=${encodeURIComponent(authPass)}`);
        const data = await res.json();

        if (data.success) {
          setLoadTests(data.results || []);
        }
      } catch {
        // silently fail
      } finally {
        setLoadTestsLoading(false);
      }
    },
    [password]
  );

  // Auto-refresh every 10 seconds
  useEffect(() => {
    if (!isAuthenticated || !autoRefresh) return;
    const interval = setInterval(() => {
      fetchResults();
      if (activeTab === "loadtests") fetchLoadTests();
    }, 10000);
    return () => clearInterval(interval);
  }, [isAuthenticated, autoRefresh, fetchResults, fetchLoadTests, activeTab]);

  // Refetch when dealer filter changes
  useEffect(() => {
    if (isAuthenticated) fetchResults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDealer]);

  // Fetch load tests when tab changes
  useEffect(() => {
    if (isAuthenticated && activeTab === "loadtests") {
      fetchLoadTests();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, isAuthenticated]);

  const handleLogin = () => {
    if (!password.trim()) return;
    fetchResults(password);
    fetchLoadTests(password);
  };

  const formatDuration = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}p${s.toString().padStart(2, "0")}s`;
  };

  const formatTime = (iso: string): string => {
    const d = new Date(iso);
    return d.toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const formatFullTime = (iso: string): string => {
    const d = new Date(iso);
    return d.toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const getScoreColor = (score: number): string => {
    if (score >= 40) return "text-green-400";
    if (score >= 25) return "text-yellow-400";
    return "text-red-400";
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`⚠️ CẢNH BÁO: Rất nguy hiểm!\n\nBạn có chắc chắn muốn xóa bài thi của thí sinh [${name}] không?\nHành động này sẽ XÓA VĨNH VIỄN bài nộp khỏi hệ thống.`)) return;
    
    try {
      setIsLoading(true);
      const res = await fetch(`/api/admin/results?id=${id}&password=${password}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        fetchResults();
      } else {
        alert(data.error || "Lỗi xóa bài thi");
      }
    } catch {
      alert("Lỗi kết nối");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteLoadTest = async (id: string) => {
    if (!confirm(`⚠️ Bạn có chắc chắn muốn xóa kết quả load test này không?`)) return;

    try {
      const res = await fetch(`/api/admin/load-test?id=${id}&password=${password}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        fetchLoadTests();
        if (selectedLoadTest?.id === id) setSelectedLoadTest(null);
      } else {
        alert(data.error || "Lỗi xóa kết quả test");
      }
    } catch {
      alert("Lỗi kết nối");
    }
  };

  const exportCSV = () => {
    const headers = ["STT", "Họ tên", "SĐT", "Đại lý", "Chức danh", "Điểm", "Tổng câu", "Thời gian làm", "Thời gian nộp"];
    const rows = submissions.map((s, i) => [
      i + 1,
      s.candidate_name,
      s.candidate_phone,
      s.candidate_dealer,
      s.candidate_position,
      s.score,
      s.total_questions,
      formatDuration(s.exam_duration),
      new Date(s.submitted_at).toLocaleString("vi-VN"),
    ]);

    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ket-qua-thi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Login screen
  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh p-6 relative z-10">
        <div className="glass-card p-8 max-w-sm w-full space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center mx-auto mb-3">
              <svg className="w-7 h-7 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold text-white">Admin Dashboard</h1>
            <p className="text-sm text-slate-400">Quản lý kết quả bài thi</p>
          </div>

          <div className="space-y-3">
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              placeholder="Nhập mật khẩu admin..."
              className="w-full px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-700 text-white placeholder-slate-500 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none transition-all"
              id="admin-password"
              autoFocus
            />
            {error && (
              <p className="text-sm text-red-400 text-center">{error}</p>
            )}
            <button
              onClick={handleLogin}
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
              id="admin-login-btn"
            >
              {isLoading ? "Đang xác thực..." : "Đăng nhập"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard
  return (
    <div className="min-h-dvh relative z-10">
      {/* Header */}
      <header className="sticky top-0 z-50 glass-card rounded-none border-x-0 border-t-0 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-white">📊 Admin Dashboard</h1>
            <p className="text-xs text-slate-400">
              Hyundai TVBH Certification 2026
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                autoRefresh
                  ? "border-green-500/30 text-green-400 bg-green-500/10"
                  : "border-slate-600 text-slate-400 bg-slate-800/50"
              }`}
            >
              {autoRefresh ? "🔄 Auto-refresh ON" : "⏸ Auto-refresh OFF"}
            </button>
            {activeTab === "submissions" && (
              <button
                onClick={exportCSV}
                className="text-xs px-3 py-1.5 rounded-lg border border-indigo-500/30 text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 transition-colors"
              >
                📥 Export CSV
              </button>
            )}
            <button
              onClick={() => {
                fetchResults();
                fetchLoadTests();
              }}
              disabled={isLoading}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-600 text-slate-300 bg-slate-800/50 hover:bg-slate-700/50 transition-colors"
            >
              {isLoading ? "..." : "🔃 Refresh"}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Tab Navigation */}
        <div className="flex gap-2 border-b border-slate-700/50 pb-0">
          <button
            onClick={() => setActiveTab("submissions")}
            className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition-all ${
              activeTab === "submissions"
                ? "bg-slate-800/80 text-white border border-slate-700/50 border-b-transparent -mb-px"
                : "text-slate-400 hover:text-slate-300"
            }`}
          >
            📝 Kết quả thi ({stats?.totalSubmissions || 0})
          </button>
          <button
            onClick={() => setActiveTab("loadtests")}
            className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition-all ${
              activeTab === "loadtests"
                ? "bg-slate-800/80 text-white border border-slate-700/50 border-b-transparent -mb-px"
                : "text-slate-400 hover:text-slate-300"
            }`}
          >
            🚀 Load Test ({loadTests.length})
          </button>
        </div>

        {/* Submissions Tab */}
        {activeTab === "submissions" && (
          <>
            {/* Stats Cards */}
            {stats && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <StatCard label="Tổng bài nộp" value={stats.totalSubmissions} color="text-white" />
                <StatCard label="Điểm TB" value={stats.avgScore} color="text-indigo-400" />
                <StatCard label="Điểm cao nhất" value={stats.maxScore} color="text-green-400" />
                <StatCard label="Điểm thấp nhất" value={stats.minScore} color="text-red-400" />
                <StatCard label="Đạt (≥25)" value={stats.passCount} color="text-emerald-400" />
                <StatCard label="Tỷ lệ đạt" value={`${stats.passRate}%`} color="text-amber-400" />
              </div>
            )}

            {/* Dealer filter */}
            {dealers.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setSelectedDealer("")}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                    !selectedDealer
                      ? "border-indigo-500 text-indigo-400 bg-indigo-500/15"
                      : "border-slate-700 text-slate-400 bg-slate-800/50 hover:border-slate-600"
                  }`}
                >
                  Tất cả
                </button>
                {dealers.sort().map((d) => (
                  <button
                    key={d}
                    onClick={() => setSelectedDealer(d)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                      selectedDealer === d
                        ? "border-indigo-500 text-indigo-400 bg-indigo-500/15"
                        : "border-slate-700 text-slate-400 bg-slate-800/50 hover:border-slate-600"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}

            {/* Results Table */}
            <div className="glass-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700/50">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400">#</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400">Họ tên</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 hidden sm:table-cell">SĐT</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400">Đại lý</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-slate-400">Điểm</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-slate-400 hidden sm:table-cell">Thời gian</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-slate-400 hidden lg:table-cell">Nộp lúc</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-slate-400">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-12 text-slate-500">
                          {isLoading ? "Đang tải..." : "Chưa có bài thi nào được nộp"}
                        </td>
                      </tr>
                    ) : (
                      submissions.map((s, i) => (
                        <tr
                          key={s.id}
                          className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="px-4 py-3 text-slate-500 text-xs">{i + 1}</td>
                          <td className="px-4 py-3">
                            <div className="text-white font-medium">{s.candidate_name || "—"}</div>
                            <div className="text-xs text-slate-500 sm:hidden">{s.candidate_phone}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-400 font-mono text-xs hidden sm:table-cell">{s.candidate_phone}</td>
                          <td className="px-4 py-3">
                            <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                              {s.candidate_dealer || "—"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`font-bold text-base ${getScoreColor(s.score)}`}>
                              {s.score}
                            </span>
                            <span className="text-slate-500 text-xs">/{s.total_questions}</span>
                          </td>
                          <td className="px-4 py-3 text-center text-slate-400 text-xs hidden sm:table-cell">
                            {formatDuration(s.exam_duration)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-500 text-xs hidden lg:table-cell">
                            {formatTime(s.submitted_at)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => setSelectedSubmission(s)}
                                className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 transition-colors"
                                title="Xem chi tiết"
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDelete(s.id, s.candidate_name)}
                                className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                                title="Xóa bài thi"
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Load Tests Tab */}
        {activeTab === "loadtests" && (
          <div className="space-y-6">
            {loadTestsLoading ? (
              <div className="text-center py-12 text-slate-400">Đang tải kết quả load test...</div>
            ) : loadTests.length === 0 ? (
              <div className="glass-card p-12 text-center space-y-4">
                <div className="text-5xl">🚀</div>
                <h3 className="text-lg font-bold text-white">Chưa có kết quả load test</h3>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Chạy K6 load test từ terminal rồi upload kết quả:
                </p>
                <div className="bg-slate-900/80 rounded-xl p-4 text-left text-sm font-mono text-slate-300 max-w-lg mx-auto space-y-1">
                  <div className="text-slate-500"># Chạy load test 500 VUs</div>
                  <div className="text-emerald-400">k6 run k6-spike-test.js</div>
                  <div className="text-slate-500 mt-2"># Upload kết quả lên admin</div>
                  <div className="text-emerald-400">node upload-results.js</div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {loadTests.map((test) => (
                  <div
                    key={test.id}
                    className={`glass-card p-6 cursor-pointer hover:border-slate-600 transition-all ${
                      selectedLoadTest?.id === test.id ? "border-indigo-500/50 ring-1 ring-indigo-500/20" : ""
                    }`}
                    onClick={() => setSelectedLoadTest(selectedLoadTest?.id === test.id ? null : test)}
                  >
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${
                          test.passed 
                            ? "bg-green-500/10 border border-green-500/20" 
                            : "bg-red-500/10 border border-red-500/20"
                        }`}>
                          {test.passed ? "✅" : "⚠️"}
                        </div>
                        <div>
                          <h3 className="text-white font-bold">{test.test_name}</h3>
                          <p className="text-xs text-slate-400">{formatFullTime(test.tested_at)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                          test.passed
                            ? "bg-green-500/15 text-green-400 border border-green-500/20"
                            : "bg-red-500/15 text-red-400 border border-red-500/20"
                        }`}>
                          {test.passed ? "PASSED" : "NEEDS ATTENTION"}
                        </span>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteLoadTest(test.id); }}
                          className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                          title="Xóa kết quả"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {/* Key Metrics */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                      <MetricCard 
                        label="Target VUs" 
                        value={test.target_vus} 
                        unit="users" 
                        color="text-indigo-400" 
                      />
                      <MetricCard 
                        label="Success Rate" 
                        value={`${test.metrics?.successRate?.toFixed(1) || 0}%`}
                        color={test.metrics?.successRate >= 95 ? "text-green-400" : "text-red-400"} 
                      />
                      <MetricCard 
                        label="Total Requests" 
                        value={test.metrics?.totalRequests || 0} 
                        color="text-white" 
                      />
                      <MetricCard 
                        label="p95 Latency" 
                        value={`${test.metrics?.responseTime?.p95 || 0}ms`}
                        color={test.metrics?.responseTime?.p95 < 5000 ? "text-green-400" : "text-red-400"} 
                      />
                    </div>

                    {/* Expanded Detail */}
                    {selectedLoadTest?.id === test.id && (
                      <div className="mt-6 pt-6 border-t border-slate-700/50 space-y-6 animate-fadeIn">
                        {/* Test Info */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                          <div className="bg-slate-800/30 rounded-xl p-4 border border-slate-700/30">
                            <div className="text-xs text-slate-500 uppercase tracking-wider mb-2">Test Configuration</div>
                            <div className="space-y-1.5">
                              <div className="flex justify-between"><span className="text-slate-400">Target URL:</span> <span className="text-indigo-400 font-mono text-xs">{test.target_url}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">Duration:</span> <span className="text-white">{test.test_duration}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">Virtual Users:</span> <span className="text-white font-bold">{test.target_vus}</span></div>
                            </div>
                          </div>
                          <div className="bg-slate-800/30 rounded-xl p-4 border border-slate-700/30">
                            <div className="text-xs text-slate-500 uppercase tracking-wider mb-2">Overview</div>
                            <div className="space-y-1.5">
                              <div className="flex justify-between"><span className="text-slate-400">Total Requests:</span> <span className="text-white font-bold">{test.metrics?.totalRequests}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">Total Submissions:</span> <span className="text-white font-bold">{test.metrics?.totalSubmissions}</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">HTTP Failure Rate:</span> <span className={`font-bold ${test.metrics?.httpFailureRate < 5 ? 'text-green-400' : 'text-red-400'}`}>{test.metrics?.httpFailureRate}%</span></div>
                              <div className="flex justify-between"><span className="text-slate-400">Checks Pass Rate:</span> <span className="text-white">{test.metrics?.checksPassRate}%</span></div>
                            </div>
                          </div>
                        </div>

                        {/* Response Time Breakdown */}
                        <div className="bg-slate-800/30 rounded-xl p-4 border border-slate-700/30">
                          <div className="text-xs text-slate-500 uppercase tracking-wider mb-4">Response Time Distribution</div>
                          <div className="space-y-3">
                            {test.metrics?.responseTime && (
                              <>
                                <LatencyBar label="Min" value={test.metrics.responseTime.min} maxVal={test.metrics.responseTime.max} color="bg-emerald-500" />
                                <LatencyBar label="Avg" value={test.metrics.responseTime.avg} maxVal={test.metrics.responseTime.max} color="bg-blue-500" />
                                <LatencyBar label="p50" value={test.metrics.responseTime.p50} maxVal={test.metrics.responseTime.max} color="bg-indigo-500" />
                                <LatencyBar label="p95" value={test.metrics.responseTime.p95} maxVal={test.metrics.responseTime.max} color="bg-amber-500" threshold={5000} />
                                <LatencyBar label="p99" value={test.metrics.responseTime.p99} maxVal={test.metrics.responseTime.max} color="bg-orange-500" />
                                <LatencyBar label="Max" value={test.metrics.responseTime.max} maxVal={test.metrics.responseTime.max} color="bg-red-500" />
                              </>
                            )}
                          </div>
                        </div>

                        {/* Thresholds */}
                        {test.thresholds && (
                          <div className="bg-slate-800/30 rounded-xl p-4 border border-slate-700/30">
                            <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">Threshold Results</div>
                            <div className="space-y-2">
                              {Object.entries(test.thresholds).map(([key, val]) => (
                                <div key={key} className="flex items-center justify-between py-1.5 border-b border-slate-700/30 last:border-0">
                                  <span className="text-sm text-slate-300 font-mono">{key}</span>
                                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                                    val === 'PASS' 
                                      ? 'bg-green-500/15 text-green-400 border border-green-500/20' 
                                      : 'bg-red-500/15 text-red-400 border border-red-500/20'
                                  }`}>
                                    {val === 'PASS' ? '✅ PASS' : '❌ FAIL'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Submission Detail Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-3xl max-h-[90dvh] flex flex-col relative">
            <div className="flex items-center justify-between p-4 border-b border-slate-800">
              <h2 className="text-lg font-bold text-white">Chi tiết bài thi</h2>
              <button onClick={() => setSelectedSubmission(null)} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              <div className="grid grid-cols-2 gap-4 text-sm bg-slate-800/30 p-4 rounded-xl border border-slate-700/50">
                <div><span className="text-slate-500">Thí sinh:</span> <span className="font-bold text-white">{selectedSubmission.candidate_name}</span></div>
                <div><span className="text-slate-500">Số điện thoại:</span> <span className="text-indigo-400 font-mono">{selectedSubmission.candidate_phone}</span></div>
                <div><span className="text-slate-500">Đại lý:</span> <span className="text-slate-300">{selectedSubmission.candidate_dealer}</span></div>
                <div><span className="text-slate-500">Thời gian làm:</span> <span className="text-slate-300">{formatDuration(selectedSubmission.exam_duration)}</span></div>
                <div><span className="text-slate-500">Điểm số:</span> <span className={`font-bold ${getScoreColor(selectedSubmission.score)}`}>{selectedSubmission.score}/{selectedSubmission.total_questions}</span></div>
                <div><span className="text-slate-500">Nộp lúc:</span> <span className="text-slate-300">{formatTime(selectedSubmission.submitted_at)}</span></div>
              </div>

              {selectedSubmission.answers?.details && selectedSubmission.answers?.seed ? (
                <div className="space-y-4">
                  <h3 className="font-semibold text-white">Danh sách câu hỏi</h3>
                  {(() => {
                    const fullExam = generateExam(selectedSubmission.answers.seed).questions;
                    return selectedSubmission.answers.details.map((q: any, idx: number) => {
                      const questionDef = fullExam.find((x: any) => x.id === q.questionId);
                      const userAnswerText = questionDef?.options.find((o: string) => o.startsWith(q.userAnswer)) || q.userAnswer || '[Không chọn]';
                      const correctAnswerText = questionDef?.options.find((o: string) => o.startsWith(q.correctAnswer)) || q.correctAnswer;
                      
                      return (
                        <div key={q.questionId} className={`p-4 rounded-xl border ${q.correct ? 'bg-green-500/5 border-green-500/20' : 'bg-red-500/5 border-red-500/20'}`}>
                          <div className="flex items-start justify-between gap-4 mb-2">
                            <div className="text-sm font-semibold text-white">
                              Câu {q.questionId}: <span className="font-normal text-slate-300">{questionDef?.question}</span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-shrink-0 mt-0.5">
                              {q.correct ? (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 border border-green-500/20">ĐÚNG</span>
                              ) : (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-500 border border-red-500/20">SAI</span>
                              )}
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3 pt-3 border-t border-slate-700/50">
                            <div>
                              <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Thí sinh chọn</div>
                              <div className={`text-sm font-medium ${q.correct ? 'text-green-400' : 'text-red-400'}`}>
                                {userAnswerText}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Đáp án đúng</div>
                              <div className="text-sm font-medium text-green-400">{correctAnswerText}</div>
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-500 italic">
                  Không có dữ liệu chi tiết cho bài thi này.
                  <br />(Chỉ các bài thi mới cập nhật mới hỗ trợ xem chi tiết)
                </div>
              )}
            </div>
            
            <div className="p-4 border-t border-slate-800">
              <button onClick={() => setSelectedSubmission(null)} className="w-full py-3 bg-slate-800 hover:bg-slate-700 rounded-xl text-white font-medium transition-colors">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="glass-card p-4 text-center">
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
      <div className="text-xs text-slate-500 mt-1">{label}</div>
    </div>
  );
}

function MetricCard({ label, value, unit, color }: { label: string; value: string | number; unit?: string; color: string }) {
  return (
    <div className="bg-slate-800/40 rounded-xl p-3 text-center border border-slate-700/30">
      <div className={`text-xl font-bold ${color}`}>
        {value}
        {unit && <span className="text-xs text-slate-500 ml-1">{unit}</span>}
      </div>
      <div className="text-[10px] text-slate-500 mt-1 uppercase tracking-wider">{label}</div>
    </div>
  );
}

function LatencyBar({ label, value, maxVal, color, threshold }: { label: string; value: number; maxVal: number; color: string; threshold?: number }) {
  const percentage = maxVal > 0 ? Math.max((value / maxVal) * 100, 2) : 0;
  const isOverThreshold = threshold ? value >= threshold : false;
  
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-slate-400 w-8 font-mono text-right">{label}</span>
      <div className="flex-1 h-5 bg-slate-700/30 rounded-full overflow-hidden relative">
        <div
          className={`h-full rounded-full transition-all duration-500 ${isOverThreshold ? 'bg-red-500' : color}`}
          style={{ width: `${percentage}%` }}
        />
        {threshold && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-400/60"
            style={{ left: `${Math.min((threshold / maxVal) * 100, 100)}%` }}
            title={`Threshold: ${threshold}ms`}
          />
        )}
      </div>
      <span className={`text-xs font-mono w-20 text-right ${isOverThreshold ? 'text-red-400' : 'text-slate-300'}`}>
        {value >= 1000 ? `${(value/1000).toFixed(1)}s` : `${value}ms`}
      </span>
    </div>
  );
}
