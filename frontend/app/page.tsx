
import "./globals.css";

const services = [
  {
    icon: "🌿",
    title: "AI Crop Doctor",
    description:
      "Upload a crop or leaf photograph to receive preliminary AI-assisted disease information and guidance.",
    link: "/crop-doctor",
    button: "Explore Crop Doctor",
  },
  {
    icon: "👨‍🌾",
    title: "AgriConnect",
    description:
      "Connect with fellow farmers, share farming questions and learn through community discussions.",
    link: "/community",
    button: "Join Community",
  },
  {
    icon: "📚",
    title: "Farming Knowledge",
    description:
      "Explore crop guides, disease information and modern agricultural practices.",
    link: "#learning",
    button: "Start Learning",
  },
];

const crops = [
  { icon: "🌾", name: "Rice", description: "Paddy farming information and crop care" },
  { icon: "🌶️", name: "Chilli", description: "Chilli crop information and guidance" },
  { icon: "🍅", name: "Tomato", description: "Tomato crop care and growing tips" },
  { icon: "🌱", name: "Cotton", description: "Cotton farming and crop management" },
];

const benefits = [
  {
    icon: "🩺",
    title: "Understand Crop Problems",
    description:
      "Get preliminary crop health information using AI-assisted image analysis.",
  },
  {
    icon: "🗺️",
    title: "Organise Your Farm",
    description:
      "Keep your farm and field details organised and manage crop information.",
  },
  {
    icon: "📅",
    title: "Plan Farming Activities",
    description:
      "Use a crop calendar to view important crop dates and farming activities.",
  },
  {
    icon: "🤝",
    title: "Learn Together",
    description:
      "Connect with the farming community and exchange useful knowledge.",
  },
];

const steps = [
  {
    number: "01",
    title: "Create Your Account",
    description: "Register for your free AgriMitra farmer account.",
  },
  {
    number: "02",
    title: "Add Your Farm",
    description: "Organise your farm, fields and crop information.",
  },
  {
    number: "03",
    title: "Explore Your Tools",
    description: "Use crop health guidance, calendar and community features.",
  },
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

        <details className="mobile-menu">
          <summary aria-label="Open navigation menu">☰</summary>
          <nav className="mobile-menu-links">
            <a href="#">Home</a>
            <a href="/login">Farmer Login</a>
            <a href="/register">New Farmer? Sign Up</a>
            <a href="#crop-doctor">Crop Doctor</a>
            <a href="#community">Community</a>
            <a href="#learning">Learn</a>
            <a href="#about">About Us</a>
          </nav>
        </details>
      </header>

      {/* HERO */}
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
            Farming involves many decisions. AgriMitra brings useful digital
            farming tools together to help you understand crop problems,
            organise your farm, plan activities and connect with other farmers.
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
            <span>✓ Farmer-friendly tools</span>
            <span>✓ Farm management</span>
            <span>✓ Community learning</span>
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
          <span className="eyebrow">YOUR FARMING COMPANION</span>
          <h2>One Place for Your Farming Journey</h2>
          <p>
            Whether you want to learn about crop health, organise your fields
            or connect with other farmers, AgriMitra brings helpful tools
            together in one platform.
          </p>

          <div className="hero-buttons">
            <a href="/login" className="primary-btn">
              Login to Your Account →
            </a>
            <a href="/register" className="secondary-btn">
              Create a Free Account →
            </a>
          </div>
        </div>
      </section>

      {/* FARMER BENEFITS */}
      <section className="section" id="benefits">
        <div className="section-heading">
          <span className="eyebrow">WHY AGRIMITRA</span>
          <h2>Useful Tools for Everyday Farming</h2>
          <p>
            Explore practical features designed to support different stages
            of your farming journey.
          </p>
        </div>

        <div className="service-grid">
          {benefits.map((benefit) => (
            <article className="service-card" key={benefit.title}>
              <div className="service-icon">{benefit.icon}</div>
              <h3>{benefit.title}</h3>
              <p>{benefit.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* SERVICES */}
      <section className="section" id="services">
        <div className="section-heading">
          <span className="eyebrow">OUR SERVICES</span>
          <h2>Explore AgriMitra Services</h2>
          <p>
            Digital tools and learning resources to help you make more
            informed farming decisions.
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
            Upload a photograph of a plant or leaf to get preliminary
            AI-assisted crop disease information. Use the information as a
            starting point and verify important decisions with an agricultural
            expert.
          </p>

          <a href="/login" className="primary-btn">
            Login to Use Crop Doctor →
          </a>

          <small>
            AI results are preliminary and should be verified by an
            agricultural expert.
          </small>
        </div>

        <div className="crop-art">
          <div className="leaf-circle">🌿</div>
          <div className="scan-label">🔍 Crop Health Analysis</div>
        </div>
      </section>

      {/* CROP FORMS / CROP INFORMATION */}
      <section className="section" id="learning">
        <div className="section-heading">
          <span className="eyebrow">LEARN AND GROW</span>
          <h2>Explore Your Crops</h2>
          <p>
            Discover useful information about popular crops and learn how
            AgriMitra can help you organise your crop journey.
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

        {/* FARM MANAGEMENT BUTTONS */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "16px",
            marginTop: "36px",
          }}
        >
          <a href="/login" className="primary-btn">
            🗺️ My Farms →
          </a>
         <a href="/crop-calendar" className="secondary-btn">
  📅 Crop Calendar →
</a>
        </div>

        <p style={{ textAlign: "center", marginTop: "14px" }}>
          Login to access your personal farm details and crop schedule.
        </p>
      </section>

      {/* HOW IT WORKS */}
      <section className="section" id="how-it-works">
        <div className="section-heading">
          <span className="eyebrow">GETTING STARTED</span>
          <h2>Start Your AgriMitra Journey in Three Steps</h2>
          <p>
            Getting started is simple. Create an account and explore the
            farming tools available in your dashboard.
          </p>
        </div>

        <div className="service-grid">
          {steps.map((step) => (
            <article className="service-card" key={step.number}>
              <div className="service-icon">{step.number}</div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>

        <div className="hero-buttons" style={{ justifyContent: "center" }}>
          <a href="/register" className="primary-btn">
            Get Started — Sign Up →
          </a>
        </div>
      </section>

      {/* COMMUNITY */}
      <section className="community-section" id="community">
        <div>
          <span className="eyebrow">AGRIMITRA COMMUNITY</span>
          <h2>Farmers Grow Better Together.</h2>
          <p>
            Share your farming questions, learn from other farmers and
            connect through community discussions.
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
          AgriMitra aims to make agricultural knowledge, preliminary crop
          health information, farm organisation and community support more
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
          <a href="#services">Services</a>
          <a href="#learning">Explore Crops</a>
          <a href="#about">About</a>
        </div>

        <p className="copyright">
          © 2026 AgriMitra. Built for a smarter farming future.
        </p>
      </footer>
    </main>
  );
}
