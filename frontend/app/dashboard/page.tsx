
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
  actor_id: string | null;
  recipient_id?: string;
  post_id: string | null;
  comment_id: string | null;
  notification_type: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [profile, setProfile] = useState<FarmerProfile | null>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [message, setMessage] = useState("");

  const [notifications, setNotifications] = useState<
    CommunityNotification[]
  >([]);
  const [notificationLoading, setNotificationLoading] = useState(true);
  const [notificationMessage, setNotificationMessage] = useState("");
  const [updatingNotification, setUpdatingNotification] = useState<string | null>(
    null
  );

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

        async function loadNotifications() {
          const { data: notificationData, error } = await supabase
            .from("community_notifications")
            .select("*")
            .eq("recipient_id", user!.id)
            .order("created_at", { ascending: false })
            .limit(5);

          if (!active) return;

          if (error) {
            setNotificationMessage(error.message);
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
              filter: `recipient_id=eq.${user!.id}`,
            },
            () => {
              loadNotifications();
            }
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
        if (active) {
          setLoading(false);
        }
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

  async function markNotificationRead(notification: CommunityNotification) {
    if (notification.is_read || updatingNotification) {
      return;
    }

    setUpdatingNotification(notification.id);

    const { error } = await supabase
      .from("community_notifications")
      .update({ is_read: true })
      .eq("id", notification.id)
      .eq("recipient_id", (await supabase.auth.getUser()).data.user?.id);

    if (error) {
      setNotificationMessage(error.message);
      setUpdatingNotification(null);
      return;
    }

    setNotifications((previous) =>
      previous.map((item) =>
        item.id === notification.id
          ? { ...item, is_read: true }
          : item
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
    (notification) => !notification.is_read
  ).length;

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

  function notificationIcon(type: string) {
    if (type === "like") return "❤️";
    if (type === "reply") return "↩️";
    if (type === "comment") return "💬";
    return "🔔";
  }

  function formatNotificationDate(date: string) {
    return new Date(date).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <main className="dashboard-page">
      <header className="dashboard-header">
        <div className="dashboard-logo">🌱 AgriMitra</div>

        <button
          className="logout-button"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? "Logging out..." : "Logout"}
        </button>
      </header>

      {message && (
        <div className="dashboard-message">{message}</div>
      )}

      <div className="dashboard-layout">
        {/* MAIN DASHBOARD CONTENT */}
        <div className="dashboard-main">
          <section className="dashboard-welcome">
            <p className="dashboard-label">FARMER DASHBOARD</p>

            <h1>Welcome, {farmerName}! 🌾</h1>

            <p>Identify. Learn. Connect. Grow.</p>

            <p>Your smart agriculture journey starts here.</p>
          </section>

          <h2 className="services-heading">
            Explore AgriMitra Services 🌱
          </h2>

          <section className="dashboard-services">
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

            <article className="dashboard-service">
              <div style={{ fontSize: "36px" }}>📚</div>

              <h3>Farming Knowledge</h3>

              <p>
                Learn about crops, soil health, irrigation,
                fertilizers, pest management, and modern farming.
              </p>

              <span className="coming-soon">Coming Soon</span>
            </article>
          </section>
        </div>

        {/* RIGHT SIDE PROFILE AND NOTIFICATIONS */}
        <aside className="dashboard-sidebar">
          <section className="profile-card">
            <div className="profile-avatar">👨‍🌾</div>

            <h2>Farmer Profile</h2>

            <p>
              <strong>Name:</strong>{" "}
              {profile?.full_name || "Not provided"}
            </p>

            <p>
              <strong>Email:</strong> {email || "Not available"}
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
              <strong>Language:</strong>{" "}
              {profile?.preferred_language || "Not provided"}
            </p>
          </section>

          <section className="dashboard-notifications">
            <div className="notification-heading">
              <h2>🔔 Notifications</h2>

              {unreadCount > 0 && (
                <span className="notification-count">
                  {unreadCount} New
                </span>
              )}
            </div>

            {notificationLoading ? (
              <p className="notification-empty">
                Loading notifications...
              </p>
            ) : notificationMessage ? (
              <p className="notification-error">
                {notificationMessage}
              </p>
            ) : notifications.length === 0 ? (
              <p className="notification-empty">
                No notifications yet. Updates from AgriConnect will
                appear here.
              </p>
            ) : (
              <div className="notification-list">
                {notifications.map((notification) => (
                  <button
                    key={notification.id}
                    className={`notification-item ${
                      notification.is_read ? "read" : "unread"
                    }`}
                    onClick={() =>
                      markNotificationRead(notification)
                    }
                    disabled={updatingNotification === notification.id}
                  >
                    <span className="notification-icon">
                      {notificationIcon(
                        notification.notification_type
                      )}
                    </span>

                    <span className="notification-details">
                      <span className="notification-message">
                        {notification.message}
                      </span>

                      <span className="notification-date">
                        {formatNotificationDate(
                          notification.created_at
                        )}
                      </span>

                      <span className="notification-status">
                        {notification.is_read
                          ? "Read"
                          : updatingNotification === notification.id
                          ? "Updating..."
                          : "New — click to mark read"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              className="view-community-button"
              onClick={() => router.push("/community")}
            >
              View AgriConnect →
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
          gap: 20px;
          position: sticky;
          top: 20px;
        }

        .profile-card,
        .dashboard-notifications {
          background: #ffffff;
          border: 1px solid #e1e8e2;
          border-radius: 14px;
          padding: 20px;
          box-shadow: 0 3px 12px rgba(0, 0, 0, 0.05);
          color: #263b2b;
        }

        .profile-card h2,
        .dashboard-notifications h2 {
          color: #176b36;
          font-size: 19px;
          margin: 8px 0 16px;
        }

        .profile-card p {
          font-size: 13px;
          line-height: 1.5;
          overflow-wrap: anywhere;
          margin: 10px 0;
        }

        .profile-avatar {
          font-size: 42px;
          text-align: center;
        }

        .notification-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .notification-count {
          background: #e5f5e9;
          color: #176b36;
          border-radius: 20px;
          padding: 5px 9px;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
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

        .notification-icon {
          font-size: 19px;
        }

        .notification-details {
          display: flex;
          flex-direction: column;
          gap: 5px;
          min-width: 0;
        }

        .notification-message {
          font-size: 13px;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }

        .notification-date,
        .notification-status {
          font-size: 11px;
          color: #68766b;
        }

        .notification-status {
          color: #176b36;
          font-weight: 600;
        }

        .notification-empty,
        .notification-error {
          font-size: 13px;
          line-height: 1.5;
          color: #68766b;
        }

        .notification-error {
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
