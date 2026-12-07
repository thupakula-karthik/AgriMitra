
import {
  connection,
  NextResponse,
  type NextRequest,
} from "next/server";

interface GeoResult {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
}

interface GeoResponse {
  results?: GeoResult[];
}

const GEOCODING_URL =
  "https://geocoding-api.open-meteo.com/v1/search";

const FORECAST_URL =
  "https://api.open-meteo.com/v1/forecast";

async function findLocation(
  locationParts: string[]
): Promise<GeoResult | null> {
  for (const part of locationParts) {
    if (!part) continue;

    const params = new URLSearchParams({
      name: part,
      count: "10",
      language: "en",
      format: "json",
    });

    const response = await fetch(
      `${GEOCODING_URL}?${params.toString()}`,
      { next: { revalidate: 86400 } }
    );

    if (!response.ok) continue;

    const data: GeoResponse = await response.json();

    const results = data.results || [];

    // Prefer a result in India.
    const indianResult = results.find(
      (item) => item.country_code === "IN"
    );

    if (indianResult) return indianResult;
  }

  return null;
}

export async function GET(request: NextRequest) {
  await connection();

  try {
    const location = request.nextUrl.searchParams
      .get("location")
      ?.trim();

    if (!location) {
      return NextResponse.json(
        { error: "Please provide a village or district." },
        { status: 400 }
      );
    }

    const parts = location
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    // Try village first, then district, then state.
    const searchLocations = [
      parts.join(", "),
      parts.length >= 2
        ? parts.slice(1).join(", ")
        : "",
      parts.length >= 1
        ? parts[parts.length - 1]
        : "",
    ].filter(Boolean);

    const geoLocation = await findLocation(
      searchLocations
    );

    if (!geoLocation) {
      return NextResponse.json(
        {
          error:
            "Location not found. Please check your village, district and state in your profile.",
        },
        { status: 404 }
      );
    }

    const forecastParams = new URLSearchParams({
      latitude: String(geoLocation.latitude),
      longitude: String(geoLocation.longitude),

      current: [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "precipitation",
        "weather_code",
        "wind_speed_10m",
      ].join(","),

      daily: [
        "weather_code",
        "temperature_2m_max",
        "temperature_2m_min",
        "precipitation_sum",
        "precipitation_probability_max",
        "wind_speed_10m_max",
      ].join(","),

      forecast_days: "5",
      timezone: "auto",
    });

    const forecastResponse = await fetch(
      `${FORECAST_URL}?${forecastParams.toString()}`,
      { next: { revalidate: 1800 } }
    );

    if (!forecastResponse.ok) {
      throw new Error("Unable to retrieve weather forecast.");
    }

    const forecast = await forecastResponse.json();

    return NextResponse.json({
  location: {
    name: geoLocation.name,
    district: geoLocation.admin2 || "",
    state: geoLocation.admin1 || "",
    country: geoLocation.country || "India",
    latitude: geoLocation.latitude,
    longitude: geoLocation.longitude,
  },

  forecast: {
    current: forecast.current,
    daily: forecast.daily,
  },

  timezone: forecast.timezone,
  timezone_abbreviation:
    forecast.timezone_abbreviation,
  forecast_days: 5,
});
  } catch (error) {
    console.error("Weather API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong while fetching weather data.",
      },
      { status: 500 }
    );
  }
}
