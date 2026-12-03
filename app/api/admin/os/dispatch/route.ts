import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { departmentId, workflowFile } = await req.json();
    if (!departmentId || !workflowFile) {
      return NextResponse.json({ error: "departmentId and workflowFile are required" }, { status: 400 });
    }

    const pat = process.env.GITHUB_PAT;
    const repo = process.env.PURSTECH_GITHUB_REPO || "mahad-ikram/purstech";
    if (!pat) {
      return NextResponse.json(
        { error: "GITHUB_PAT is not set in Vercel Environment Variables yet. Add it to trigger GitHub Actions from /admin." },
        { status: 400 }
      );
    }

    const ghRes = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${workflowFile}/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${pat}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify({ ref: "main" }),
      }
    );

    if (!ghRes.ok) {
      const txt = await ghRes.text();
      return NextResponse.json(
        { error: `GitHub Actions dispatch failed (${ghRes.status}): ${txt.slice(0, 240)}` },
        { status: 502 }
      );
    }

    const sb = createAdminClient();
    const now = new Date().toISOString();
    await sb.from("company_departments").update({ status: "running", updated_at: now }).eq("id", departmentId);
    await sb.from("company_tasks").insert({
      department_id: departmentId,
      sub_department: "Manual CEO Dispatch",
      task_type: "workflow_dispatch",
      title: `Dispatched ${workflowFile} from /admin`,
      status: "building",
      updated_at: now,
    });

    return NextResponse.json({ ok: true, message: `Dispatched ${workflowFile} on ${repo}` });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
