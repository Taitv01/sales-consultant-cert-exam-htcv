import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

/**
 * POST /api/admin/load-test
 * Save load test results to Supabase
 */
export async function POST(request: NextRequest) {
  const password = request.nextUrl.searchParams.get("password");
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword || password !== adminPassword) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    
    const { data, error } = await supabaseAdmin
      .from("load_test_results")
      .insert({
        test_name: body.testName || "K6 Load Test",
        tested_at: body.testedAt || new Date().toISOString(),
        target_url: body.targetUrl || "",
        target_vus: body.targetVUs || 0,
        test_duration: body.testDuration || "",
        passed: body.passed || false,
        metrics: body.metrics || {},
        thresholds: body.thresholds || {},
        raw_summary: body,
      })
      .select("id")
      .single();

    if (error) {
      console.error("[LOAD TEST SAVE ERROR]", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      id: data.id,
      message: "Load test results saved successfully",
    });
  } catch (error) {
    console.error("[LOAD TEST ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/admin/load-test
 * Retrieve load test results
 */
export async function GET(request: NextRequest) {
  const password = request.nextUrl.searchParams.get("password");
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword || password !== adminPassword) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("load_test_results")
      .select("*")
      .order("tested_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("[LOAD TEST GET ERROR]", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      results: data || [],
    });
  } catch (error) {
    console.error("[LOAD TEST ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/load-test
 * Delete a specific load test result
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
      { success: false, error: "Missing test result ID" },
      { status: 400 }
    );
  }

  try {
    const { error } = await supabaseAdmin
      .from("load_test_results")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("[LOAD TEST DELETE ERROR]", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[LOAD TEST ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
