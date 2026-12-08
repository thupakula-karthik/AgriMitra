
"use client";

import { useCallback, useEffect, useState } from "react";
import type { CSSProperties } from "react";

interface MandiRecord {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  arrival_date: string;
  min_price: number;
  max_price: number;
  modal_price: number;
}

interface MandiResponse {
  records: MandiRecord[];
  total: number;
  count: number;
  updated_date: string | null;
  error?: string;
}

// Official Telangana district master list
const TELANGANA_DISTRICTS = [
  "Adilabad",
  "Bhadradri Kothagudem",
  "Hanumakonda",
  "Hyderabad",
  "Jagtial",
  "Jangaon",
  "Jayashankar Bhupalpally",
  "Jogulamba Gadwal",
  "Kamareddy",
  "Karimnagar",
  "Khammam",
  "Kumuram Bheem",
  "Mahabubabad",
  "Mahabubnagar",
  "Mancherial",
  "Medak",
  "Medchal-Malkajgiri",
  "Mulugu",
  "Nagarkurnool",
  "Nalgonda",
  "Narayanpet",
  "Nirmal",
  "Nizamabad",
  "Peddapalli",
  "Rajanna Sircilla",
  "Rangareddy",
  "Sangareddy",
  "Siddipet",
  "Suryapet",
  "Vikarabad",
  "Wanaparthy",
  "Warangal",
  "Yadadri Bhuvanagiri",
];

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

// Match official dropdown names with names used by mandi records
const DISTRICT_API_NAMES: Record<string, string> = {
  "Rajanna Sircilla": "Rajanna Siricilla",
  Rangareddy: "Ranga Reddy",
  "Kumuram Bheem": "Kumuram Bheem Asifabad",
};

