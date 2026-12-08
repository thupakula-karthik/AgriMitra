
import { connection, NextResponse, type NextRequest } from "next/server";


const BACKEND_URL = process.env.AGRIMITRA_BACKEND_URL;

export async function GET(request: NextRequest) {
  await connection();

  try {
    if (!BACKEND_URL) {
      console.error("[MANDI] AGRIMITRA_BACKEND_URL is missing.");

      return NextResponse.json(
        { error: "AgriMitra backend URL is not configured in Vercel." },
        { status: 500 }
      );
    }

    const incoming = request.nextUrl.searchParams;
    const params = new URLSearchParams();

    const allowedParams = [
      "state",
      "district",
      "market",
      "commodity",
      "variety",
      "limit",
      "offset",
    ];

    for (const name of allowedParams) {
      const value = incoming.get(name)?.trim();

      if (value) {
        params.set(name, value);
      }
    }

    const backendUrl = new URL(
      "/mandi",
      BACKEND_URL.endsWith("/") ? BACKEND_URL : `${BACKEND_URL}/`
    );

    backendUrl.search = params.toString();

    console.log("[MANDI] Requesting Render backend:", backendUrl.pathname);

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
      console.error("[MANDI] Backend returned invalid JSON:", responseText.slice(0, 500));

      return NextResponse.json(
        { error: "AgriMitra backend returned an invalid response." },
        { status: 502 }
      );
    }

    if (!response.ok) {
      console.error("[MANDI] Render backend error:", {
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
    console.error("[MANDI API ERROR]:", error);

    return NextResponse.json(
      { error: "Unable to load mandi prices from the AgriMitra backend." },
      { status: 502 }
    );
  }
}
