# 📝 Sales Consultant Certification Exam — HTCV

> Hệ thống thi trắc nghiệm trực tuyến **Chứng Chỉ Tư Vấn Bán Hàng** dành cho Tư vấn viên Hyundai Thương Mại Việt Nam (HTCV) 2026.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-3FCF8E?logo=supabase)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000?logo=vercel)](https://vercel.com/)

---

## ✨ Tính năng

### 🎓 Hệ thống thi

| Tính năng | Mô tả |
|-----------|-------|
| **Ngân hàng 200+ câu hỏi** | Chia thành 6 phần chuyên môn, mỗi thí sinh nhận đề thi **ngẫu nhiên** riêng biệt |
| **25 câu / 25 phút** | Tự động nộp bài khi hết giờ, đồng hồ đếm ngược real-time |
| **Đề thi duy nhất (Seeded RNG)** | Mỗi thí sinh nhận đề thi riêng (thuật toán Mulberry32), đảm bảo tính **chống gian lận** |
| **Xác thực bằng SĐT** | Đăng nhập bằng số điện thoại đã đăng ký với đại lý |
| **Lưu trạng thái** | Thoát/mất mạng vẫn không mất bài thi (localStorage persistence) |
| **Chống mất dữ liệu (Plan Z)** | Nếu mất mạng khi nộp → cho phép copy dữ liệu offline gửi cho giám thị |

### 📊 Cấu trúc đề thi

| Phần | Nội dung | Số câu |
|------|----------|--------|
| Phần 1 | Kiến thức Thương hiệu Hyundai | 5 |
| Phần 2 | Kiến thức Sản phẩm | 5 |
| Phần 3 | Quy trình Bán hàng 9MOTs | 8 |
| Phần 4 | Kỹ thuật sản phẩm | 3 |
| Phần 5 | Bán hàng Dự án | 2 |
| Phần 6 | Tình huống giả định | 2 |
| | **Tổng** | **25 câu** |

> **Điểm đạt:** ≥ 20/25 (80%)

### 🔐 Admin Dashboard (`/admin`)

- 📊 **Thống kê real-time**: Tổng bài nộp, điểm TB, tỷ lệ đạt, điểm cao/thấp nhất
- 🏢 **Lọc theo Đại lý**: Xem kết quả riêng từng đại lý Hyundai
- 👁️ **Xem chi tiết bài thi**: Từng câu hỏi, đáp án thí sinh chọn vs đáp án đúng
- 📥 **Export CSV**: Xuất kết quả thi để báo cáo
- 🗑️ **Xóa bài thi**: Quản lý dữ liệu
- 🔄 **Auto-refresh**: Tự cập nhật mỗi 10 giây
- 🚀 **Load Test Dashboard**: Xem kết quả K6 stress test (response time, success rate, thresholds)

### ⚡ Resilience Engineering

| Kỹ thuật | Mô tả |
|----------|-------|
| **Jitter Submit** | Random delay 1-12s khi nộp bài để tránh thundering herd khi 500+ thí sinh nộp cùng lúc |
| **Auto-Retry** | Tự động retry 4 lần với exponential backoff khi lỗi mạng (500/502/504) |
| **Plan Z Fallback** | Copy dữ liệu bài thi offline nếu tất cả retry đều thất bại |
| **Server-side Scoring** | Chấm điểm phía server (tái tạo đề từ seed), thí sinh không thể xem đáp án từ client |

### 🧪 Load Testing (K6)

Hệ thống tích hợp sẵn load test với K6 để kiểm tra khả năng chịu tải:

```bash
# Chạy spike test 500 VUs
k6 run k6-spike-test.js

# Upload kết quả lên Admin Dashboard
node upload-results.js
```

---

## 🚀 Bắt đầu nhanh

### 1. Clone & Install

```bash
git clone https://github.com/Taitv01/sales-consultant-cert-exam-htcv.git
cd sales-consultant-cert-exam-htcv
npm install
```

### 2. Cấu hình Environment

Tạo file `.env.local`:

```env
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Admin
ADMIN_PASSWORD=your-admin-password
```

### 3. Cấu hình Supabase

Tạo bảng `submissions` trên Supabase:

```sql
CREATE TABLE submissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT NOT NULL,
  candidate_name TEXT,
  candidate_phone TEXT,
  candidate_dealer TEXT,
  candidate_position TEXT,
  score INTEGER,
  total_questions INTEGER DEFAULT 25,
  exam_duration INTEGER,
  answers JSONB,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE load_test_results (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  test_name TEXT,
  tested_at TIMESTAMPTZ,
  target_url TEXT,
  target_vus INTEGER,
  test_duration TEXT,
  passed BOOLEAN,
  metrics JSONB,
  thresholds JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 4. Chạy Development Server

```bash
npm run dev
```

Truy cập:
- **Trang thi**: [http://localhost:3000](http://localhost:3000)
- **Admin Dashboard**: [http://localhost:3000/admin](http://localhost:3000/admin)

### 5. Deploy lên Vercel

```bash
vercel --prod
```

Hoặc kết nối GitHub repo với [Vercel Dashboard](https://vercel.com/new) để auto-deploy.

---

## 📁 Cấu trúc dự án

```
sales-consultant-cert-exam-htcv/
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Trang đăng nhập (SĐT)
│   │   ├── exam/page.tsx               # Giao diện phòng thi
│   │   ├── admin/page.tsx              # Admin Dashboard
│   │   ├── api/
│   │   │   ├── submit/route.ts         # API nộp bài + chấm điểm
│   │   │   └── admin/
│   │   │       ├── results/route.ts    # API xem/xóa kết quả
│   │   │       └── load-test/route.ts  # API load test results
│   │   ├── layout.tsx                  # Root layout
│   │   └── globals.css                 # Design system
│   ├── lib/
│   │   ├── examGenerator.ts            # Engine tạo đề (Mulberry32 RNG)
│   │   ├── submitEngine.ts             # Jitter + Retry + Plan Z
│   │   └── supabase.ts                 # Supabase client
│   └── data/
│       ├── question-bank.json          # Ngân hàng 200+ câu hỏi
│       ├── candidates.json             # Danh sách thí sinh
│       └── questions.json              # Legacy questions
├── k6-spike-test.js                    # K6 load test script
├── upload-results.js                   # Upload K6 results
├── _check_db.js                        # Database health check
├── Đề thi/                             # Tài liệu đề thi gốc (PDF)
└── Danh sách thi sinh tham dự/         # Danh sách thí sinh (Excel)
```

---

## ⚙️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16, React 19, TypeScript |
| **Styling** | TailwindCSS 4 |
| **Database** | Supabase (PostgreSQL) |
| **Hosting** | Vercel |
| **Load Test** | K6 |

---

## 🔒 Bảo mật

- ✅ **Server-side scoring**: Đáp án không bao giờ gửi xuống client
- ✅ **Seeded RNG**: Đề thi tái tạo được từ seed, không lưu đề trên client
- ✅ **Admin password-protected**: Dashboard yêu cầu mật khẩu
- ✅ **Supabase RLS**: Row Level Security trên database
- ✅ **Phone-based auth**: Chỉ SĐT trong danh sách mới vào thi được

---

## 📝 Changelog

### v1.0.0 (2026-04)

- 🎉 Phiên bản đầu tiên
- ✨ Hệ thống thi trắc nghiệm 25 câu / 25 phút
- ✨ Đề thi ngẫu nhiên từ ngân hàng 200+ câu (Seeded RNG)
- ✨ Admin Dashboard real-time với thống kê chi tiết
- ✨ Jitter + Auto-retry + Plan Z cho resilience
- ✨ K6 Load Test integration
- ✨ Export CSV kết quả thi

---

## 📄 License

MIT

---

Made with ❤️ for **Hyundai Thương Mại Việt Nam** — Bộ phận Phát triển Đại lý
