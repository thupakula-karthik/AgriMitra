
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

interface CommunityNotification {
  id: string;
  notification_type: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface WeatherData {
  location: {
    name: string;
    district: string;
    state: string;
    country: string;
  };
  forecast: {
    current: {
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      precipitation: number;
      weather_code: number;
      wind_speed_10m: number;
    };
    daily: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      precipitation_sum: number[];
      precipitation_probability_max: number[];
      wind_speed_10m_max: number[];
    };
  };
}

type Language = "en" | "te";

const words = {
  en: {
    welcome: "Welcome",
    profile: "Farmer Profile",
    notifications: "Notifications",
    edit: "Edit Profile",
    save: "Save",
    cancel: "Cancel",
    name: "Name",
    phone: "Phone",
    village: "Village",
    district: "District",
    state: "State",
    language: "Language",
    english: "English",
    telugu: "Telugu",
    noNotifications: "No notifications yet.",
    markRead: "Tap to mark as read",
    read: "Read",
    viewCommunity: "Open AgriConnect",
    weather: "Local Weather",
    feelsLike: "Feels like",
    humidity: "Humidity",
    rain: "Rain",
    wind: "Wind",
    forecast: "5-day forecast",
    refresh: "Refresh",
    loadingWeather: "Getting weather...",
    weatherError: "Weather unavailable. Please try again.",
    live: "Live location",
    saved: "Profile location",
    services: "AgriMitra Services",
    crop: "AI CropDoctor",
    history: "Diagnosis History",
    mandi: "Mandi Prices",
    community: "AgriConnect",
    knowledge: "Farming Knowledge",
    soon: "Coming soon",
    logout: "Logout",
    home: "Home",
    market: "Market",
    savedMessage: "Profile updated successfully.",
  },
  te: {
    welcome: "స్వాగతం",
    profile: "రైతు ప్రొఫైల్",
    notifications: "నోటిఫికేషన్లు",
    edit: "ప్రొఫైల్ సవరించండి",
    save: "సేవ్",
    cancel: "రద్దు",
    name: "పేరు",
    phone: "ఫోన్",
    village: "గ్రామం",
    district: "జిల్లా",
    state: "రాష్ట్రం",
    language: "భాష",
    english: "ఆంగ్లం",
    telugu: "తెలుగు",
    noNotifications: "నోటిఫికేషన్లు లేవు.",
    markRead: "చదివినట్లు గుర్తించండి",
    read: "చదివారు",
    viewCommunity: "AgriConnect తెరవండి",
    weather: "స్థానిక వాతావరణం",
    feelsLike: "అనుభూతి",
    humidity: "తేమ",
    rain: "వర్షం",
    wind: "గాలి",
    forecast: "5 రోజుల సూచన",
    refresh: "నవీకరించండి",
    loadingWeather: "వాతావరణం పొందుతున్నాము...",
    weatherError: "వాతావరణ సమాచారం అందుబాటులో లేదు.",
    live: "ప్రస్తుత స్థానం",
    saved: "ప్రొఫైల్ స్థానం",
    services: "AgriMitra సేవలు",
    crop: "AI పంట వైద్యుడు",
    history: "నిర్ధారణ చరిత్ర",
    mandi: "మార్కెట్ ధరలు",
    community: "AgriConnect",
    knowledge: "వ్యవసాయ విజ్ఞానం",
    soon: "త్వరలో",
    logout: "లాగ్ అవుట్",
    home: "హోమ్",
    market: "మార్కెట్",
    savedMessage: "ప్రొఫైల్ నవీకరించబడింది.",
  },
};

function weatherIcon(code: number) {
  if (code === 0) return "☀️";
  if (code <= 2) return "🌤️";
  if (code === 3) return "☁️";
  if ([45, 48].includes(code)) return "🌫️";
  if ([51, 53, 55, 56, 57].includes(code)) return "🌦️";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "🌧️";
  if ([71, 73, 75, 77].includes(code)) return "❄️";
  if ([95, 96, 99].includes(code)) return "⛈️";
  return "🌤️";
}

