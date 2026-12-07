
"use client";

import { useState } from "react";
import { createClient } from "../../lib/supabase/client";

export default function RegisterPage() {
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    phone: "",
    village: "",
    district: "",
    state: "Telangana",
    preferred_language: "te",
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    const supabase = createClient();

    const { data, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: {
          full_name: form.full_name,
          phone: form.phone,
          village: form.village,
          district: form.district,
          state: form.state,
          preferred_language: form.preferred_language,
        },
      },
    });

    setLoading(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    if (data.session) {
      setMessage("Registration successful!");
    } else {
      setMessage("Please check your email to confirm your account.");
    }
  }

  async function resendConfirmation() {
    if (!form.email) {
      setMessage("Please enter your registered email address first.");
      return;
    }

    setResending(true);
    setMessage("");

    const supabase = createClient();

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: form.email,
    });

    setResending(false);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("A new confirmation email has been sent. Please check your inbox.");
    }
  }

  return (
    <main className="register-page">
      <form className="register-card" onSubmit={handleSubmit}>
        <h1>Join AgriMitra 🌱</h1>
        <p>Create your farmer account</p>

        <label>Full Name</label>
        <input name="full_name" value={form.full_name} onChange={handleChange} required />

        <label>Email Address</label>
        <input name="email" type="email" value={form.email} onChange={handleChange} required />

        <label>Password</label>
        <input name="password" type="password" minLength={8} value={form.password} onChange={handleChange} required />

        <label>Phone Number</label>
        <input name="phone" type="tel" value={form.phone} onChange={handleChange} />

        <label>Village</label>
        <input name="village" value={form.village} onChange={handleChange} />

        <label>District</label>
        <input name="district" value={form.district} onChange={handleChange} />

        <label>State</label>
        <input name="state" value={form.state} onChange={handleChange} required />

        <label>Preferred Language</label>
        <select name="preferred_language" value={form.preferred_language} onChange={handleChange}>
          <option value="te">Telugu</option>
          <option value="hi">Hindi</option>
          <option value="en">English</option>
        </select>

        <button type="submit" disabled={loading}>
          {loading ? "Creating Account..." : "Create Account"}
        </button>

        <button
          type="button"
          onClick={resendConfirmation}
          disabled={resending}
          className="resend-button"
        >
          {resending ? "Sending..." : "Resend Confirmation Email"}
        </button>

        {message && <p className="register-message">{message}</p>}

        <p className="login-link">
          Already registered? <a href="/login">Login here</a>
        </p>
      </form>
    </main>
  );
}
