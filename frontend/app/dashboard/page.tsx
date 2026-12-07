
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

interface FarmerProfile {
  full_name: string | null;
  phone: string | null;
  village: string | null;
  district: string | null;
  state: string | null;
  preferred_language: string | null;
}

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [profile, setProfile] = useState<FarmerProfile | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        if (!active) return;

        setEmail(user.email || "");

        const { data, error: profileError } = await supabase
          .from("profiles")
          .select(
            "full_name, phone, village, district, state, preferred_language"
          )
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) {
          throw new Error(profileError.message);
        }

        if (!active) return;

        setProfile(data as FarmerProfile | null);
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to load dashboard."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [router, supabase]);

  async function handleLogout() {
    setLoggingOut(true);
    setMessage("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="dashboard-loading">
        <h2>Loading AgriMitra...</h2>
        <p>Please wait.</p>
      </main>
    );
  }

  const farmerName = profile?.full_name || "Farmer";

  const navigationButton: React.CSSProperties = {
    background: "#176b36",
    color: "#ffffff",
    border: "none",
    padding: "11px 17px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: 600,
    marginTop: "12px",
  };

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="dashboard-logo">
          🌱 AgriMitra
        </div>

        <button
          className="logout-button"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? "Logging out..." : "Logout"}
        </button>
      </header>

      <section className="dashboard-welcome">
        <p className="dashboard-label">FARMER DASHBOARD</p>

        <h1>Welcome, {farmerName}! 🌾</h1>

        <p>
          Identify. Learn. Connect. Grow.
        </p>

        <p>
          Your smart agriculture journey starts here.
        </p>
      </section>

      {message && (
        <div className="dashboard-message">
          {message}
        </div>
      )}

      <div className="dashboard-content">
        <section className="profile-card">
          <div className="profile-avatar">
            👨‍🌾
          </div>

          <div>
            <h2>Farmer Profile</h2>

            <p>
              <strong>Name:</strong>{" "}
              {profile?.full_name || "Not provided"}
            </p>

            <p>
              <strong>Email:</strong>{" "}
              {email || "Not available"}
            </p>

            <p>
              <strong>Phone:</strong>{" "}
              {profile?.phone || "Not provided"}
            </p>

            <p>
              <strong>Village:</strong>{" "}
              {profile?.village || "Not provided"}
            </p>

            <p>
              <strong>District:</strong>{" "}
              {profile?.district || "Not provided"}
            </p>

            <p>
              <strong>State:</strong>{" "}
              {profile?.state || "Not provided"}
            </p>

            <p>
              <strong>Preferred Language:</strong>{" "}
              {profile?.preferred_language || "Not provided"}
            </p>
          </div>
        </section>

        <h2 className="services-heading">
          Explore AgriMitra Services 🌱
        </h2>

        <section className="dashboard-services">

          {/* CROP DOCTOR */}
          <article className="dashboard-service">
            <div style={{ fontSize: "36px" }}>🩺</div>

            <h3>AI CropDoctor</h3>

            <p>
              Upload crop images and receive preliminary AI-powered
              disease identification and farming recommendations.
            </p>

            <button
              style={navigationButton}
              onClick={() => router.push("/crop-doctor")}
            >
              Open CropDoctor →
            </button>
          </article>

          {/* DIAGNOSIS HISTORY */}
          <article className="dashboard-service">
            <div style={{ fontSize: "36px" }}>📋</div>

            <h3>Diagnosis History</h3>

            <p>
              View your previous crop diagnoses, check reports,
              and download diagnosis PDFs.
            </p>

            <button
              style={navigationButton}
              onClick={() => router.push("/diagnosis-history")}
            >
              View History →
            </button>
          </article>

          {/* AGRICONNECT */}
          <article className="dashboard-service">
            <div style={{ fontSize: "36px" }}>🌱</div>

            <h3>AgriConnect</h3>

            <p>
              Connect with farmers, share farming knowledge,
              upload crop images, ask questions, and grow together.
            </p>

            <button
              style={navigationButton}
              onClick={() => router.push("/community")}
            >
              Open AgriConnect →
            </button>
          </article>

          {/* FARMING KNOWLEDGE */}
          <article className="dashboard-service">
            <div style={{ fontSize: "36px" }}>📚</div>

            <h3>Farming Knowledge</h3>

            <p>
              Learn about crops, soil health, irrigation,
              fertilizers, pest management, and modern farming.
            </p>

            <span className="coming-soon">
              Coming Soon
            </span>
          </article>

        </section>
      </div>
    </main>
  );
}
