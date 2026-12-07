
"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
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

interface WeatherDay {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  precipitation_sum: number[];
  precipitation_probability_max: number[];
  wind_speed_10m_max: number[];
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
    daily: WeatherDay;
    current_units?: {
      temperature_2m?: string;
      wind_speed_10m?: string;
    };
  };
}

type Language = "en" | "te";

const translations = {
  en: {
    dashboard: "FARMER DASHBOARD",
    welcome: "Welcome",
    tagline: "Identify. Learn. Connect. Grow.",
    description: "Your smart agriculture journey starts here.",
    profile: "Farmer Profile",
    viewProfile: "View Profile",
    editProfile: "Edit Profile",
    save: "Save Changes",
    cancel: "Cancel",
    name: "Name",
    email: "Email",
    phone: "Phone",
    village: "Village",
    district: "District",
    state: "State",
    language: "Preferred Language",
    english: "English",
    telugu: "Telugu",
    notifications: "Notifications",
    new: "New",
    noNotifications: "No notifications yet.",
    services: "Explore AgriMitra Services",

    cropDoctor: "AI CropDoctor",
    cropDescription:
      "Upload crop images and receive preliminary AI-powered disease identification and farming recommendations.",
    openCrop: "Open CropDoctor",

    history: "Diagnosis History",
    historyDescription:
      "View your previous crop diagnoses, check reports, and download diagnosis PDFs.",
    viewHistory: "View History",

    community: "AgriConnect",
    communityDescription:
      "Connect with farmers, share farming knowledge, upload crop images, and ask questions.",
    openCommunity: "Open AgriConnect",

    knowledge: "Farming Knowledge",
    knowledgeDescription:
      "Learn about crops, soil health, irrigation, fertilizers, pest management, and modern farming.",
    comingSoon: "Coming Soon",

    mandi: "Mandi Market Prices",
    mandiDescription:
      "Check daily crop prices across different states, districts and markets.",
    openMandi: "Explore Market Prices",

    loading: "Loading AgriMitra...",
    logout: "Logout",
    profileSaved: "Profile updated successfully!",
    read: "Read",
    markRead: "Click to mark as read",
    viewCommunity: "View AgriConnect",

    weather: "Smart Weather Forecast",
    weatherDescription:
      "Weather updates and farming guidance for your saved location.",
    currentWeather: "Current Weather",
    feelsLike: "Feels like",
    humidity: "Humidity",
    rainfall: "Rainfall",
    wind: "Wind",
    fiveDay: "5-Day Forecast",
    high: "High",
    low: "Low",
    rainChance: "Rain chance",
    weatherAdvice: "Weather-based Farming Tips",
    refresh: "Refresh Weather",
    refreshing: "Updating...",
    weatherLoading: "Getting your local weather...",
    noLocation:
      "Add your village, district and state in Farmer Profile to view local weather.",
    weatherError: "Unable to load weather.",
    location: "Weather location",
    weatherDisclaimer:
      "Weather-based tips are general guidance, not official weather alerts. Check local advisories before important farm operations.",
    clear: "Clear",
    mainlyClear: "Mainly clear",
    partlyCloudy: "Partly cloudy",
    cloudy: "Cloudy",
    fog: "Fog",
    drizzle: "Drizzle",
    rain: "Rain",
    snow: "Snow",
    showers: "Rain showers",
    thunderstorm: "Thunderstorm",
    unknown: "Weather unavailable",
  },

  te: {
    dashboard: "రైతు డాష్‌బోర్డ్",
    welcome: "స్వాగతం",
    tagline: "గుర్తించండి. నేర్చుకోండి. అనుసంధానమవండి. అభివృద్ధి చెందండి.",
    description: "మీ స్మార్ట్ వ్యవసాయ ప్రయాణం ఇక్కడ ప్రారంభమవుతుంది.",
    profile: "రైతు ప్రొఫైల్",
    viewProfile: "ప్రొఫైల్ చూడండి",
    editProfile: "ప్రొఫైల్ సవరించండి",
    save: "మార్పులను సేవ్ చేయండి",
    cancel: "రద్దు చేయండి",
    name: "పేరు",
    email: "ఈమెయిల్",
    phone: "ఫోన్",
    village: "గ్రామం",
    district: "జిల్లా",
    state: "రాష్ట్రం",
    language: "ఇష్టమైన భాష",
    english: "ఆంగ్లం",
    telugu: "తెలుగు",
    notifications: "నోటిఫికేషన్లు",
    new: "కొత్తవి",
    noNotifications: "ఇంకా నోటిఫికేషన్లు లేవు.",
    services: "AgriMitra సేవలను అన్వేషించండి",

    cropDoctor: "AI పంట వైద్యుడు",
    cropDescription:
      "పంట చిత్రాలను అప్‌లోడ్ చేసి ప్రాథమిక AI వ్యాధి గుర్తింపు మరియు వ్యవసాయ సూచనలను పొందండి.",
    openCrop: "CropDoctor తెరవండి",

    history: "వ్యాధి నిర్ధారణ చరిత్ర",
    historyDescription:
      "మీ గత పంట నిర్ధారణలు, నివేదికలు మరియు PDFలను చూడండి.",
    viewHistory: "చరిత్ర చూడండి",

    community: "AgriConnect",
    communityDescription:
      "రైతులతో అనుసంధానమై, వ్యవసాయ జ్ఞానాన్ని పంచుకుని, ప్రశ్నలు అడగండి.",
    openCommunity: "AgriConnect తెరవండి",

    knowledge: "వ్యవసాయ విజ్ఞానం",
    knowledgeDescription:
      "పంటలు, నేల ఆరోగ్యం, నీటిపారుదల, ఎరువులు మరియు చీడపీడల నిర్వహణ గురించి తెలుసుకోండి.",
    comingSoon: "త్వరలో వస్తుంది",

    mandi: "మార్కెట్ ధరలు",
    mandiDescription:
      "వివిధ రాష్ట్రాలు, జిల్లాలు మరియు మార్కెట్లలో రోజువారీ పంట ధరలను తెలుసుకోండి.",
    openMandi: "మార్కెట్ ధరలను చూడండి",

    loading: "AgriMitra లోడ్ అవుతోంది...",
    logout: "లాగ్ అవుట్",
    profileSaved: "ప్రొఫైల్ విజయవంతంగా నవీకరించబడింది!",
    read: "చదివారు",
    markRead: "చదివినట్లు గుర్తించడానికి క్లిక్ చేయండి",
    viewCommunity: "AgriConnect చూడండి",

    weather: "స్మార్ట్ వాతావరణ సూచన",
    weatherDescription: "మీ ప్రాంతానికి వాతావరణ సమాచారం మరియు వ్యవసాయ సూచనలు.",
    currentWeather: "ప్రస్తుత వాతావరణం",
    feelsLike: "అనుభూతి ఉష్ణోగ్రత",
    humidity: "తేమ",
    rainfall: "వర్షపాతం",
    wind: "గాలి వేగం",
    fiveDay: "5 రోజుల వాతావరణ సూచన",
    high: "గరిష్ఠం",
    low: "కనిష్ఠం",
    rainChance: "వర్షం పడే అవకాశం",
    weatherAdvice: "వాతావరణ ఆధారిత వ్యవసాయ సూచనలు",
    refresh: "వాతావరణాన్ని నవీకరించండి",
    refreshing: "నవీకరిస్తోంది...",
    weatherLoading: "మీ ప్రాంత వాతావరణాన్ని పొందుతున్నాము...",
    noLocation:
      "స్థానిక వాతావరణం కోసం రైతు ప్రొఫైల్‌లో గ్రామం, జిల్లా మరియు రాష్ట్రాన్ని నమోదు చేయండి.",
    weatherError: "వాతావరణాన్ని పొందలేకపోయాము.",
    location: "వాతావరణ ప్రాంతం",
    weatherDisclaimer:
      "ఈ సూచనలు సాధారణ మార్గదర్శకాలు మాత్రమే. ముఖ్యమైన వ్యవసాయ పనులకు ముందు స్థానిక అధికారిక సూచనలను పరిశీలించండి.",
    clear: "ఆకాశం నిర్మలంగా ఉంది",
    mainlyClear: "దాదాపు నిర్మలమైన ఆకాశం",
    partlyCloudy: "పాక్షికంగా మేఘావృతం",
    cloudy: "మేఘావృతం",
    fog: "పొగమంచు",
    drizzle: "చినుకులు",
    rain: "వర్షం",
    snow: "మంచు",
    showers: "జల్లులు",
    thunderstorm: "ఉరుములతో కూడిన వర్షం",
    unknown: "వాతావరణ సమాచారం లేదు",
  },
};

