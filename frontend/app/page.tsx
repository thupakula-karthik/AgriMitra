
import "./globals.css";

const services = [
  {
    icon: "🌿",
    title: "AI Crop Doctor",
    description:
      "Upload a crop or leaf photograph and get AI-assisted disease identification and educational guidance.",
    link: "/crop-doctor",
    button: "Explore Crop Doctor",
  },
  {
    icon: "👨‍🌾",
    title: "AgriConnect",
    description:
      "Connect with farmers, share farming problems and receive guidance from agricultural experts.",
    link: "/community",
    button: "Join Community",
  },
  {
    icon: "📚",
    title: "Farming Knowledge",
    description:
      "Explore crop guides, disease information and modern agricultural techniques.",
    link: "#learning",
    button: "Start Learning",
  },
];

const crops = [
  { icon: "🌾", name: "Rice", description: "Paddy farming guides" },
  { icon: "🌶️", name: "Chilli", description: "Chilli crop information" },
  { icon: "🍅", name: "Tomato", description: "Tomato crop care" },
  { icon: "🌱", name: "Cotton", description: "Cotton farming guides" },
];

export default function Home() {
  return (
    <main>
      {/* NAVIGATION */}
      <header className="navbar">
        <a href="#" className="logo">
          🌱 Agri<span>Mitra</span>
        </a>

        <nav className="nav-links">
          <a href="#">Home</a>
          <a href="#crop-doctor">Crop Doctor</a>
          <a href="#community">Community</a>
          <a href="#learning">Learn</a>
          <a href="#about">About Us</a>
        </nav>

        <div className="nav-actions">
          <select className="language" aria-label="Select language">
            <option value="en">English</option>
            <option value="te">తెలుగు</option>
            <option value="hi">हिन्दी</option>
          </select>

          <a href="/login" className="login-btn">
            Farmer Login
          </a>

          <a href="/register" className="primary-btn">
            Sign Up
          </a>
        </div>

        {/* MOBILE MENU */}
        <details className="mobile-menu">
          <summary aria-label="Open navigation menu">☰</summary>

          <nav className="mobile-menu-links">
            <a href="#">Home</a>
            <a href="/login">Farmer Login</a>
            <a href="/register">New Farmer? Sign Up</a>
            <a href="/dashboard">Farmer Dashboard</a>
            <a href="#crop-doctor">Crop Doctor</a>
            <a href="#community">Community</a>
            <a href="#learning">Learn</a>
            <a href="#about">About Us</a>
          </nav>
        </details>
      </header>

      {/* HERO SECTION */}
      <section className="hero">
        <div className="hero-content">
          <div className="tagline">
            🌿 SMART TECHNOLOGY FOR SMART FARMING
          </div>

          <h1>
            Grow Better.
            <br />
            <span>Farm Smarter.</span>
          </h1>

          <p>
            Your trusted digital farming companion. Identify crop
            problems, learn modern farming techniques and connect
            with agricultural experts — all in one place.
          </p>

          <div className="hero-buttons">
            <a href="/login" className="primary-btn">
              👨‍🌾 Farmer Login
            </a>

            <a href="/register" className="secondary-btn">
              🌱 Register as a Farmer →
            </a>
          </div>

          <div className="hero-trust">
            <span>✓ Farmer-friendly</span>
            <span>✓ Multiple languages</span>
            <span>✓ Expert support</span>
          </div>
        </div>

        <div className="hero-visual">
          <div className="farm-illustration">
            <div className="sun">☀️</div>
            <div className="cloud">☁️</div>
            <div className="farm-emoji">🌾🌳🌾</div>
            <div className="farm-caption">
              <span>🌱</span>
              Technology meets agriculture
            </div>
          </div>

          <div className="floating-card">
            <span>🌿</span>
            <div>
              <strong>Smart Farming</strong>
              <small>Knowledge at your fingertips</small>
            </div>
          </div>
        </div>
      </section>

      {/* FARMER ACCESS */}
      <section className="section" id="farmer-access">
        <div className="section-heading">
          <span className="eyebrow">WELCOME TO AGRIMITRA</span>
          <h2>Your Farming Journey Starts Here</h2>
          <p>
            Already a member? Login. New to AgriMitra? Create
            your free farmer account.
          </p>

          <div className="hero-buttons">
            <a href="/login" className="primary-btn">
              Farmer Login →
            </a>

            <a href="/register" className="secondary-btn">
              Create New Account →
            </a>
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section className="section" id="services">
        <div className="section-heading">
          <span className="eyebrow">OUR SERVICES</span>
          <h2>Everything Your Farm Needs</h2>
          <p>
            Simple digital tools designed to support farmers
            at every step.
          </p>
        </div>

        <div className="service-grid">
          {services.map((service) => (
            <article className="service-card" key={service.title}>
              <div className="service-icon">{service.icon}</div>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <a href={service.link}>{service.button} →</a>
            </article>
          ))}
        </div>
      </section>

      {/* CROP DOCTOR */}
      <section className="crop-section" id="crop-doctor">
        <div className="crop-content">
          <span className="eyebrow">AI-POWERED AGRICULTURE</span>
          <h2>Worried About Your Crop?</h2>
          <p>
            Get preliminary AI-assisted crop disease information
            by uploading a photograph of your plant or leaf.
          </p>

          <a href="/login" className="primary-btn">
            Login to Use Crop Doctor →
          </a>

          <small>
            AI results are preliminary and should be verified
            by an agricultural expert.
          </small>
        </div>

        <div className="crop-art">
          <div className="leaf-circle">🌿</div>
          <div className="scan-label">🔍 Crop Health Analysis</div>
        </div>
      </section>

      {/* CROPS */}
      <section className="section" id="learning">
        <div className="section-heading">
          <span className="eyebrow">LEARN AND GROW</span>
          <h2>Explore Your Crops</h2>
          <p>
            Discover farming information for popular crops.
          </p>
        </div>

        <div className="crop-grid">
          {crops.map((crop) => (
            <article className="crop-card" key={crop.name}>
              <div className="crop-icon">{crop.icon}</div>
              <h3>{crop.name}</h3>
              <p>{crop.description}</p>
              <a href="/login">Learn More →</a>
            </article>
          ))}
        </div>
      </section>

      {/* COMMUNITY */}
      <section className="community-section" id="community">
        <div>
          <span className="eyebrow">AGRIMITRA COMMUNITY</span>
          <h2>Farmers Grow Better Together.</h2>
          <p>
            Share your farming questions, learn from other
            farmers and connect with agricultural experts.
          </p>

          <a href="/login" className="white-btn">
            Login to Join AgriConnect →
          </a>
        </div>

        <div className="community-art">👨‍🌾 🤝 👩‍🌾</div>
      </section>

      {/* ABOUT */}
      <section className="section about-section" id="about">
        <span className="eyebrow">ABOUT AGRIMITRA</span>
        <h2>Technology for Every Farmer</h2>
        <p>
          Our mission is to make agricultural knowledge,
          crop health information and expert support more
          accessible to farming communities across India.
        </p>
      </section>

      {/* FOOTER */}
      <footer className="footer">
        <div>
          <a href="#" className="logo footer-logo">
            🌱 Agri<span>Mitra</span>
          </a>
          <p>Identify. Learn. Connect. Grow.</p>
        </div>

        <div className="footer-links">
          <a href="/login">Farmer Login</a>
          <a href="/register">Farmer Sign Up</a>
          <a href="/dashboard">Dashboard</a>
          <a href="#services">Services</a>
          <a href="#about">About</a>
        </div>

        <p className="copyright">
          © 2026 AgriMitra. Built for a smarter farming future.
        </p>
      </footer>
    </main>
  );
}
