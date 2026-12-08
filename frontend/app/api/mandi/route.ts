
import { connection, NextResponse, type NextRequest } from "next/server";

const MANDI_WORKER_URL =
  "https://agrimitra-mandi-api.kchary7981.workers.dev/";

const MAX_LIMIT = 1000;

function getInteger(
  value: string | null,
  fallback: number,
  min: number,
  max: number
) {
  const parsed = Number.parseInt(value || "", 10);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, parsed));
}

export async function GET(request: NextRequest) {
  await connection();

  try {
    const incoming = request.nextUrl.searchParams;
    const url = new URL(MANDI_WORKER_URL);

    const limit = getInteger(incoming.get("limit"), 100, 1, MAX_LIMIT);
    const offset = getInteger(
      incoming.get("offset"),
      0,
      0,
      10000000
    );

    url.searchParams.set("limit", String(limit));
    url.searchParams.set("offset", String(offset));

    const filterMapping: Record<string, string> = {
      state: "filters[state.keyword]",
      district: "filters[district]",
      market: "filters[market]",
      commodity: "filters[commodity]",
      variety: "filters[variety]",
    };

    for (const [incomingName, workerName] of Object.entries(filterMapping)) {
      const value = incoming.get(incomingName)?.trim();

      if (value) {
        url.searchParams.set(workerName, value);
      }
    }

    console.log("[MANDI] Requesting prices through Cloudflare:", {
      filters: Object.keys(filterMapping).filter(
        (name) => incoming.get(name)?.trim()
      ),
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
  console.error("[MANDI] Invalid Cloudflare response:", {
    contentType: response.headers.get("content-type"),
    status: response.status,
    body: responseText.slice(0, 500),
  });

  return NextResponse.json(
    {
      error: "The Mandi data service returned invalid JSON.",
      content_type: response.headers.get("content-type"),
      response_preview: responseText.slice(0, 500),
    },
    { status: 502 }
  );
}

    if (!response.ok) {
      console.error("[MANDI] Cloudflare/API error:", {
        status: response.status,
        response: data,
      });

      return NextResponse.json(
        {
          error:
            data?.message ||
            data?.error ||
            "Unable to retrieve official mandi prices.",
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
      { error: "Unable to load mandi prices through the Cloudflare service." },
      { status: 502 }
    );
  }
}