function getWeatherDescription(code: number, language: Language) {
  const labels = translations[language];

  if (code === 0) return labels.clear;
  if (code === 1) return labels.mainlyClear;
  if (code === 2) return labels.partlyCloudy;
  if (code === 3) return labels.cloudy;
  if (code === 45 || code === 48) return labels.fog;
  if ([51, 53, 55, 56, 57].includes(code)) return labels.drizzle;
  if ([61, 63, 65, 66, 67].includes(code)) return labels.rain;
  if ([71, 73, 75, 77].includes(code)) return labels.snow;
  if ([80, 81, 82].includes(code)) return labels.showers;
  if ([95, 96, 99].includes(code)) return labels.thunderstorm;

  return labels.unknown;
}

function getWeatherIcon(code: number) {
  if (code === 0) return "☀️";
  if (code === 1 || code === 2) return "🌤️";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if ([51, 53, 55, 56, 57].includes(code)) return "🌦️";
  if ([61, 63, 65, 66, 67].includes(code)) return "🌧️";
  if ([71, 73, 75, 77].includes(code)) return "❄️";
  if ([80, 81, 82].includes(code)) return "🌦️";
  if ([95, 96, 99].includes(code)) return "⛈️";

  return "🌤️";
}

function getFarmingTips(weather: WeatherData, language: Language) {
  const current = weather.forecast.current;
  const daily = weather.forecast.daily;
  const tips: string[] = [];

  const rainChance = Math.max(
    ...(daily.precipitation_probability_max || [0])
  );

  const rainTotal = (daily.precipitation_sum || []).reduce(
    (total, amount) => total + amount,
    0
  );

  if (language === "te") {
    if (rainChance >= 60 || rainTotal >= 10) {
      tips.push(
        "వర్షం పడే అవకాశం ఉంది. నీటి పారుదల మార్గాలను పరిశీలించి, కోతకు సిద్ధంగా ఉన్న పంటలను రక్షించండి."
      );
    } else {
      tips.push(
        "వర్ష సూచన తక్కువగా ఉంటే, నేల తేమను పరిశీలించి అవసరమైనప్పుడు మాత్రమే నీటిపారుదల చేయండి."
      );
    }

    if (current.temperature_2m >= 35) {
      tips.push(
        "ఉష్ణోగ్రత ఎక్కువగా ఉంది. పంటలకు తగిన నీరు అందించి, సాధ్యమైనప్పుడు మధ్యాహ్నపు పనులను తగ్గించండి."
      );
    }

    if (current.relative_humidity_2m >= 80) {
      tips.push(
        "గాలిలో తేమ ఎక్కువగా ఉంది. పంటల్లో ఆకులు మరియు కాండాలపై వచ్చే తెగుళ్ల లక్షణాలను గమనించండి."
      );
    }

    if (current.wind_speed_10m >= 25) {
      tips.push(
        "గాలి వేగం ఎక్కువగా ఉంది. పిచికారీ మరియు ఎత్తైన మొక్కలకు సంబంధించిన పనులను జాగ్రత్తగా నిర్వహించండి."
      );
    }

    if (tips.length === 0) {
      tips.push(
        "వాతావరణాన్ని గమనిస్తూ నేల తేమ, పంట ఆరోగ్యం మరియు నీటిపారుదల అవసరాలను పరిశీలించండి."
      );
    }
  } else {
    if (rainChance >= 60 || rainTotal >= 10) {
      tips.push(
        "Rain is possible. Check field drainage and protect crops that are ready for harvesting."
      );
    } else {
      tips.push(
        "Rain chances are low. Check soil moisture and irrigate only when your crop needs it."
      );
    }

    if (current.temperature_2m >= 35) {
      tips.push(
        "High temperatures are expected. Maintain suitable soil moisture and reduce strenuous field work during peak afternoon heat."
      );
    }

    if (current.relative_humidity_2m >= 80) {
      tips.push(
        "Humidity is high. Monitor crops for signs of fungal diseases and ensure suitable field ventilation."
      );
    }

    if (current.wind_speed_10m >= 25) {
      tips.push(
        "Wind speed is high. Take care with spraying operations and support tall or vulnerable plants."
      );
    }

    if (tips.length === 0) {
      tips.push(
        "Monitor soil moisture, crop health and irrigation needs as local weather conditions change."
      );
    }
  }

  return tips;
}

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState("");
  const [profile, setProfile] = useState<FarmerProfile | null>(null);

  const [editForm, setEditForm] = useState<FarmerProfile>({
    full_name: "",
    phone: "",
    village: "",
    district: "",
    state: "",
    preferred_language: "en",
  });

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [message, setMessage] = useState("");

  const [profileOpen, setProfileOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [language, setLanguage] = useState<Language>("en");

  const [notifications, setNotifications] = useState<
    CommunityNotification[]
  >([]);
  const [notificationMessage, setNotificationMessage] = useState("");
  const [notificationLoading, setNotificationLoading] = useState(true);
  const [updatingNotification, setUpdatingNotification] = useState<
    string | null
  >(null);

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [weatherRefresh, setWeatherRefresh] = useState(0);

  const t = translations[language];

  const weatherLocation = [
    profile?.village,
    profile?.district,
    profile?.state,
  ]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join(", ");

  // Load farmer profile and community notifications.
  useEffect(() => {
    let active = true;
    let notificationChannel: ReturnType<typeof supabase.channel> | null =
      null;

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

        const currentUserId = user.id;

        if (!active) return;

        setUserId(currentUserId);
        setEmail(user.email || "");

        const { data, error } = await supabase
          .from("profiles")
          .select(
            "full_name, phone, village, district, state, preferred_language"
          )
          .eq("id", currentUserId)
          .maybeSingle();

        if (error) throw new Error(error.message);

        if (!active) return;

        const loadedProfile: FarmerProfile = {
          full_name: data?.full_name || "",
          phone: data?.phone || "",
          village: data?.village || "",
          district: data?.district || "",
          state: data?.state || "",
          preferred_language: data?.preferred_language || "en",
        };

        setProfile(loadedProfile);
        setEditForm(loadedProfile);

        setLanguage(
          loadedProfile.preferred_language === "te" ? "te" : "en"
        );

        async function loadNotifications() {
          const { data: notificationData, error: notificationError } =
            await supabase
              .from("community_notifications")
              .select("*")
              .eq("recipient_id", currentUserId)
              .order("created_at", { ascending: false })
              .limit(5);

          if (!active) return;

          if (notificationError) {
            setNotificationMessage(notificationError.message);
            setNotificationLoading(false);
            return;
          }

          setNotifications(
            (notificationData || []) as CommunityNotification[]
          );
          setNotificationMessage("");
          setNotificationLoading(false);
        }

        await loadNotifications();

        if (!active) return;

        notificationChannel = supabase
          .channel("dashboard-notifications")
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "community_notifications",
              filter: `recipient_id=eq.${currentUserId}`,
            },
            () => loadNotifications()
          )
          .subscribe();
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to load dashboard."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;

      if (notificationChannel) {
        supabase.removeChannel(notificationChannel);
      }
    };
  }, [router, supabase]);

  // Load weather for the farmer's saved location.
  useEffect(() => {
    let active = true;

    async function loadWeather() {
      if (!weatherLocation) {
        setWeather(null);
        setWeatherError(t.noLocation);
        setWeatherLoading(false);
        return;
      }

      setWeatherLoading(true);
      setWeatherError("");

      try {
        const response = await fetch(
          `/api/weather?location=${encodeURIComponent(weatherLocation)}`,
          { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || t.weatherError);
        }

        if (active) {
          setWeather(result as WeatherData);
          setWeatherError("");
        }
      } catch (error) {
        if (active) {
          setWeather(null);
          setWeatherError(
            error instanceof Error ? error.message : t.weatherError
          );
        }
      } finally {
        if (active) setWeatherLoading(false);
      }
    }

    if (!loading) {
      loadWeather();
    }

    return () => {
      active = false;
    };
  }, [
    weatherLocation,
    weatherRefresh,
    loading,
    t.noLocation,
    t.weatherError,
  ]);

  async function handleSaveProfile() {
    if (!userId) return;

    setSaving(true);
    setMessage("");

    const updatedProfile: FarmerProfile = {
      ...editForm,
      preferred_language: language,
    };

    const { error } = await supabase
      .from("profiles")
      .update(updatedProfile)
      .eq("id", userId);

    if (error) {
      setMessage("Profile update failed: " + error.message);
      setSaving(false);
      return;
    }

    setProfile(updatedProfile);
    setEditForm(updatedProfile);
    setEditing(false);
    setMessage(t.profileSaved);
    setSaving(false);
  }

  function handleCancelEdit() {
    if (profile) setEditForm(profile);

    setLanguage(profile?.preferred_language === "te" ? "te" : "en");
    setEditing(false);
  }

  async function handleLogout() {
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

  async function markNotificationRead(item: CommunityNotification) {
    if (item.is_read || updatingNotification) return;

    setUpdatingNotification(item.id);

    const { error } = await supabase
      .from("community_notifications")
      .update({ is_read: true })
      .eq("id", item.id)
      .eq("recipient_id", userId);

    if (error) {
      setNotificationMessage(error.message);
      setUpdatingNotification(null);
      return;
    }

    setNotifications((previous) =>
      previous.map((notification) =>
        notification.id === item.id
          ? { ...notification, is_read: true }
          : notification
      )
    );

    setUpdatingNotification(null);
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

  const unreadCount = notifications.filter(
    (item) => !item.is_read
  ).length;

  const inputStyle: CSSProperties = {
    width: "100%",
    padding: "10px",
    border: "1px solid #cbd5ce",
    borderRadius: "7px",
    marginTop: "5px",
    marginBottom: "12px",
    color: "#263b2b",
    background: "#ffffff",
  };

  const greenButton: CSSProperties = {
    background: "#176b36",
    color: "#ffffff",
    border: "none",
    padding: "11px 15px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: 600,
  };

  const field = (
    label: string,
    value: string | null,
    key: keyof FarmerProfile
  ) => (
    <label className="profile-field">
      <strong>{label}</strong>
      <input
        style={inputStyle}
        value={value || ""}
        onChange={(e) =>
          setEditForm((previous) => ({
            ...previous,
            [key]: e.target.value,
          }))
        }
      />
    </label>
  );

  const farmingTips = weather
    ? getFarmingTips(weather, language)
    : [];

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="dashboard-logo">🌱 AgriMitra</div>

        <button
          className="logout-button"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? "Logging out..." : t.logout}
        </button>
      </header>

      <div className="dashboard-layout">
        {/* PROFILE AND NOTIFICATIONS */}
        <aside className="dashboard-sidebar">
          <section className="sidebar-card">
            <button
              className="profile-toggle"
              onClick={() => setProfileOpen(!profileOpen)}
              aria-expanded={profileOpen}
            >
              <span>👨‍🌾 {t.profile}</span>
              <span>{profileOpen ? "▲" : "▼"}</span>
            </button>

            {!profileOpen && (
              <p className="profile-hint">
                {t.viewProfile} · {farmerName}
              </p>
            )}

            {profileOpen && (
              <div className="profile-details">
                {editing ? (
                  <>
                    {field(t.name, editForm.full_name, "full_name")}

                    <label className="profile-field">
                      <strong>{t.email}</strong>
                      <input
                        style={inputStyle}
                        value={email}
                        disabled
                      />
                    </label>

                    {field(t.phone, editForm.phone, "phone")}
                    {field(t.village, editForm.village, "village")}
                    {field(t.district, editForm.district, "district")}
                    {field(t.state, editForm.state, "state")}

                    <label className="profile-field">
                      <strong>{t.language}</strong>
                      <select
                        style={inputStyle}
                        value={language}
                        onChange={(e) => {
                          const selected = e.target.value as Language;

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
                        style={greenButton}
                        onClick={handleSaveProfile}
                        disabled={saving}
                      >
                        {saving ? "Saving..." : t.save}
                      </button>

                      <button
                        className="cancel-button"
                        onClick={handleCancelEdit}
                        disabled={saving}
                      >
                        {t.cancel}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>
                      <strong>{t.name}:</strong>{" "}
                      {profile?.full_name || "Not provided"}
                    </p>

                    <p>
                      <strong>{t.email}:</strong> {email}
                    </p>

                    <p>
                      <strong>{t.phone}:</strong>{" "}
                      {profile?.phone || "Not provided"}
                    </p>

                    <p>
                      <strong>{t.village}:</strong>{" "}
                      {profile?.village || "Not provided"}
                    </p>

                    <p>
                      <strong>{t.district}:</strong>{" "}
                      {profile?.district || "Not provided"}
                    </p>

                    <p>
                      <strong>{t.state}:</strong>{" "}
                      {profile?.state || "Not provided"}
                    </p>

                    <p>
                      <strong>{t.language}:</strong>{" "}
                      {language === "te" ? t.telugu : t.english}
                    </p>

                    <button
                      style={greenButton}
                      onClick={() => setEditing(true)}
                    >
                      ✏️ {t.editProfile}
                    </button>
                  </>
                )}
              </div>
            )}
          </section>

          {/* NOTIFICATIONS */}
          <section className="sidebar-card">
            <div className="notification-heading">
              <h2>🔔 {t.notifications}</h2>

              {unreadCount > 0 && (
                <span className="notification-count">
                  {unreadCount} {t.new}
                </span>
              )}
            </div>

            {notificationLoading ? (
              <p>{t.loading}</p>
            ) : notificationMessage ? (
              <p className="notification-error">
                {notificationMessage}
              </p>
            ) : notifications.length === 0 ? (
              <p className="notification-empty">
                {t.noNotifications}
              </p>
            ) : (
              <div className="notification-list">
                {notifications.map((item) => (
                  <button
                    key={item.id}
                    className={`notification-item ${
                      item.is_read ? "read" : "unread"
                    }`}
                    onClick={() => markNotificationRead(item)}
                    disabled={updatingNotification === item.id}
                  >
                    <span>
                      {item.notification_type === "like"
                        ? "❤️"
                        : item.notification_type === "comment"
                          ? "💬"
                          : "🔔"}
                    </span>

                    <span className="notification-details">
                      <span>{item.message}</span>

                      <small>
                        {new Date(item.created_at).toLocaleString("en-IN")}
                      </small>

                      <small>
                        {item.is_read
                          ? t.read
                          : updatingNotification === item.id
                            ? "Updating..."
                            : t.markRead}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              className="view-community-button"
              onClick={() => router.push("/community")}
            >
              {t.viewCommunity} →
            </button>
          </section>
        </aside>

        <div className="dashboard-main">
          {/* WELCOME */}
          <section className="dashboard-welcome">
            <p className="dashboard-label">{t.dashboard}</p>

            <h1>
              {t.welcome}, {farmerName}! 🌾
            </h1>

            <p>{t.tagline}</p>
            <p>{t.description}</p>
          </section>

          {message && (
            <div className="dashboard-message">{message}</div>
          )}

          {/* SMART WEATHER */}
          <section className="weather-section">
            <div className="weather-heading">
              <div>
                <p className="weather-eyebrow">
                  🌦️ AGRIMITRA WEATHER
                </p>

                <h2>{t.weather}</h2>
                <p>{t.weatherDescription}</p>
              </div>

              <button
                className="weather-refresh"
                onClick={() =>
                  setWeatherRefresh((value) => value + 1)
                }
                disabled={weatherLoading || !weatherLocation}
              >
                {weatherLoading ? t.refreshing : `↻ ${t.refresh}`}
              </button>
            </div>

            {weatherLoading ? (
              <div className="weather-status">
                <span className="weather-spinner">⏳</span>
                <p>{t.weatherLoading}</p>
              </div>
            ) : weatherError ? (
              <div className="weather-status weather-error">
                <p>⚠️ {weatherError}</p>

                {!weatherLocation && (
                  <button
                    className="weather-profile-button"
                    onClick={() => {
                      setProfileOpen(true);
                      setEditing(true);
                    }}
                  >
                    {t.editProfile}
                  </button>
                )}

                {weatherLocation && (
                  <button
                    className="weather-profile-button"
                    onClick={() =>
                      setWeatherRefresh((value) => value + 1)
                    }
                  >
                    {t.refresh}
                  </button>
                )}
              </div>
            ) : weather ? (
              <>
                <div className="weather-location">
                  <span>📍 {t.location}:</span>{" "}
                  <strong>
                    {[
                      weather.location.name,
                      weather.location.district,
                      weather.location.state,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </strong>
                </div>

                <div className="weather-current">
                  <div className="weather-current-main">
                    <span className="weather-large-icon">
                      {getWeatherIcon(
                        weather.forecast.current.weather_code
                      )}
                    </span>

                    <div>
                      <div className="weather-temperature">
                        {Math.round(
                          weather.forecast.current.temperature_2m
                        )}
                        °C
                      </div>

                      <p>
                        {getWeatherDescription(
                          weather.forecast.current.weather_code,
                          language
                        )}
                      </p>

                      <small>
                        {t.feelsLike}:{" "}
                        {Math.round(
                          weather.forecast.current.apparent_temperature
                        )}
                        °C
                      </small>
                    </div>
                  </div>

                  <div className="weather-metrics">
                    <div className="weather-metric">
                      <span>💧</span>
                      <div>
                        <small>{t.humidity}</small>
                        <strong>
                          {
                            weather.forecast.current
                              .relative_humidity_2m
                          }
                          %
                        </strong>
                      </div>
                    </div>

                    <div className="weather-metric">
                      <span>🌧️</span>
                      <div>
                        <small>{t.rainfall}</small>
                        <strong>
                          {weather.forecast.current.precipitation} mm
                        </strong>
                      </div>
                    </div>

                    <div className="weather-metric">
                      <span>💨</span>
                      <div>
                        <small>{t.wind}</small>
                        <strong>
                          {weather.forecast.current.wind_speed_10m} km/h
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                <h3 className="forecast-title">{t.fiveDay}</h3>

                <div className="forecast-grid">
                  {weather.forecast.daily.time.map((day, index) => (
                    <article className="forecast-day" key={day}>
                      <strong>
                        {index === 0
                          ? language === "te"
                            ? "ఈరోజు"
                            : "Today"
                          : new Date(
                              `${day}T12:00:00`
                            ).toLocaleDateString(
                              language === "te" ? "te-IN" : "en-IN",
                              { weekday: "short" }
                            )}
                      </strong>

                      <span className="forecast-icon">
                        {getWeatherIcon(
                          weather.forecast.daily.weather_code[index]
                        )}
                      </span>

                      <span className="forecast-description">
                        {getWeatherDescription(
                          weather.forecast.daily.weather_code[index],
                          language
                        )}
                      </span>

                      <div className="forecast-temperatures">
                        <strong>
                          {Math.round(
                            weather.forecast.daily.temperature_2m_max[index]
                          )}
                          °
                        </strong>

                        <span>
                          {Math.round(
                            weather.forecast.daily.temperature_2m_min[index]
                          )}
                          °
                        </span>
                      </div>

                      <small>
                        🌧️{" "}
                        {weather.forecast.daily
                          .precipitation_probability_max[index] ?? 0}
                        %
                      </small>

                      <small>{t.rainChance}</small>
                    </article>
                  ))}
                </div>

                <div className="farming-tips">
                  <h3>🌱 {t.weatherAdvice}</h3>

                  <ul>
                    {farmingTips.map((tip, index) => (
                      <li key={index}>{tip}</li>
                    ))}
                  </ul>
                </div>

                <p className="weather-disclaimer">
                  {t.weatherDisclaimer}
                </p>
              </>
            ) : null}
          </section>

          {/* AGRIMITRA SERVICES */}
          <h2 className="services-heading">
            {t.services} 🌱
          </h2>

          <section className="dashboard-services">
            {/* CROP DOCTOR */}
            <article className="dashboard-service">
              <div className="service-icon">🩺</div>
              <h3>{t.cropDoctor}</h3>
              <p>{t.cropDescription}</p>

              <button
                style={greenButton}
                onClick={() => router.push("/crop-doctor")}
              >
                {t.openCrop} →
              </button>
            </article>

            {/* DIAGNOSIS HISTORY */}
            <article className="dashboard-service">
              <div className="service-icon">📋</div>
              <h3>{t.history}</h3>
              <p>{t.historyDescription}</p>

              <button
                style={greenButton}
                onClick={() => router.push("/diagnosis-history")}
              >
                {t.viewHistory} →
              </button>
            </article>

            {/* MANDI MARKET PRICES */}
            <article className="dashboard-service mandi-service">
              <div className="service-icon">📊</div>
              <h3>{t.mandi}</h3>
              <p>{t.mandiDescription}</p>

              <button
                style={greenButton}
                onClick={() => router.push("/mandi-prices")}
              >
                {t.openMandi} →
              </button>
            </article>

            {/* AGRICONNECT */}
            <article className="dashboard-service">
              <div className="service-icon">🌱</div>
              <h3>{t.community}</h3>
              <p>{t.communityDescription}</p>

              <button
                style={greenButton}
                onClick={() => router.push("/community")}
              >
                {t.openCommunity} →
              </button>
            </article>

            {/* FARMING KNOWLEDGE */}
            <article className="dashboard-service">
              <div className="service-icon">📚</div>
              <h3>{t.knowledge}</h3>
              <p>{t.knowledgeDescription}</p>

              <span className="coming-soon">
                {t.comingSoon}
              </span>
            </article>
          </section>
        </div>
      </div>

      <style jsx>{`
        .dashboard-page {
          min-height: 100vh;
          background: #f5f8f5;
          color: #263b2b;
        }

        .dashboard-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 24px;
          background: #ffffff;
          border-bottom: 1px solid #e1e8e2;
        }

        .dashboard-logo {
          color: #176b36;
          font-size: 23px;
          font-weight: 800;
        }

        .logout-button {
          background: #176b36;
          color: white;
          border: none;
          padding: 10px 18px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
        }

        .dashboard-layout {
          display: flex;
          flex-direction: column;
          gap: 20px;
          max-width: 1400px;
          margin: 0 auto;
          padding: 24px;
        }

        .dashboard-main {
          min-width: 0;
        }

        .dashboard-sidebar {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
          width: 100%;
        }

        .sidebar-card {
          background: white;
          color: #263b2b;
          border: 1px solid #e1e8e2;
          border-radius: 14px;
          padding: 18px;
          box-shadow: 0 3px 12px rgba(0, 0, 0, 0.05);
          min-width: 0;
        }

        .profile-toggle {
          display: flex;
          justify-content: space-between;
          align-items: center;
          width: 100%;
          background: transparent;
          border: none;
          color: #176b36;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
          padding: 5px 0;
          text-align: left;
        }

        .profile-hint {
          color: #68766b;
          font-size: 13px;
          margin: 12px 0 0;
        }

        .profile-details {
          margin-top: 16px;
        }

        .profile-details p {
          font-size: 13px;
          line-height: 1.5;
          overflow-wrap: anywhere;
          margin: 10px 0;
        }

        .profile-field {
          display: block;
          font-size: 13px;
        }

        .profile-actions {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .cancel-button {
          background: #edf1ed;
          color: #263b2b;
          border: none;
          border-radius: 8px;
          padding: 11px 15px;
          cursor: pointer;
        }

        .notification-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 14px;
        }

        .notification-heading h2 {
          color: #176b36;
          font-size: 18px;
          margin: 0;
        }

        .notification-count {
          background: #e5f5e9;
          color: #176b36;
          border-radius: 20px;
          padding: 5px 9px;
          font-size: 12px;
          font-weight: 700;
        }

        .notification-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .notification-item {
          width: 100%;
          display: flex;
          align-items: flex-start;
          gap: 10px;
          text-align: left;
          border: 1px solid #e5eae5;
          border-radius: 9px;
          padding: 11px;
          cursor: pointer;
          color: #263b2b;
        }

        .notification-item.unread {
          background: #f0f8f1;
          border-color: #b8d9bf;
        }

        .notification-item.read {
          background: #fafafa;
        }

        .notification-details {
          display: flex;
          flex-direction: column;
          gap: 5px;
          min-width: 0;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .notification-details small {
          color: #68766b;
          font-size: 11px;
        }

        .notification-empty {
          font-size: 13px;
          color: #68766b;
        }

        .notification-error {
          font-size: 13px;
          color: #b42318;
          overflow-wrap: anywhere;
        }

        .view-community-button {
          width: 100%;
          margin-top: 15px;
          padding: 11px;
          background: #176b36;
          color: white;
          border: none;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
        }

        .dashboard-welcome {
          background: #ffffff;
          border: 1px solid #e1e8e2;
          border-radius: 16px;
          padding: 25px;
        }

        .dashboard-label {
          color: #39824d;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 1.2px;
        }

        .dashboard-welcome h1 {
          color: #176b36;
          margin: 10px 0;
          font-size: 28px;
        }

        .dashboard-welcome p {
          line-height: 1.6;
        }

        .dashboard-message {
          margin-top: 16px;
          padding: 12px 16px;
          border-radius: 9px;
          background: #e5f5e9;
          color: #176b36;
          overflow-wrap: anywhere;
        }

        /* WEATHER */
        .weather-section {
          margin: 24px 0 32px;
          padding: 24px;
          border: 1px solid #dce9df;
          border-radius: 18px;
          background: linear-gradient(145deg, #f5fbf6, #ffffff);
          box-shadow: 0 4px 16px rgba(27, 85, 47, 0.06);
          color: #263b2b;
        }

        .weather-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 18px;
        }

        .weather-eyebrow {
          margin: 0 0 6px;
          color: #39824d;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.2px;
        }

        .weather-heading h2 {
          color: #176b36;
          font-size: 24px;
          margin: 0 0 5px;
        }

        .weather-heading p:not(.weather-eyebrow) {
          color: #68766b;
          margin: 0;
          font-size: 13px;
        }

        .weather-refresh,
        .weather-profile-button {
          border: none;
          border-radius: 8px;
          padding: 10px 14px;
          background: #176b36;
          color: white;
          font-weight: 600;
          cursor: pointer;
        }

        .weather-refresh:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .weather-status {
          padding: 28px 15px;
          text-align: center;
          color: #68766b;
          background: #ffffff;
          border: 1px dashed #cbdccf;
          border-radius: 12px;
        }

        .weather-status p {
          margin: 8px 0;
        }

        .weather-spinner {
          font-size: 28px;
        }

        .weather-error {
          color: #8b3c25;
          background: #fffaf5;
          border-color: #ecd7c7;
          overflow-wrap: anywhere;
        }

        .weather-profile-button {
          margin-top: 10px;
        }

        .weather-location {
          margin: 12px 0 18px;
          font-size: 13px;
          color: #68766b;
          overflow-wrap: anywhere;
        }

        .weather-location strong {
          color: #176b36;
        }

        .weather-current {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          align-items: center;
          padding: 22px;
          border-radius: 14px;
          background: #ffffff;
          border: 1px solid #e5eee7;
        }

        .weather-current-main {
          display: flex;
          align-items: center;
          gap: 18px;
        }

        .weather-large-icon {
          font-size: 62px;
        }

        .weather-temperature {
          color: #176b36;
          font-size: 42px;
          font-weight: 800;
          line-height: 1.1;
        }

        .weather-current-main p {
          margin: 6px 0;
          font-weight: 600;
        }

        .weather-current-main small {
          color: #68766b;
        }

        .weather-metrics {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
        }

        .weather-metric {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 8px;
          background: #f5faf6;
          border-radius: 10px;
          min-width: 0;
        }

        .weather-metric > span {
          font-size: 23px;
        }

        .weather-metric div {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .weather-metric small {
          color: #68766b;
          font-size: 11px;
        }

        .weather-metric strong {
          color: #263b2b;
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .forecast-title {
          margin: 24px 0 14px;
          color: #176b36;
          font-size: 18px;
        }

        .forecast-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 12px;
        }

        .forecast-day {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 9px;
          padding: 15px 8px;
          min-width: 0;
          text-align: center;
          background: #ffffff;
          border: 1px solid #e5eee7;
          border-radius: 12px;
        }

        .forecast-day > strong {
          color: #176b36;
          font-size: 13px;
        }

        .forecast-icon {
          font-size: 30px;
        }

        .forecast-description {
          min-height: 30px;
          color: #68766b;
          font-size: 11px;
        }

        .forecast-temperatures {
          display: flex;
          gap: 10px;
          font-size: 14px;
        }

        .forecast-temperatures strong {
          color: #263b2b;
        }

        .forecast-temperatures span {
          color: #89948b;
        }

        .forecast-day small {
          color: #68766b;
          font-size: 11px;
        }

        .farming-tips {
          margin-top: 22px;
          padding: 18px;
          background: #eef8ef;
          border: 1px solid #d5e9d8;
          border-radius: 12px;
        }

        .farming-tips h3 {
          margin: 0 0 12px;
          color: #176b36;
          font-size: 16px;
        }

        .farming-tips ul {
          margin: 0;
          padding-left: 20px;
        }

        .farming-tips li {
          margin: 8px 0;
          color: #3c5542;
          font-size: 13px;
          line-height: 1.6;
        }

        .weather-disclaimer {
          margin: 14px 0 0;
          color: #78837a;
          font-size: 11px;
          line-height: 1.5;
        }

        /* SERVICE CARDS */
        .services-heading {
          color: #176b36;
          margin: 28px 0 18px;
          font-size: 23px;
        }

        .dashboard-services {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 18px;
          margin-bottom: 30px;
        }

        .dashboard-service {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          padding: 22px;
          background: #ffffff;
          border: 1px solid #e1e8e2;
          border-radius: 15px;
          box-shadow: 0 3px 12px rgba(0, 0, 0, 0.04);
          min-width: 0;
        }

        .service-icon {
          font-size: 36px;
          margin-bottom: 10px;
        }

        .dashboard-service h3 {
          color: #176b36;
          font-size: 18px;
          margin: 5px 0 10px;
        }

        .dashboard-service p {
          color: #68766b;
          font-size: 13px;
          line-height: 1.6;
          flex: 1;
          margin-bottom: 18px;
        }

        .dashboard-service button {
          margin-top: auto;
        }

        .mandi-service {
          background: linear-gradient(145deg, #f5fbf6, #ffffff);
          border-color: #cfe3d3;
        }

        .coming-soon {
          display: inline-block;
          padding: 8px 13px;
          background: #edf1ed;
          color: #68766b;
          border-radius: 7px;
          font-size: 12px;
          font-weight: 700;
        }

        .dashboard-loading {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          background: #f5f8f5;
          color: #176b36;
        }

        @media (max-width: 900px) {
          .dashboard-sidebar {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .weather-current {
            grid-template-columns: 1fr;
          }

          .dashboard-services {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .dashboard-header {
            padding: 14px;
          }

          .dashboard-layout {
            padding: 14px;
          }

          .dashboard-sidebar {
            grid-template-columns: 1fr;
          }

          .dashboard-welcome {
            padding: 18px;
          }

          .dashboard-welcome h1 {
            font-size: 23px;
          }

          .weather-section {
            padding: 16px;
          }

          .weather-heading h2 {
            font-size: 20px;
          }

          .weather-current {
            padding: 16px;
          }

          .weather-current-main {
            gap: 12px;
          }

          .weather-large-icon {
            font-size: 48px;
          }

          .weather-temperature {
            font-size: 34px;
          }

          .weather-metrics {
            grid-template-columns: 1fr;
          }

          .forecast-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .forecast-day:last-child {
            grid-column: 1 / -1;
          }

          .dashboard-services {
            grid-template-columns: 1fr;
          }

          .services-heading {
            font-size: 20px;
          }
        }
      `}</style>
    </main>
  );
}
