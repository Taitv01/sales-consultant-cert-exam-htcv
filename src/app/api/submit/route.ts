import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { generateExam, scoreExam, PASS_SCORE } from "@/lib/examGenerator";

export const runtime = "nodejs";

/**
 * POST /api/submit
 * Exam submission — regenerates the exam from seed, scores server-side, stores in Supabase
 */
export async function POST(request: NextRequest) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON" },
        { status: 400 }
      );
    }

    if (!body.userId || !body.answers || !body.timestamp || !body.examSeed) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Regenerate the exact same exam from seed (server-side verification)
    const exam = generateExam(body.examSeed);
    const result = scoreExam(exam, body.answers);

    // Get client info for audit
    const ip = request.headers.get("x-forwarded-for") ||
      request.headers.get("x-real-ip") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    // Insert into Supabase
    const { data, error } = await supabaseAdmin
      .from("exam_submissions")
      .insert({
        user_id: body.userId,
        candidate_name: body.candidateName || "",
        candidate_phone: body.candidatePhone || "",
        candidate_dealer: body.candidateDealer || "",
        candidate_position: body.candidatePosition || "",
        answers: {
          submitted: body.answers,
          seed: body.examSeed,
          details: result.details,
        },
        score: result.score,
        total_questions: result.total,
        exam_duration: body.examDuration || 0,
        ip_address: ip,
        user_agent: userAgent,
      })
      .select("id")
      .single();

    if (error) {
      console.error("[SUPABASE INSERT ERROR]", error);
      return NextResponse.json(
        { success: false, error: "Database error" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      submissionId: data.id,
      score: result.score,
      totalQuestions: result.total,
      percentage: result.percentage,
      passed: result.passed,
      passThreshold: PASS_SCORE,
      receivedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[SUBMIT ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