function weatherText(code: number, language: Language) {
  const english: Record<number, string> = {
    0: "Clear",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Cloudy",
    45: "Fog",
    48: "Fog",
    51: "Drizzle",
    53: "Drizzle",
    55: "Drizzle",
    61: "Rain",
    63: "Rain",
    65: "Heavy rain",
    80: "Showers",
    81: "Showers",
    82: "Heavy showers",
    95: "Thunderstorm",
    96: "Thunderstorm",
    99: "Thunderstorm",
  };

  const telugu: Record<number, string> = {
    0: "ఆకాశం నిర్మలంగా ఉంది",
    1: "దాదాపు నిర్మలం",
    2: "పాక్షికంగా మేఘావృతం",
    3: "మేఘావృతం",
    45: "పొగమంచు",
    48: "పొగమంచు",
    51: "చినుకులు",
    53: "చినుకులు",
    55: "చినుకులు",
    61: "వర్షం",
    63: "వర్షం",
    65: "భారీ వర్షం",
    80: "జల్లులు",
    81: "జల్లులు",
    82: "భారీ జల్లులు",
    95: "ఉరుములతో కూడిన వర్షం",
    96: "ఉరుములతో కూడిన వర్షం",
    99: "ఉరుములతో కూడిన వర్షం",
  };

  return (language === "te" ? telugu : english)[code] || "Weather";
}

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<FarmerProfile | null>(null);

  const [editForm, setEditForm] = useState<FarmerProfile>({
    full_name: "",
    phone: "",
    village: "",
    district: "",
    state: "",
    preferred_language: "en",
  });

  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [language, setLanguage] = useState<Language>("en");

  const [notifications, setNotifications] = useState<
    CommunityNotification[]
  >([]);
  const [notificationLoading, setNotificationLoading] = useState(true);
  const [notificationMessage, setNotificationMessage] = useState("");
  const [updatingNotification, setUpdatingNotification] = useState<
    string | null
  >(null);

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [weatherRefresh, setWeatherRefresh] = useState(0);

  const [liveCoordinates, setLiveCoordinates] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  const [usingLiveLocation, setUsingLiveLocation] = useState(false);

  const t = words[language];

  const savedLocation = [
    profile?.village,
    profile?.district,
    profile?.state,
  ]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");

  // Load profile and notifications.
  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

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

        setUserId(user.id);
        setEmail(user.email || "");

        const { data, error } = await supabase
          .from("profiles")
          .select(
            "full_name, phone, village, district, state, preferred_language"
          )
          .eq("id", user.id)
          .maybeSingle();

        if (error) throw error;

        const loadedProfile: FarmerProfile = {
          full_name: data?.full_name || "",
          phone: data?.phone || "",
          village: data?.village || "",
          district: data?.district || "",
          state: data?.state || "",
          preferred_language: data?.preferred_language || "en",
        };

        if (!active) return;

        setProfile(loadedProfile);
        setEditForm(loadedProfile);
        setLanguage(
          loadedProfile.preferred_language === "te" ? "te" : "en"
        );

        const loadNotifications = async () => {
          const { data: rows, error: notificationError } = await supabase
            .from("community_notifications")
            .select("*")
            .eq("recipient_id", user.id)
            .order("created_at", { ascending: false })
            .limit(5);

          if (!active) return;

          if (notificationError) {
            setNotificationMessage(notificationError.message);
          } else {
            setNotifications((rows || []) as CommunityNotification[]);
            setNotificationMessage("");
          }

          setNotificationLoading(false);
        };

        await loadNotifications();

        if (!active) return;

        channel = supabase
          .channel("dashboard-notifications")
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "community_notifications",
              filter: `recipient_id=eq.${user.id}`,
            },
            loadNotifications
          )
          .subscribe();
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error ? error.message : "Unable to load dashboard."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [router, supabase]);

  // Ask for browser location once.
  // If permission is denied, saved profile location is used.
  useEffect(() => {
    if (loading || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLiveCoordinates({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setUsingLiveLocation(true);
      },
      () => {
        setLiveCoordinates(null);
        setUsingLiveLocation(false);
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 15 * 60 * 1000,
      }
    );
  }, [loading]);

  // Load weather using live coordinates first,
  // otherwise saved profile location.
  useEffect(() => {
    if (loading) return;

    let active = true;

    async function loadWeather() {
      if (!liveCoordinates && !savedLocation) {
        setWeather(null);
        setWeatherError("Add your village, district and state in your profile.");
        return;
      }

      setWeatherLoading(true);
      setWeatherError("");

      try {
        const query = liveCoordinates
          ? `latitude=${liveCoordinates.latitude}&longitude=${liveCoordinates.longitude}`
          : `location=${encodeURIComponent(savedLocation)}`;

        const response = await fetch(`/api/weather?${query}`, {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || t.weatherError);
        }

        if (active) setWeather(result as WeatherData);
      } catch (error) {
        if (active) {
          setWeatherError(
            error instanceof Error ? error.message : t.weatherError
          );
        }
      } finally {
        if (active) setWeatherLoading(false);
      }
    }

    loadWeather();

    return () => {
      active = false;
    };
  }, [
    loading,
    savedLocation,
    liveCoordinates,
    weatherRefresh,
    t.weatherError,
  ]);

  // Refresh weather automatically every 30 minutes.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setWeatherRefresh((value) => value + 1);
    }, 30 * 60 * 1000);

    return () => window.clearInterval(timer);
  }, []);

  async function saveProfile() {
    if (!userId) return;

    setSaving(true);
    setMessage("");

    const updated: FarmerProfile = {
      ...editForm,
      preferred_language: language,
    };

    const { error } = await supabase
      .from("profiles")
      .update(updated)
      .eq("id", userId);

    if (error) {
      setMessage("Profile update failed: " + error.message);
    } else {
      setProfile(updated);
      setEditForm(updated);
      setEditing(false);
      setMessage(t.savedMessage);
    }

    setSaving(false);
  }

  function cancelEdit() {
    if (profile) setEditForm(profile);
    setLanguage(profile?.preferred_language === "te" ? "te" : "en");
    setEditing(false);
  }

  async function logout() {
    setLoggingOut(true);
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  async function markRead(item: CommunityNotification) {
    if (item.is_read || updatingNotification) return;

    setUpdatingNotification(item.id);

    const { error } = await supabase
      .from("community_notifications")
      .update({ is_read: true })
      .eq("id", item.id)
      .eq("recipient_id", userId);

    if (error) {
      setNotificationMessage(error.message);
    } else {
      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === item.id
            ? { ...notification, is_read: true }
            : notification
        )
      );
    }

    setUpdatingNotification(null);
  }

  function goToProfile() {
    setProfileOpen(true);
    document.getElementById("farmer-profile")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="loading-logo">🌱 AgriMitra</div>
        <p>Loading your dashboard...</p>
      </main>
    );
  }

  const farmerName = profile?.full_name || "Farmer";
  const unreadCount = notifications.filter((item) => !item.is_read).length;
  const current = weather?.forecast.current;
  const daily = weather?.forecast.daily;

  const profileInput = (
    label: string,
    key: keyof FarmerProfile
  ) => (
    <label className="field">
      <span>{label}</span>
      <input
        value={editForm[key] || ""}
        onChange={(event) =>
          setEditForm((previous) => ({
            ...previous,
            [key]: event.target.value,
          }))
        }
      />
    </label>
  );

  return (
    <main className="dashboard">
      <header className="topbar">
        <button className="brand" onClick={() => router.push("/dashboard")}>
          🌱 <span>AgriMitra</span>
        </button>

        <div className="topbar-right">
          <span className="user-greeting">👨‍🌾 {farmerName}</span>
          <button className="logout" onClick={logout} disabled={loggingOut}>
            {loggingOut ? "..." : t.logout}
          </button>
        </div>
      </header>

      <div className="page-content" id="home">
        <section className="welcome-card">
          <div>
            <span className="welcome-label">FARMER DASHBOARD</span>
            <h1>
              {t.welcome}, {farmerName}! 🌾
            </h1>
            <p>Identify. Learn. Connect. Grow.</p>
          </div>
          <span className="welcome-plant">🌿</span>
        </section>

        {message && (
          <div className="message">
            {message}
            <button onClick={() => setMessage("")}>×</button>
          </div>
        )}

        {/* Compact weather card */}
        <section className="weather-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow">🌦️ AGRIMITRA WEATHER</span>
              <h2>{t.weather}</h2>
            </div>

            <button
              className="refresh-button"
              onClick={() => setWeatherRefresh((value) => value + 1)}
              disabled={weatherLoading}
              title={t.refresh}
            >
              {weatherLoading ? "⏳" : "↻"}
            </button>
          </div>

          <div className="weather-location">
            📍{" "}
            {usingLiveLocation && liveCoordinates
              ? t.live
              : weather?.location.name || t.saved}
          </div>

          {weatherLoading && !weather ? (
            <p className="weather-message">{t.loadingWeather}</p>
          ) : weatherError && !weather ? (
            <div className="weather-message weather-error">
              {weatherError}
              {!savedLocation && (
                <button onClick={goToProfile}>{t.edit}</button>
              )}
            </div>
          ) : current && daily ? (
            <>
              <div className="weather-main">
                <div className="weather-now">
                  <span className="weather-icon">
                    {weatherIcon(current.weather_code)}
                  </span>
                  <div>
                    <strong className="temperature">
                      {Math.round(current.temperature_2m)}°
                    </strong>
                    <div className="weather-condition">
                      {weatherText(current.weather_code, language)}
                    </div>
                    <small>
                      {t.feelsLike} {Math.round(current.apparent_temperature)}°
                    </small>
                  </div>
                </div>

                <div className="weather-stats">
                  <div>
                    <span>💧</span>
                    <small>{t.humidity}</small>
                    <strong>{current.relative_humidity_2m}%</strong>
                  </div>
                  <div>
                    <span>🌧️</span>
                    <small>{t.rain}</small>
                    <strong>{current.precipitation} mm</strong>
                  </div>
                  <div>
                    <span>💨</span>
                    <small>{t.wind}</small>
                    <strong>{current.wind_speed_10m} km/h</strong>
                  </div>
                </div>
              </div>

              <div className="forecast-heading">{t.forecast}</div>
              <div className="forecast-row">
                {daily.time.map((day, index) => (
                  <div className="forecast-item" key={day}>
                    <small>
                      {index === 0
                        ? language === "te"
                          ? "ఈరోజు"
                          : "Today"
                        : new Date(`${day}T12:00:00`).toLocaleDateString(
                            language === "te" ? "te-IN" : "en-IN",
                            { weekday: "short" }
                          )}
                    </small>
                    <span>{weatherIcon(daily.weather_code[index])}</span>
                    <strong>
                      {Math.round(daily.temperature_2m_max[index])}°
                    </strong>
                    <small className="low-temp">
                      {Math.round(daily.temperature_2m_min[index])}°
                    </small>
                    <small>
                      🌧️ {daily.precipitation_probability_max[index] ?? 0}%
                    </small>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="weather-message">{t.weatherError}</p>
          )}

          <p className="weather-note">
            Weather information is general guidance. Follow local official advisories.
          </p>
        </section>

        {/* Dashboard service shortcuts */}
        <section className="services-section" id="services">
          <div className="section-title-row">
            <h2>{t.services}</h2>
          </div>

          <div className="service-grid">
            <button
              className="service-tile"
              onClick={() => router.push("/crop-doctor")}
            >
              <span className="tile-icon crop-icon">🩺</span>
              <strong>{t.crop}</strong>
              <small>Crop health and AI diagnosis</small>
            </button>

            <button
              className="service-tile"
              onClick={() => router.push("/mandi-prices")}
            >
              <span className="tile-icon market-icon">📊</span>
              <strong>{t.mandi}</strong>
              <small>Daily crop market rates</small>
            </button>

            <button
              className="service-tile"
              onClick={() => router.push("/community")}
            >
              <span className="tile-icon community-icon">🌱</span>
              <strong>{t.community}</strong>
              <small>Connect with farmers</small>
            </button>

            <button
              className="service-tile"
              onClick={() => router.push("/diagnosis-history")}
            >
              <span className="tile-icon history-icon">📋</span>
              <strong>{t.history}</strong>
              <small>Previous diagnosis reports</small>
            </button>

            {/* My Farms */}
            <button
              className="service-tile"
              onClick={() => router.push("/my-farms")}
              aria-label="Open My Farms"
            >
              <span className="tile-icon field-icon">🗺️</span>
              <strong>My Farms</strong>
              <small>Manage farms, map fields and track crops</small>
            </button>

            {/* Crop Calendar */}
            <button
              className="service-tile"
              onClick={() => router.push("/crop-calendar")}
              aria-label="Open Crop Calendar"
            >
              <span className="tile-icon calendar-icon">📅</span>
              <strong>Crop Calendar</strong>
              <small>Track sowing, harvest and farm activities</small>
            </button>

            <div className="service-tile disabled-tile">
              <span className="tile-icon knowledge-icon">📚</span>
              <strong>{t.knowledge}</strong>
              <small>{t.soon}</small>
            </div>
          </div>
        </section>

        {/* Profile and notifications */}
        <section className="account-grid">
          <div className="account-card" id="farmer-profile">
            <button
              className="accordion-heading"
              onClick={() => setProfileOpen((value) => !value)}
              aria-expanded={profileOpen}
            >
              <span>👨‍🌾 {t.profile}</span>
              <span>{profileOpen ? "−" : "+"}</span>
            </button>

            {profileOpen && (
              <div className="account-body">
                {editing ? (
                  <>
                    {profileInput(t.name, "full_name")}
                    <label className="field">
                      <span>Email</span>
                      <input value={email} disabled />
                    </label>
                    {profileInput(t.phone, "phone")}
                    {profileInput(t.village, "village")}
                    {profileInput(t.district, "district")}
                    {profileInput(t.state, "state")}

                    <label className="field">
                      <span>{t.language}</span>
                      <select
                        value={language}
                        onChange={(event) => {
                          const selected = event.target.value as Language;
                          setLanguage(selected);
                          setEditForm((previous) => ({
                            ...previous,
                            preferred_language: selected,
                          }));
                        }}
                      >
                        <option value="en">{t.english}</option>
                        <option value="te">{t.telugu}</option>
                      </select>
                    </label>

                    <div className="profile-actions">
                      <button
                        className="primary-button"
                        onClick={saveProfile}
                        disabled={saving}
                      >
                        {saving ? "Saving..." : t.save}
                      </button>
                      <button
                        className="secondary-button"
                        onClick={cancelEdit}
                        disabled={saving}
                      >
                        {t.cancel}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p><strong>{t.name}:</strong> {profile?.full_name || "—"}</p>
                    <p><strong>Email:</strong> {email || "—"}</p>
                    <p><strong>{t.phone}:</strong> {profile?.phone || "—"}</p>
                    <p><strong>{t.village}:</strong> {profile?.village || "—"}</p>
                    <p><strong>{t.district}:</strong> {profile?.district || "—"}</p>
                    <p><strong>{t.state}:</strong> {profile?.state || "—"}</p>
                    <button
                      className="primary-button"
                      onClick={() => setEditing(true)}
                    >
                      ✏️ {t.edit}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="account-card" id="notifications">
            <div className="notification-title">
              <h3>🔔 {t.notifications}</h3>
              {unreadCount > 0 && <span>{unreadCount} new</span>}
            </div>

            {notificationLoading ? (
              <p className="muted">Loading...</p>
            ) : notificationMessage ? (
              <p className="error-text">{notificationMessage}</p>
            ) : notifications.length === 0 ? (
              <p className="muted">{t.noNotifications}</p>
            ) : (
              <div className="notification-list">
                {notifications.map((item) => (
                  <button
                    key={item.id}
                    className={`notification-item ${item.is_read ? "is-read" : ""}`}
                    onClick={() => markRead(item)}
                    disabled={updatingNotification === item.id}
                  >
                    <span>
                      {item.notification_type === "like"
                        ? "❤️"
                        : item.notification_type === "comment"
                          ? "💬"
                          : "🔔"}
                    </span>
                    <span className="notification-copy">
                      <strong>{item.message}</strong>
                      <small>
                        {new Date(item.created_at).toLocaleString("en-IN")}
                      </small>
                      <small>
                        {item.is_read ? t.read : t.markRead}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              className="community-link"
              onClick={() => router.push("/community")}
            >
              {t.viewCommunity} →
            </button>
          </div>
        </section>
      </div>

      {/* Fixed bottom navigation */}
      <nav className="bottom-nav" aria-label="Main navigation">
        <button
          className="nav-item active"
          onClick={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <span>🏠</span>
          <small>{t.home}</small>
        </button>

        <button
          className="nav-item"
          onClick={() => router.push("/crop-doctor")}
        >
          <span>🩺</span>
          <small>CropDoctor</small>
        </button>

        <button
          className="nav-item"
          onClick={() => router.push("/mandi-prices")}
        >
          <span>📊</span>
          <small>{t.market}</small>
        </button>

        <button
          className="nav-item"
          onClick={() => router.push("/community")}
        >
          <span>🌱</span>
          <small>Community</small>
        </button>

        <button className="nav-item" onClick={goToProfile}>
          <span>👤</span>
          <small>{t.profile}</small>
        </button>
      </nav>

      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .dashboard {
          min-height: 100vh;
          padding-bottom: 82px;
          background: #f4f7f4;
          color: #263b2b;
        }

        .topbar {
          height: 60px;
          padding: 0 5%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #fff;
          border-bottom: 1px solid #e5ebe5;
          position: sticky;
          top: 0;
          z-index: 20;
        }

        .brand {
          border: 0;
          background: transparent;
          color: #176b36;
          font-size: 21px;
          font-weight: 800;
          cursor: pointer;
        }

        .topbar-right {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .user-greeting {
          font-size: 13px;
          color: #526456;
        }

        .logout,
        .primary-button {
          border: 0;
          border-radius: 8px;
          padding: 9px 14px;
          background: #176b36;
          color: white;
          font-weight: 650;
          cursor: pointer;
        }

        .page-content {
          max-width: 1120px;
          margin: 0 auto;
          padding: 18px 22px;
        }

        .welcome-card {
          min-height: 105px;
          padding: 16px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: linear-gradient(110deg, #e5f4e8, #f7fbf7);
          border: 1px solid #d9eadc;
          border-radius: 13px;
        }

        .welcome-label,
        .eyebrow {
          color: #39824d;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .welcome-card h1 {
          margin: 5px 0;
          color: #176b36;
          font-size: 23px;
        }

        .welcome-card p {
          margin: 0;
          color: #637568;
          font-size: 13px;
        }

        .welcome-plant {
          font-size: 40px;
        }

        .message {
          display: flex;
          justify-content: space-between;
          margin-top: 10px;
          padding: 10px 13px;
          border-radius: 8px;
          background: #e4f4e7;
          color: #176b36;
          font-size: 13px;
        }

        .message button {
          border: 0;
          background: transparent;
          font-size: 18px;
          cursor: pointer;
        }

        .weather-card,
        .account-card {
          background: #fff;
          border: 1px solid #e1e9e2;
          border-radius: 13px;
          box-shadow: 0 2px 8px rgba(20, 60, 30, 0.035);
        }

        .weather-card {
          margin-top: 14px;
          padding: 15px 17px;
        }

        .section-heading,
        .section-title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .section-heading h2,
        .section-title-row h2 {
          margin: 3px 0 0;
          color: #176b36;
          font-size: 18px;
        }

        .refresh-button {
          width: 34px;
          height: 34px;
          border: 1px solid #dce9de;
          border-radius: 8px;
          background: #f2f8f3;
          color: #176b36;
          font-size: 20px;
          cursor: pointer;
        }

        .refresh-button:disabled {
          opacity: 0.5;
          cursor: wait;
        }

        .weather-location {
          margin: 7px 0;
          color: #718075;
          font-size: 11px;
        }

        .weather-main {
          display: grid;
          grid-template-columns: 1fr 1.2fr;
          align-items: center;
          gap: 16px;
          padding: 11px 0;
        }

        .weather-now {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .weather-icon {
          font-size: 43px;
        }

        .temperature {
          display: block;
          color: #176b36;
          font-size: 34px;
          line-height: 1;
        }

        .weather-condition {
          margin: 4px 0;
          font-size: 12px;
          font-weight: 650;
        }

        .weather-now small {
          color: #7a877d;
          font-size: 10px;
        }

        .weather-stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 7px;
        }

        .weather-stats div {
          display: grid;
          justify-items: center;
          gap: 3px;
          padding: 9px 4px;
          border-radius: 9px;
          background: #f4f9f5;
        }

        .weather-stats span {
          font-size: 17px;
        }

        .weather-stats small {
          color: #718075;
          font-size: 10px;
        }

        .weather-stats strong {
          font-size: 11px;
          color: #263b2b;
        }

        .forecast-heading {
          margin: 7px 0;
          color: #176b36;
          font-size: 12px;
          font-weight: 750;
        }

        .forecast-row {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 7px;
        }

        .forecast-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          padding: 8px 3px;
          border: 1px solid #edf1ed;
          border-radius: 8px;
          background: #fbfdfb;
        }

        .forecast-item > small {
          color: #738076;
          font-size: 10px;
        }

        .forecast-item > span {
          font-size: 20px;
        }

        .forecast-item strong {
          color: #263b2b;
          font-size: 12px;
        }

        .forecast-item .low-temp {
          color: #89948c;
        }

        .weather-note {
          margin: 8px 0 0;
          color: #89948c;
          font-size: 9px;
        }

        .weather-message {
          padding: 13px;
          color: #68766b;
          font-size: 12px;
        }

        .weather-error {
          color: #a13d2d;
        }

        .weather-error button {
          display: block;
          margin-top: 7px;
          padding: 7px 10px;
          border: 0;
          border-radius: 6px;
          background: #176b36;
          color: white;
          cursor: pointer;
        }

        .services-section {
          margin-top: 18px;
        }

        .section-title-row h2 {
          margin-bottom: 10px;
        }

        .service-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 10px;
        }

        .service-tile {
          min-width: 0;
          min-height: 125px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 12px 7px;
          border: 1px solid #e1e9e2;
          border-radius: 11px;
          background: white;
          color: #263b2b;
          text-align: center;
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.15s;
        }

        .service-tile:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(20, 60, 30, 0.08);
        }

        .tile-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border-radius: 12px;
          font-size: 23px;
        }

        .crop-icon {
          background: #e7f4e9;
        }

        .market-icon {
          background: #e8f1fb;
        }

        .community-icon {
          background: #e9f5ed;
        }

        .history-icon {
          background: #f1edfb;
        }

        .field-icon {
          background: #e5f4e8;
        }

        .calendar-icon {
          background: #fff2df;
        }

        .knowledge-icon {
          background: #fff4e5;
        }

        .service-tile strong {
          color: #176b36;
          font-size: 12px;
        }

        .service-tile small {
          color: #7a877d;
          font-size: 10px;
          line-height: 1.3;
        }

        .disabled-tile {
          cursor: default;
          opacity: 0.75;
        }

        .account-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-top: 15px;
          scroll-margin-top: 75px;
        }

        .account-card {
          min-width: 0;
          padding: 13px;
          scroll-margin-top: 75px;
        }

        .accordion-heading {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 3px 0;
          border: 0;
          background: transparent;
          color: #176b36;
          font-size: 14px;
          font-weight: 750;
          cursor: pointer;
        }

        .account-body {
          margin-top: 12px;
        }

        .account-body p {
          margin: 8px 0;
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .field {
          display: block;
          margin-bottom: 9px;
          color: #526456;
          font-size: 11px;
        }

        .field input,
        .field select {
          width: 100%;
          margin-top: 4px;
          padding: 8px;
          border: 1px solid #d8e1d9;
          border-radius: 7px;
          background: #fff;
          color: #263b2b;
        }

        .field input:disabled {
          background: #f2f4f2;
        }

        .profile-actions {
          display: flex;
          gap: 7px;
        }

        .secondary-button {
          padding: 8px 12px;
          border: 0;
          border-radius: 7px;
          background: #edf1ed;
          color: #263b2b;
          cursor: pointer;
        }

        .notification-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .notification-title h3 {
          margin: 0;
          color: #176b36;
          font-size: 14px;
        }

        .notification-title > span {
          padding: 4px 7px;
          border-radius: 20px;
          background: #e5f5e9;
          color: #176b36;
          font-size: 10px;
          font-weight: 700;
        }

        .notification-list {
          display: flex;
          flex-direction: column;
          gap: 6px;
          margin-top: 10px;
        }

        .notification-item {
          width: 100%;
          display: flex;
          align-items: flex-start;
          gap: 8px;
          padding: 8px;
          border: 1px solid #e5eee6;
          border-radius: 8px;
          background: #f3faf4;
          color: #263b2b;
          text-align: left;
          cursor: pointer;
        }

        .notification-item.is-read {
          background: #fafbfa;
        }

        .notification-copy {
          display: flex;
          flex-direction: column;
          gap: 3px;
          min-width: 0;
        }

        .notification-copy strong {
          font-size: 11px;
          font-weight: 550;
          overflow-wrap: anywhere;
        }

        .notification-copy small,
        .muted {
          color: #7a877d;
          font-size: 10px;
        }

        .error-text {
          color: #b42318;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .community-link {
          margin-top: 9px;
          padding: 7px 10px;
          border: 0;
          border-radius: 7px;
          background: #176b36;
          color: white;
          font-size: 11px;
          cursor: pointer;
        }

        .bottom-nav {
          position: fixed;
          z-index: 30;
          bottom: 0;
          left: 0;
          right: 0;
          height: 66px;
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          align-items: center;
          padding: 5px 8px max(5px, env(safe-area-inset-bottom));
          background: rgba(255, 255, 255, 0.97);
          border-top: 1px solid #e1e9e2;
          box-shadow: 0 -3px 12px rgba(20, 60, 30, 0.06);
        }

        .nav-item {
          height: 54px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          gap: 3px;
          border: 0;
          border-radius: 9px;
          background: transparent;
          color: #748176;
          cursor: pointer;
        }

        .nav-item span {
          font-size: 19px;
          line-height: 1;
        }

        .nav-item small {
          font-size: 9px;
          font-weight: 650;
        }

        .nav-item.active {
          background: #edf7ef;
          color: #176b36;
        }

        .loading-screen {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          background: #f4f7f4;
          color: #176b36;
        }

        .loading-logo {
          font-size: 25px;
          font-weight: 800;
        }

        @media (max-width: 850px) {
          .service-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .topbar {
            height: 54px;
            padding: 0 13px;
          }

          .brand {
            font-size: 18px;
          }

          .user-greeting {
            display: none;
          }

          .logout {
            padding: 8px 11px;
            font-size: 11px;
          }

          .page-content {
            padding: 12px;
          }

          .welcome-card {
            min-height: 88px;
            padding: 12px 14px;
          }

          .welcome-card h1 {
            font-size: 19px;
          }

          .welcome-card p {
            font-size: 11px;
          }

          .welcome-plant {
            font-size: 30px;
          }

          .weather-card {
            padding: 12px;
            margin-top: 10px;
          }

          .weather-main {
            grid-template-columns: 1fr;
            gap: 10px;
          }

          .weather-stats {
            gap: 5px;
          }

          .forecast-row {
            gap: 4px;
          }

          .forecast-item {
            padding: 7px 1px;
          }

          .forecast-item > small {
            font-size: 9px;
          }

          .forecast-item > span {
            font-size: 17px;
          }

          .service-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
          }

          .service-tile {
            min-height: 112px;
          }

          .account-grid {
            grid-template-columns: 1fr;
            gap: 9px;
          }

          .bottom-nav {
            height: 64px;
          }

          .nav-item small {
            font-size: 8px;
          }
        }
      `}</style>
    </main>
  );
}
