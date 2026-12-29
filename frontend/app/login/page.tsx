
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    setLoading(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <a
            href="/"
            style={{
              textDecoration: "none",
              fontSize: "25px",
              fontWeight: 800,
              color: "inherit",
            }}
          >
            🌱 AgriMitra
          </a>

          <h1 style={{ marginTop: "20px" }}>
            Welcome Back, Farmer! 👨‍🌾
          </h1>

          <p>
            Sign in to access your farm, crops and farming tools.
          </p>
        </div>

        <form onSubmit={handleLogin}>
          <label htmlFor="email">Email Address</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your registered email"
            autoComplete="email"
            required
            disabled={loading}
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            disabled={loading}
          />

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Login to AgriMitra →"}
          </button>

          {message && (
            <p
              className="login-message"
              role="alert"
              aria-live="polite"
            >
              {message}
            </p>
          )}
        </form>

        <p className="register-link">
          New to AgriMitra?{" "}
          <a href="/register">Create your free farmer account</a>
        </p>

        <a className="home-link" href="/">
          ← Back to Home
        </a>

        <p
          style={{
            textAlign: "center",
            fontSize: "12px",
            marginTop: "22px",
            opacity: 0.7,
          }}
        >
          Your farming journey starts with AgriMitra.
        </p>
      </div>
    </main>
  );
}
