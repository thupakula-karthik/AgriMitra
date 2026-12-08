
import { connection, NextResponse, type NextRequest } from "next/server";


const BACKEND_URL = process.env.AGRIMITRA_BACKEND_URL;

export async function GET(request: NextRequest) {
  await connection();

  try {
    if (!BACKEND_URL) {
      console.error("[MANDI DISTRICTS] AGRIMITRA_BACKEND_URL is missing.");

      return NextResponse.json(
        { error: "AgriMitra backend URL is not configured in Vercel." },
        { status: 500 }
      );
    }

    const state = request.nextUrl.searchParams.get("state")?.trim();

    if (!state) {
      return NextResponse.json(
        { error: "Please select a state." },
        { status: 400 }
      );
    }

    const backendUrl = new URL(
      "/mandi/districts",
      BACKEND_URL.endsWith("/") ? BACKEND_URL : `${BACKEND_URL}/`
    );

    backendUrl.searchParams.set("state", state);

    console.log("[MANDI DISTRICTS] Requesting Render backend:", backendUrl.pathname);

    const response = await fetch(backendUrl.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(60000),
    });

    const responseText = await response.text();

    let data: unknown;

    try {
      data = JSON.parse(responseText);
    } catch {
      console.error(
        "[MANDI DISTRICTS] Backend returned invalid JSON:",
        responseText.slice(0, 500)
      );

      return NextResponse.json(
        { error: "AgriMitra backend returned an invalid response." },
        { status: 502 }
      );
    }

    if (!response.ok) {
      console.error("[MANDI DISTRICTS] Render backend error:", {
        status: response.status,
        response: data,
      });

      return NextResponse.json(data, {
        status: response.status,
      });
    }

    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[MANDI DISTRICTS API ERROR]:", error);

    return NextResponse.json(
      { error: "Unable to load districts from the AgriMitra backend." },
      { status: 502 }
    );
  }
}
