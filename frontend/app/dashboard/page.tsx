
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

const translations = {
  en: {
    dashboard: "FARMER DASHBOARD",
    welcome: "Welcome",
    tagline: "Identify. Learn. Connect. Grow.",
    description: "Your smart agriculture journey starts here.",
    profile: "Farmer Profile",
    viewProfile: "View Profile",
    hideProfile: "Hide Profile",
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
    cropDescription: "Upload crop images and receive preliminary AI-powered disease identification and farming recommendations.",
    openCrop: "Open CropDoctor",
    history: "Diagnosis History",
    historyDescription: "View your previous crop diagnoses, check reports, and download diagnosis PDFs.",
    viewHistory: "View History",
    community: "AgriConnect",
    communityDescription: "Connect with farmers, share farming knowledge, upload crop images, and ask questions.",
    openCommunity: "Open AgriConnect",
    knowledge: "Farming Knowledge",
    knowledgeDescription: "Learn about crops, soil health, irrigation, fertilizers, pest management, and modern farming.",
    comingSoon: "Coming Soon",
    loading: "Loading AgriMitra...",
    logout: "Logout",
    profileSaved: "Profile updated successfully!",
    read: "Read",
    markRead: "Click to mark as read",
    viewCommunity: "View AgriConnect",
  },
  te: {
    dashboard: "రైతు డాష్‌బోర్డ్",
    welcome: "స్వాగతం",
    tagline: "గుర్తించండి. నేర్చుకోండి. అనుసంధానమవండి. అభివృద్ధి చెందండి.",
    description: "మీ స్మార్ట్ వ్యవసాయ ప్రయాణం ఇక్కడ ప్రారంభమవుతుంది.",
    profile: "రైతు ప్రొఫైల్",
    viewProfile: "ప్రొఫైల్ చూడండి",
    hideProfile: "ప్రొఫైల్ దాచండి",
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
    cropDescription: "పంట చిత్రాలను అప్‌లోడ్ చేసి ప్రాథమిక AI వ్యాధి గుర్తింపు మరియు వ్యవసాయ సూచనలను పొందండి.",
    openCrop: "CropDoctor తెరవండి",
    history: "వ్యాధి నిర్ధారణ చరిత్ర",
    historyDescription: "మీ గత పంట నిర్ధారణలు, నివేదికలు మరియు PDFలను చూడండి.",
    viewHistory: "చరిత్ర చూడండి",
    community: "AgriConnect",
    communityDescription: "రైతులతో అనుసంధానమై, వ్యవసాయ జ్ఞానాన్ని పంచుకుని, ప్రశ్నలు అడగండి.",
    openCommunity: "AgriConnect తెరవండి",
    knowledge: "వ్యవసాయ విజ్ఞానం",
    knowledgeDescription: "పంటలు, నేల ఆరోగ్యం, నీటిపారుదల, ఎరువులు మరియు చీడపీడల నిర్వహణ గురించి తెలుసుకోండి.",
    comingSoon: "త్వరలో వస్తుంది",
    loading: "AgriMitra లోడ్ అవుతోంది...",
    logout: "లాగ్ అవుట్",
    profileSaved: "ప్రొఫైల్ విజయవంతంగా నవీకరించబడింది!",
    read: "చదివారు",
    markRead: "చదివినట్లు గుర్తించడానికి క్లిక్ చేయండి",
    viewCommunity: "AgriConnect చూడండి",
  },
};

type Language = "en" | "te";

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
  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);
  const [notificationMessage, setNotificationMessage] = useState("");
  const [notificationLoading, setNotificationLoading] = useState(true);
  const [updatingNotification, setUpdatingNotification] = useState<string | null>(null);

  const t = translations[language];

  useEffect(() => {
    let active = true;
    let notificationChannel: ReturnType<typeof supabase.channel> | null = null;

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
  const unreadCount = notifications.filter((item) => !item.is_read).length;

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px",
    border: "1px solid #cbd5ce",
    borderRadius: "7px",
    marginTop: "5px",
    marginBottom: "12px",
    color: "#263b2b",
    background: "#ffffff",
  };

  const greenButton: React.CSSProperties = {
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
        <div className="dashboard-main">
          <section className="dashboard-welcome">
            <p className="dashboard-label">{t.dashboard}</p>
            <h1>{t.welcome}, {farmerName}! 🌾</h1>
            <p>{t.tagline}</p>
            <p>{t.description}</p>
          </section>

          {message && (
            <div className="dashboard-message">{message}</div>
          )}

          <h2 className="services-heading">{t.services} 🌱</h2>

          <section className="dashboard-services">
            <article className="dashboard-service">
              <div style={{ fontSize: "36px" }}>🩺</div>
              <h3>{t.cropDoctor}</h3>
              <p>{t.cropDescription}</p>
              <button
                style={greenButton}
                onClick={() => router.push("/crop-doctor")}
              >
                {t.openCrop} →
              </button>
            </article>

            <article className="dashboard-service">
              <div style={{ fontSize: "36px" }}>📋</div>
              <h3>{t.history}</h3>
              <p>{t.historyDescription}</p>
              <button
                style={greenButton}
                onClick={() => router.push("/diagnosis-history")}
              >
                {t.viewHistory} →
              </button>
            </article>

            <article className="dashboard-service">
              <div style={{ fontSize: "36px" }}>🌱</div>
              <h3>{t.community}</h3>
              <p>{t.communityDescription}</p>
              <button
                style={greenButton}
                onClick={() => router.push("/community")}
              >
                {t.openCommunity} →
              </button>
            </article>

            <article className="dashboard-service">
              <div style={{ fontSize: "36px" }}>📚</div>
              <h3>{t.knowledge}</h3>
              <p>{t.knowledgeDescription}</p>
              <span className="coming-soon">{t.comingSoon}</span>
            </article>
          </section>
        </div>

        <aside className="dashboard-sidebar">
          {/* COLLAPSIBLE FARMER PROFILE */}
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
                    <p><strong>{t.name}:</strong> {profile?.full_name || "Not provided"}</p>
                    <p><strong>{t.email}:</strong> {email}</p>
                    <p><strong>{t.phone}:</strong> {profile?.phone || "Not provided"}</p>
                    <p><strong>{t.village}:</strong> {profile?.village || "Not provided"}</p>
                    <p><strong>{t.district}:</strong> {profile?.district || "Not provided"}</p>
                    <p><strong>{t.state}:</strong> {profile?.state || "Not provided"}</p>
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
              <p className="notification-error">{notificationMessage}</p>
            ) : notifications.length === 0 ? (
              <p className="notification-empty">{t.noNotifications}</p>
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
      </div>

      <style jsx>{`
        .dashboard-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 330px;
          gap: 24px;
          max-width: 1400px;
          margin: 0 auto;
          padding: 24px;
          align-items: start;
        }

        .dashboard-main {
          min-width: 0;
        }

        .dashboard-sidebar {
          display: flex;
          flex-direction: column;
          gap: 18px;
          position: sticky;
          top: 20px;
        }

        .sidebar-card {
          background: white;
          color: #263b2b;
          border: 1px solid #e1e8e2;
          border-radius: 14px;
          padding: 18px;
          box-shadow: 0 3px 12px rgba(0, 0, 0, 0.05);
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

        @media (max-width: 900px) {
          .dashboard-layout {
            grid-template-columns: 1fr;
          }

          .dashboard-sidebar {
            position: static;
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .dashboard-layout {
            padding: 14px;
          }

          .dashboard-sidebar {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </main>
  );
}
