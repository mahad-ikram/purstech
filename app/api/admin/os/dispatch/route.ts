import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const departmentId = String(body.departmentId || "").trim();
    const workflowFile = String(body.workflowFile || "").trim();
    if (!departmentId || !workflowFile || !/^[a-zA-Z0-9._-]+\.ya?ml$/.test(workflowFile)) {
      return NextResponse.json({ error: "departmentId and workflowFile are required" }, { status: 400 });
    }

    const pat = process.env.GITHUB_PAT;
    const defaultRepo = process.env.PURSTECH_GITHUB_REPO || "mahad-ikram/purstech";
    const videoRepo = process.env.PURSTECH_VIDEO_REPO || "mahad-ikram/purstech-video-worker";
    const targetRepo = departmentId === "creative_ugc" ? videoRepo : defaultRepo;

    if (!pat) {
      return NextResponse.json(
        { error: "GITHUB_PAT is not set in Vercel Environment Variables yet." },
        { status: 400 }
      );
    }

    // Stringify any optional workflow_dispatch inputs (GitHub REST API expects string values)
    const dispatchPayload: Record<string, unknown> = { ref: "main" };
    if (body.inputs && typeof body.inputs === "object" && !Array.isArray(body.inputs)) {
      const cleanInputs: Record<string, string> = {};
      for (const [k, v] of Object.entries(body.inputs as Record<string, unknown>)) {
        if (v !== undefined && v !== null) {
          cleanInputs[String(k)] = String(v);
        }
      }
      if (Object.keys(cleanInputs).length > 0) {
        dispatchPayload.inputs = cleanInputs;
      }
    }

    const ghRes = await fetch(
      `https://api.github.com/repos/${targetRepo}/actions/workflows/${workflowFile}/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${pat}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify(dispatchPayload),
      }
    );

    if (!ghRes.ok) {
      const txt = await ghRes.text();
      return NextResponse.json(
        { error: `GitHub Actions dispatch failed (${ghRes.status}) on ${targetRepo}: ${txt.slice(0, 240)}` },
        { status: 502 }
      );
    }

    const sb = createAdminClient();
    const now = new Date().toISOString();
    await Promise.all([
      sb.from("company_departments").update({ status: "running", updated_at: now }).eq("id", departmentId),
      sb.from("company_tasks").insert({
        department_id: departmentId,
        sub_department: workflowFile === "render-launch-film.yml" ? "Launch Film Studio" : "Manual CEO Dispatch",
        task_type: "workflow_dispatch",
        title: `Dispatched ${workflowFile} on ${targetRepo}`,
        status: "building",
        updated_at: now,
      }),
    ]);

    return NextResponse.json({ ok: true, message: `Dispatched ${workflowFile} on ${targetRepo}` });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
