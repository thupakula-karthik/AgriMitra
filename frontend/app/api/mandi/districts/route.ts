
import { connection, NextResponse, type NextRequest } from "next/server";

const DATA_GOV_IN_API_URL =
  "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070";

const API_KEY = process.env.DATA_GOV_IN_API_KEY;

export async function GET(request: NextRequest) {
  await connection();

  try {
    if (!API_KEY) {
      console.error("[MANDI DISTRICTS] DATA_GOV_IN_API_KEY is missing.");

      return NextResponse.json(
        { error: "Mandi data API key is not configured in Vercel." },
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

    const url = new URL(DATA_GOV_IN_API_URL);

    url.searchParams.set("api-key", API_KEY);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "1000");
    url.searchParams.set("offset", "0");
    url.searchParams.set("filters[state]", state);

    console.log("[MANDI DISTRICTS] Requesting data.gov.in for:", state);

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });

    const responseText = await response.text();

    let data: any;

    try {
      data = JSON.parse(responseText);
    } catch {
      console.error(
        "[MANDI DISTRICTS] Invalid API response:",
        responseText.slice(0, 500)
      );

      return NextResponse.json(
        { error: "The official mandi service returned invalid JSON." },
        { status: 502 }
      );
    }

    if (!response.ok) {
      console.error("[MANDI DISTRICTS] Official API error:", {
        status: response.status,
        response: data,
      });

      return NextResponse.json(
        {
          error:
            data?.message ||
            data?.error ||
            "Unable to retrieve districts from the official mandi service.",
        },
        { status: 502 }
      );
    }

    const records = Array.isArray(data?.records) ? data.records : [];

    const districts: string[] = Array.from(
  new Set<string>(
    records
      .map((record: any): string =>
        String(record?.district || "").trim()
      )
      .filter((district: string) => district.length > 0)
  )
).sort((a: string, b: string) => a.localeCompare(b));

    return NextResponse.json(
      {
        state,
        districts,
        count: districts.length,
        data_source: "data.gov.in",
        updated_date: data?.updated_date || null,
        message:
          districts.length > 0
            ? "Districts loaded from the official mandi dataset."
            : "No districts were found for this state in the current dataset.",
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("[MANDI DISTRICTS API ERROR]:", error);

    return NextResponse.json(
      { error: "Unable to load districts from the official mandi service." },
      { status: 502 }
    );
  }
}
