
import { connection, NextResponse, type NextRequest } from "next/server";

const RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";
const API_URL = `https://api.data.gov.in/resource/${RESOURCE_ID}`;

export async function GET(request: NextRequest) {
  await connection();

  try {
    const apiKey = process.env.DATA_GOV_IN_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "Mandi API key is missing." },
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

    const districts = new Set<string>();
    const batchSize = 100;
    const maxRecords = 10000;

    let offset = 0;
    let total = 0;

    while (offset < maxRecords) {
      const params = new URLSearchParams({
        "api-key": apiKey,
        format: "json",
        limit: String(batchSize),
        offset: String(offset),
        "filters[state.keyword]": state,
      });

      const response = await fetch(
        `${API_URL}?${params.toString()}`,
        { cache: "no-store" }
      );

      if (!response.ok) {
        return NextResponse.json(
          { error: "Unable to retrieve district data." },
          { status: response.status }
        );
      }

      const data = await response.json();

      if (data.status === "error") {
        return NextResponse.json(
          { error: data.message || "Mandi data request failed." },
          { status: 502 }
        );
      }

      const records = data.records || [];

      total = Number(data.total || 0);

      for (const record of records) {
        const district = String(record.district || "").trim();

        if (district) {
          districts.add(district);
        }
      }

      if (records.length < batchSize) {
        break;
      }

      offset += records.length;

      if (offset >= total) {
        break;
      }
    }

    return NextResponse.json({
      state,
      districts: Array.from(districts).sort((a, b) =>
        a.localeCompare(b)
      ),
      district_count: districts.size,
      total_records: total,
      complete: offset >= total || total <= maxRecords,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load districts. Please try again." },
      { status: 500 }
    );
  }
}