export default function MandiPricesPage() {
  const [records, setRecords] = useState<MandiRecord[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);

  const [crop, setCrop] = useState("");
  const [state, setState] = useState("Telangana");
  const [district, setDistrict] = useState("");

  const [loading, setLoading] = useState(false);
  const [districtLoading, setDistrictLoading] = useState(false);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");
  const [total, setTotal] = useState(0);

  // Format government mandi price
  const formatPrice = (price: number) =>
    `₹${Number(price).toLocaleString("en-IN")}`;

  // Load mandi prices
  const loadPrices = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        limit: "100",
        offset: "0",
      });

      if (state.trim()) {
        params.set("state", state.trim());
      }

      if (district.trim()) {
        const apiDistrict =
          DISTRICT_API_NAMES[district.trim()] || district.trim();

        params.set("district", apiDistrict);
      }

      if (crop.trim()) {
        params.set("commodity", crop.trim());
      }

      const response = await fetch(
        `/api/mandi?${params.toString()}`,
        { cache: "no-store" }
      );

      const data: MandiResponse = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to load mandi prices."
        );
      }

      setRecords(data.records || []);
      setTotal(data.total || 0);
      setUpdated(data.updated_date || "");
    } catch (err) {
      setRecords([]);
      setTotal(0);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [state, district, crop]);

  // Load districts for selected state
  const loadDistricts = useCallback(async () => {
    setDistrict("");
    setDistricts([]);

    if (!state.trim()) {
      setDistrictLoading(false);
      return;
    }

    // Telangana uses its complete district master list.
    if (state.trim().toLowerCase() === "telangana") {
      setDistricts(TELANGANA_DISTRICTS);
      setDistrictLoading(false);
      return;
    }

    // Other states use the existing districts API.
    setDistrictLoading(true);

    try {
      const response = await fetch(
        `/api/mandi/districts?state=${encodeURIComponent(state)}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to load districts."
        );
      }

      setDistricts(
        Array.isArray(data.districts) ? data.districts : []
      );
    } catch (err) {
      console.error("District loading error:", err);
      setDistricts([]);
    } finally {
      setDistrictLoading(false);
    }
  }, [state]);

  // Refresh prices when filters change
  useEffect(() => {
    loadPrices();
  }, [loadPrices]);

  // Refresh districts when state changes
  useEffect(() => {
    loadDistricts();
  }, [loadDistricts]);

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <a href="/dashboard" style={styles.back}>
          ← Back to Dashboard
        </a>

        {/* Header */}
        <header style={styles.header}>
          <div style={styles.icon}>🌾</div>

          <div>
            <h1 style={styles.heading}>
              Mandi Market Prices
            </h1>

            <p style={styles.subtitle}>
              Daily crop prices from markets across India.
            </p>
          </div>
        </header>

        {/* Government Market Information */}
        <section style={styles.info}>
          <strong>📊 Government Market Data</strong>

          <p>
            Check daily minimum, maximum and modal prices
            from the official Government of India mandi dataset.
          </p>

          <div style={styles.unitNote}>
            <strong>💡 Understanding Price Units</strong>

            <p>
              1 Quintal = 100 kg
            </p>

            <p>
              Most mandi crop prices are reported in
              ₹/Quintal. However, certain commodities or
              varieties may use ₹/Number or another unit.
            </p>

            <p>
              AgriMitra displays the original government
              price values without changing them. Always
              verify the applicable commodity unit before
              making a selling decision.
            </p>
          </div>
        </section>

        {/* Filters */}
        <section style={styles.filters}>
          <h2 style={styles.sectionTitle}>
            Find Crop Prices
          </h2>

          <label style={styles.label}>
            Crop / Commodity
          </label>

          <input
            style={styles.input}
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
            placeholder="Example: Paddy, Tomato, Cotton"
          />

          <label style={styles.label}>
            State
          </label>

          <select
            style={styles.input}
            value={state}
            onChange={(e) => setState(e.target.value)}
          >
            <option value="">All States</option>

            {INDIAN_STATES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <label style={styles.label}>
            District
          </label>

          <select
            style={styles.input}
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            disabled={!state || districtLoading}
          >
            <option value="">
              {!state
                ? "Select a state first"
                : districtLoading
                  ? "Loading districts..."
                  : "All available districts"}
            </option>

            {districts.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          {state === "Telangana" && (
            <p style={styles.hint}>
              All 33 Telangana districts are available.
              Select a district only if you want to filter prices.
            </p>
          )}

          {districtLoading && (
            <p style={styles.hint}>
              Loading districts...
            </p>
          )}

          {!districtLoading &&
            state &&
            districts.length === 0 && (
              <p style={styles.warning}>
                No districts found for this state in the available
                mandi records.
              </p>
            )}

          <button
            style={styles.searchButton}
            onClick={loadPrices}
            disabled={loading}
          >
            {loading ? "Loading Prices..." : "🔍 Search Prices"}
          </button>
        </section>

        {/* Results */}
        <section style={styles.results}>
          <div style={styles.resultsHeader}>
            <h2 style={styles.sectionTitle}>
              Market Results
            </h2>

            <span style={styles.count}>
              {total.toLocaleString("en-IN")} records found
            </span>
          </div>

          {error && (
            <div style={styles.error}>
              <p>{error}</p>

              <button
                style={styles.retry}
                onClick={loadPrices}
              >
                Try Again
              </button>
            </div>
          )}

          {loading && (
            <p style={styles.message}>
              Fetching latest mandi prices...
            </p>
          )}

          {!loading && !error && records.length === 0 && (
            <div style={styles.message}>
              <h3>No market records found</h3>

              <p>
                {district
                  ? `No price updates are currently available for ${district}. Try another district or select All available districts.`
                  : "No matching mandi price records are currently available. Try another crop or state."}
              </p>
            </div>
          )}

          {!loading &&
            records.map((item, index) => (
              <article
                key={`${item.market}-${item.commodity}-${item.arrival_date}-${index}`}
                style={styles.card}
              >
                <div style={styles.cardTop}>
                  <div>
                    <h3 style={styles.cropName}>
                      {item.commodity}
                    </h3>

                    <p style={styles.market}>
                      📍 {item.market}
                    </p>

                    <p style={styles.location}>
                      {item.district}, {item.state}
                    </p>
                  </div>

                  <span style={styles.grade}>
                    {item.grade || "N/A"}
                  </span>
                </div>

                {/* Market Prices */}
                <div style={styles.priceGrid}>
                  <div style={styles.priceBox}>
                    <span style={styles.priceLabel}>
                      Minimum Price
                    </span>

                    <strong style={styles.price}>
                      {formatPrice(item.min_price)}
                    </strong>
                  </div>

                  <div style={styles.priceBox}>
                    <span style={styles.priceLabel}>
                      Maximum Price
                    </span>

                    <strong style={styles.price}>
                      {formatPrice(item.max_price)}
                    </strong>
                  </div>

                  <div style={styles.modalBox}>
                    <span style={styles.priceLabel}>
                      Modal Price
                    </span>

                    <strong style={styles.modalPrice}>
                      {formatPrice(item.modal_price)}
                    </strong>
                  </div>
                </div>

                {/* Price Unit Notice */}
                <p style={styles.cardUnit}>
                  Price values are shown in the source dataset's
                  reported unit. Most crop prices are per quintal
                  (100 kg); some commodities may use other units.
                </p>

                <div style={styles.cardFooter}>
                  <span>
                    Variety: {item.variety || "N/A"}
                  </span>

                  <span>
                    Arrival: {item.arrival_date || "N/A"}
                  </span>
                </div>
              </article>
            ))}

          <button
            style={styles.refreshButton}
            onClick={loadPrices}
            disabled={loading}
          >
            ↻ Refresh Market Prices
          </button>

          {updated && (
            <p style={styles.updated}>
              Dataset last updated: {updated}
            </p>
          )}
        </section>

        {/* Footer */}
        <footer style={styles.footer}>
          <p>
            Source: Government of India, data.gov.in / AGMARKNET.
          </p>

          <p>
            1 Quintal = 100 kg. Prices are displayed using
            the values and units reported by the source dataset.
            Verify the applicable unit and market date before
            making selling decisions.
          </p>
        </footer>
      </div>
    </main>
  );
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f3f7f1",
    padding: "28px 16px",
    color: "#203426",
  },

  container: {
    maxWidth: "950px",
    margin: "0 auto",
  },

  back: {
    display: "inline-block",
    color: "#26733d",
    textDecoration: "none",
    fontWeight: 700,
    marginBottom: "22px",
  },

  header: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    marginBottom: "24px",
  },

  icon: {
    fontSize: "42px",
    background: "#e0f1df",
    borderRadius: "16px",
    padding: "12px",
  },

  heading: {
    fontSize: "30px",
    margin: 0,
    fontWeight: 800,
  },

  subtitle: {
    color: "#68776c",
    margin: "7px 0 0",
  },

  info: {
    background: "#e4f4e5",
    padding: "18px",
    borderRadius: "14px",
    marginBottom: "22px",
    lineHeight: 1.6,
  },

  unitNote: {
    background: "#fff8e7",
    color: "#795b20",
    padding: "12px",
    borderRadius: "9px",
    marginTop: "12px",
    fontSize: "13px",
    lineHeight: 1.6,
  },

  filters: {
    background: "#ffffff",
    padding: "22px",
    borderRadius: "16px",
    marginBottom: "24px",
    boxShadow: "0 3px 15px rgba(0,0,0,0.04)",
  },

  sectionTitle: {
    fontSize: "21px",
    margin: "0 0 18px",
    fontWeight: 750,
  },

  label: {
    display: "block",
    fontWeight: 650,
    margin: "14px 0 7px",
  },

  input: {
    width: "100%",
    padding: "13px",
    border: "1px solid #dce5dc",
    borderRadius: "9px",
    fontSize: "15px",
    boxSizing: "border-box",
    outlineColor: "#32804b",
    background: "#ffffff",
  },

  hint: {
    color: "#66776a",
    fontSize: "13px",
  },

  warning: {
    color: "#a36b22",
    fontSize: "13px",
  },

  searchButton: {
    width: "100%",
    background: "#26733d",
    color: "#ffffff",
    padding: "14px",
    border: "none",
    borderRadius: "9px",
    marginTop: "20px",
    fontWeight: 750,
    fontSize: "15px",
    cursor: "pointer",
  },

  results: {
    marginTop: "25px",
  },

  resultsHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
  },

  count: {
    color: "#617466",
    fontSize: "14px",
  },

  card: {
    background: "#ffffff",
    borderRadius: "15px",
    padding: "19px",
    marginBottom: "15px",
    boxShadow: "0 3px 14px rgba(0,0,0,0.04)",
  },

  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
  },

  cropName: {
    fontSize: "20px",
    margin: "0 0 7px",
    color: "#235d35",
  },

  market: {
    margin: "0 0 4px",
    fontWeight: 650,
  },

  location: {
    margin: 0,
    color: "#738076",
    fontSize: "13px",
  },

  grade: {
    background: "#edf5eb",
    color: "#397344",
    padding: "6px 10px",
    borderRadius: "20px",
    height: "fit-content",
    fontSize: "12px",
  },

  priceGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))",
    gap: "10px",
    marginTop: "20px",
  },

  priceBox: {
    background: "#f4f7f4",
    padding: "13px",
    borderRadius: "10px",
  },

  modalBox: {
    background: "#e5f4e6",
    padding: "13px",
    borderRadius: "10px",
  },

  priceLabel: {
    display: "block",
    fontSize: "12px",
    color: "#68776c",
    marginBottom: "7px",
  },

  price: {
    fontSize: "18px",
    color: "#354b3b",
  },

  modalPrice: {
    fontSize: "18px",
    color: "#26733d",
  },

  cardUnit: {
    background: "#f7f9f5",
    color: "#68776c",
    padding: "9px 11px",
    borderRadius: "8px",
    fontSize: "12px",
    lineHeight: 1.5,
    marginTop: "13px",
    marginBottom: 0,
  },

  cardFooter: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "8px",
    borderTop: "1px solid #edf0ed",
    paddingTop: "13px",
    marginTop: "17px",
    fontSize: "13px",
    color: "#69776c",
  },

  message: {
    background: "#ffffff",
    padding: "20px",
    borderRadius: "12px",
    color: "#66736a",
  },

  error: {
    background: "#fff0ed",
    color: "#a32c20",
    padding: "16px",
    borderRadius: "10px",
  },

  retry: {
    display: "block",
    marginTop: "10px",
    padding: "8px 14px",
    cursor: "pointer",
  },

  refreshButton: {
    width: "100%",
    padding: "13px",
    background: "#ffffff",
    border: "1px solid #cbdccb",
    borderRadius: "10px",
    color: "#26733d",
    fontWeight: 700,
    cursor: "pointer",
  },

  updated: {
    fontSize: "12px",
    color: "#748076",
    textAlign: "center",
    marginTop: "15px",
  },

  footer: {
    color: "#758077",
    fontSize: "12px",
    textAlign: "center",
    lineHeight: 1.6,
    marginTop: "30px",
  },
};
