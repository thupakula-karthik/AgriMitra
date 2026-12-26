# 🌱 AgriMitra – Smart Agriculture Assistant

An AI-powered agriculture platform designed to support farmers with crop health insights, weather updates, mandi market prices and a farming community.

AgriMitra aims to make useful agricultural information more accessible to farmers, with an initial focus on Telangana.

## ✨ Features

- **AI CropDoctor:** Upload crop images to receive AI-generated disease identification suggestions.
- **Weather Updates:** View current weather conditions and a five-day forecast.
- **Mandi Market Prices:** Explore agricultural market prices to support better selling decisions.
- **AgriConnect Community:** Connect with other farmers and share farming questions, experiences and tips.
- **Diagnosis History:** Review previous crop diagnosis records.
- **Farmer Dashboard:** Access the main agriculture features from one place.

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Backend | Python, FastAPI |
| Authentication | Supabase Auth |
| Database | Supabase |
| File Storage | Supabase Storage |
| AI Integration | Google Gemini |
| Weather Data | Open-Meteo |
| Market Data | Government agricultural market data API |
| Deployment | Vercel, Render, Cloudflare Workers |

## 🏗️ Project Structure

```text
AgriMitra/
├── frontend/             # Next.js web application
├── ai-model/             # FastAPI AI backend
├── cloudflare-gemini/    # Cloudflare integration
└── README.md
```

## ⚙️ Getting Started

### Prerequisites

- Node.js
- npm
- Python 3.12+
- Supabase project
- Required API credentials

### 1. Clone the repository

```bash
git clone https://github.com/thupakula-karthik/AgriMitra.git
cd AgriMitra
```

### 2. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### 3. Run the AI backend

Open another terminal:

```bash
cd ai-model
pip install -r requirements.txt
uvicorn main:app --reload
```

Configure the required environment variables before running the application.

## 🔐 Environment Configuration

Keep API keys, database credentials and authentication secrets in environment variables. Never commit real `.env` files or private credentials.

## 🎯 Project Goal

To bring useful digital agriculture services together in one accessible platform and help farmers make more informed decisions.

## 👨‍💻 Developer

**Thupakula Karthik**

- GitHub: https://github.com/thupakula-karthik
- LinkedIn: https://www.linkedin.com/in/karthikkucet/
- Portfolio: https://thupakulakarthik.netlify.app/
- Website Link: https://agrimitratwo.vercel.app

---

*AgriMitra – Technology for smarter farming.*
