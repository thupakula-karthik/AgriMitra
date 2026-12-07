
import { connection, NextResponse, type NextRequest } from "next/server";

const RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";
const API_URL = `https://api.data.gov.in/resource/${RESOURCE_ID}`;

export async function GET(request: NextRequest) {
  await connection();

  try {
    const apiKey = process.env.DATA_GOV_IN_API_KEY;

    if (!apiKey) {
      console.error("[MANDI API] DATA_GOV_IN_API_KEY is missing.");

      return NextResponse.json(
        { error: "Mandi API key is missing. Check Vercel environment variables." },
        { status: 500 }
      );
    }

    const params = request.nextUrl.searchParams;

    const limitValue = Number(params.get("limit") || 50);
    const offsetValue = Number(params.get("offset") || 0);

    const limit = Number.isFinite(limitValue)
      ? Math.min(100, Math.max(1, Math.floor(limitValue)))
      : 50;

    const offset = Number.isFinite(offsetValue)
      ? Math.max(0, Math.floor(offsetValue))
      : 0;

    const apiParams = new URLSearchParams({
      "api-key": apiKey,
      format: "json",
      limit: String(limit),
      offset: String(offset),
    });

    const filters = [
      ["state", "filters[state.keyword]"],
      ["district", "filters[district]"],
      ["market", "filters[market]"],
      ["commodity", "filters[commodity]"],
      ["variety", "filters[variety]"],
    ] as const;

    for (const [queryName, apiName] of filters) {
      const value = params.get(queryName)?.trim();

      if (value) {
        apiParams.set(apiName, value);
      }
    }

    const response = await fetch(`${API_URL}?${apiParams.toString()}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      const errorText = await response.text();

      console.error("[MANDI API] Data.gov.in error:", {
        status: response.status,
        response: errorText.slice(0, 500),
      });

      return NextResponse.json(
        { error: "The official mandi data service could not be reached." },
        { status: 502 }
      );
    }

    const data = await response.json();

    if (data.status === "error") {
      console.error("[MANDI API] Provider error:", data.message);

      return NextResponse.json(
        { error: data.message || "Mandi data request failed." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      title:
        "Current Daily Price of Various Commodities from Various Markets (Mandi)",
      records: data.records || [],
      total: Number(data.total || 0),
      count: Number(data.count || 0),
      limit,
      offset,
      updated_date: data.updated_date || null,
    });
  } catch (error) {
    console.error("[MANDI API ERROR]:", error);

    return NextResponse.json(
      { error: "Unable to load mandi prices. Please try again." },
      { status: 500 }
    );
  }
}
