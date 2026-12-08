import { connection, NextResponse, type NextRequest } from "next/server";

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";

export async function GET(request: NextRequest) {
  await connection();

  try {
    const params = request.nextUrl.searchParams;
    const latitudeParam = params.get("latitude");
    const longitudeParam = params.get("longitude");
    const location = params.get("location")?.trim();

    let latitude: number;
    let longitude: number;
    let locationInfo = {
      name: "Saved location",
      district: "",
      state: "",
      country: "India",
    };

    // Use browser coordinates when supplied.
    if (latitudeParam !== null && longitudeParam !== null) {
      latitude = Number(latitudeParam);
      longitude = Number(longitudeParam);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        return NextResponse.json(
          { error: "Invalid location coordinates." },
          { status: 400 }
        );
      }

      locationInfo.name = "Your live location";
    } else {
      if (!location) {
        return NextResponse.json(
          { error: "Please provide your location." },
          { status: 400 }
        );
      }

      const parts = location.split(",").map((part) => part.trim());
      const searches = [
        parts.join(", "),
        parts.length >= 2 ? parts.slice(-2).join(", ") : "",
        parts.length >= 1 ? parts[parts.length - 1] : "",
      ].filter(Boolean);

      let found: {
        latitude: number;
        longitude: number;
        name?: string;
        admin1?: string;
        country?: string;
      } | null = null;

      for (const search of [...new Set(searches)]) {
        const geoUrl = new URL(GEOCODING_URL);
        geoUrl.searchParams.set("name", search);
        geoUrl.searchParams.set("count", "10");
        geoUrl.searchParams.set("language", "en");
        geoUrl.searchParams.set("format", "json");

        const geoResponse = await fetch(geoUrl, {
          next: { revalidate: 86400 },
        });

        if (!geoResponse.ok) continue;

        const geoData = await geoResponse.json();
        const results = geoData.results || [];

        found =
          results.find(
            (item: { country_code?: string }) =>
              item.country_code === "IN"
          ) || results[0] || null;

        if (found) break;
      }

      if (!found) {
        return NextResponse.json(
          { error: "Could not find the saved location. Check your profile." },
          { status: 404 }
        );
      }

      latitude = found.latitude;
      longitude = found.longitude;

      locationInfo = {
        name: found.name || parts[0] || "Saved location",
        district: found.admin1 || parts[1] || "",
        state: parts.length >= 2 ? parts[parts.length - 1] : "",
        country: found.country || "India",
      };
    }

    const forecastUrl = new URL(FORECAST_URL);

    forecastUrl.searchParams.set("latitude", String(latitude));
    forecastUrl.searchParams.set("longitude", String(longitude));
    forecastUrl.searchParams.set(
      "current",
      [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "precipitation",
        "weather_code",
        "wind_speed_10m",
      ].join(",")
    );
    forecastUrl.searchParams.set(
      "daily",
      [
        "weather_code",
        "temperature_2m_max",
        "temperature_2m_min",
        "precipitation_sum",
        "precipitation_probability_max",
        "wind_speed_10m_max",
      ].join(",")
    );
    forecastUrl.searchParams.set("forecast_days", "5");
    forecastUrl.searchParams.set("timezone", "auto");

    const forecastResponse = await fetch(forecastUrl, {
      next: { revalidate: 1800 },
    });

    if (!forecastResponse.ok) {
      throw new Error("Weather provider is temporarily unavailable.");
    }

    const forecast = await forecastResponse.json();

    return NextResponse.json(
      {
        location: locationInfo,
        forecast: {
          current: forecast.current,
          daily: forecast.daily,
          current_units: forecast.current_units,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load weather.",
      },
      { status: 500 }
    );
  }
}