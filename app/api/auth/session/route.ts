import { NextResponse } from "next/server";
import { isAuthConfigured, isEditorRequest } from "@/lib/auth";

export async function GET() {
  return NextResponse.json({
    isEditor: await isEditorRequest(),
    configured: isAuthConfigured(),
  });
}
