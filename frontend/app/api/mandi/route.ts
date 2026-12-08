
import { connection, NextResponse, type NextRequest } from "next/server";

const DATA_GOV_IN_API_URL =
  "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070";

const API_KEY = process.env.DATA_GOV_IN_API_KEY;

const MAX_LIMIT = 1000;

function getInteger(value: string | null, fallback: number, min: number, max: number) {
  const parsed = Number.parseInt(value || "", 10);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, parsed));
}

export async function GET(request: NextRequest) {
  await connection();

  try {
    if (!API_KEY) {
      console.error("[MANDI] DATA_GOV_IN_API_KEY is missing.");

      return NextResponse.json(
        { error: "Mandi data API key is not configured in Vercel." },
        { status: 500 }
      );
    }

    const incoming = request.nextUrl.searchParams;
    const url = new URL(DATA_GOV_IN_API_URL);

    const limit = getInteger(
      incoming.get("limit"),
      100,
      1,
      MAX_LIMIT
    );

    const offset = getInteger(
      incoming.get("offset"),
      0,
      0,
      10000000
    );

    url.searchParams.set("api-key", API_KEY);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("offset", String(offset));

    const allowedFilters = [
      "state",
      "district",
      "market",
      "commodity",
      "variety",
    ];

    for (const name of allowedFilters) {
      const value = incoming.get(name)?.trim();

      if (value) {
        url.searchParams.set(`filters[${name}]`, value);
      }
    }

    console.log("[MANDI] Requesting official data.gov.in prices:", {
      filters: allowedFilters.filter((name) => incoming.get(name)?.trim()),
      limit,
      offset,
    });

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
        "[MANDI] Invalid official API response:",
        responseText.slice(0, 500)
      );

      return NextResponse.json(
        { error: "The official mandi service returned invalid JSON." },
        { status: 502 }
      );
    }

    if (!response.ok) {
      console.error("[MANDI] Official API error:", {
        status: response.status,
        response: data,
      });

      return NextResponse.json(
        {
          error:
            data?.message ||
            data?.error ||
            "Unable to retrieve mandi prices from the official data service.",
        },
        { status: 502 }
      );
    }

    const records = Array.isArray(data?.records) ? data.records : [];

    return NextResponse.json(
      {
        title:
          data?.title ||
          "Current Daily Price of Various Commodities from Various Markets (Mandi)",
        records,
        total: Number(data?.total || 0),
        count: records.length,
        limit,
        offset,
        updated_date: data?.updated_date || null,
        data_source: "data.gov.in",
        cached_at: null,
        message:
          records.length > 0
            ? "Live mandi prices retrieved from the official data.gov.in dataset."
            : "No matching official mandi records were found for the selected filters.",
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("[MANDI API ERROR]:", error);

    return NextResponse.json(
      { error: "Unable to load mandi prices from the official data service." },
      { status: 502 }
    );
  }
}
