import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

/**
 * GET /api/admin/results
 * Returns exam submissions with optional filtering
 * Requires ADMIN_PASSWORD header for authentication
 */
export async function GET(request: NextRequest) {
  // Check admin password
  const password = request.nextUrl.searchParams.get("password");
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword || password !== adminPassword) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const limit = parseInt(request.nextUrl.searchParams.get("limit") || "200");
  const offset = parseInt(request.nextUrl.searchParams.get("offset") || "0");
  const dealer = request.nextUrl.searchParams.get("dealer") || "";

  try {
    let query = supabaseAdmin
      .from("exam_submissions")
      .select("*", { count: "exact" })
      .order("submitted_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (dealer) {
      query = query.eq("candidate_dealer", dealer);
    }

    const { data, error, count } = await query;

    if (error) {
      console.error("[ADMIN QUERY ERROR]", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    // Compute stats
    const submissions = data || [];
    const totalSubmissions = count || 0;
    const scores = submissions.map((s) => s.score || 0);
    const avgScore = scores.length
      ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
      : 0;
    const maxScore = scores.length ? Math.max(...scores) : 0;
    const minScore = scores.length ? Math.min(...scores) : 0;
    const passCount = scores.filter((s) => s >= 20).length; // 80% pass of 25 questions

    // Get unique dealers
    const dealers = [...new Set(submissions.map((s) => s.candidate_dealer).filter(Boolean))];

    return NextResponse.json({
      success: true,
      stats: {
        totalSubmissions,
        avgScore,
        maxScore,
        minScore,
        passCount,
        passRate: totalSubmissions
          ? Math.round((passCount / totalSubmissions) * 100)
          : 0,
      },
      dealers,
      submissions,
    });
  } catch (error) {
    console.error("[ADMIN ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/results
 * Deletes a specific exam submission
 */
export async function DELETE(request: NextRequest) {
  const password = request.nextUrl.searchParams.get("password");
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword || password !== adminPassword) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json(
      { success: false, error: "Missing submission ID" },
      { status: 400 }
    );
  }

  try {
    const { error } = await supabaseAdmin
      .from("exam_submissions")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("[ADMIN DELETE ERROR]", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[ADMIN ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
