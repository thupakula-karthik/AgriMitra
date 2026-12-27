<div align="center">

# 🌾 AgriMitra
### SMART AGRICULTURE • AI-ASSISTED CROP INSIGHTS • FARMER CONNECTIVITY

**A digital agriculture companion designed to bring essential farming information into one place, with an initial focus on Telangana.**

[![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)

</div>

---

## 🎬 The idea

Farmers often need to check crop health, weather conditions, market prices and practical farming information across different sources. **AgriMitra explores how these useful services can be brought together through a single, accessible web platform.**

The project is being shaped around the information needs of farmers in Telangana. AI-generated crop suggestions are intended as decision support—not a replacement for expert agricultural advice.

## ✨ Platform at a glance

| Feature | What it helps users do |
|---|---|
| 🩺 **AI CropDoctor** | Upload a crop image and receive AI-generated disease suggestions. |
| 🌦️ **Weather Updates** | Check current conditions and a five-day forecast. |
| 📈 **Mandi Market Prices** | Explore available agricultural market prices. |
| 🤝 **AgriConnect** | Share farming questions, experiences and tips with a community. |
| 🗂️ **Diagnosis History** | Review previous crop diagnosis records. |
| 👨‍🌾 **Farmer Dashboard** | Reach the platform's main features from one place. |

## 🧭 How the platform is organised

```mermaid
flowchart TD
    A["Farmer"] --> B["AgriMitra Web App"]
    B --> C["Farmer Dashboard"]
    C --> D["AI CropDoctor"]
    C --> E["Weather Updates"]
    C --> F["Mandi Prices"]
    C --> G["AgriConnect"]
    C --> H["Diagnosis History"]
    D --> I["AI Diagnosis Service"]
    E --> J["Weather Data Source"]
    F --> K["Agricultural Market Data"]
    G --> L["Community & Database"]
    H --> L
```

## 🏗️ Technology architecture

```mermaid
flowchart LR
    U["Web User"] --> FE["Next.js / React / TypeScript"]
    FE --> SB["Supabase Auth, Database & Storage"]
    FE --> API["FastAPI Service"]
    API --> AI["Gemini AI Integration"]
    FE --> WX["Open-Meteo"]
    FE --> M["Market Data API / Worker"]
```

| Layer | Technologies |
|---|---|
| Web application | Next.js, React, TypeScript |
| AI service | Python, FastAPI, Google Gemini integration |
| Authentication and database | Supabase |
| Image storage | Supabase Storage |
| Weather information | Open-Meteo |
| Market information | Government agricultural market data source |
| Supporting integration | Cloudflare Workers |

## 🗂️ Repository layout

```text
AgriMitra/
├── frontend/          # Next.js web application
├── ai-model/          # FastAPI AI service
├── cloudflare-gemini/ # Supporting integration
└── README.md
```

## 🚀 Run locally

### Requirements
- Node.js and npm
- Python 3.12+
- A configured Supabase project
- Required service credentials

### Frontend

```bash
git clone https://github.com/thupakula-karthik/AgriMitra.git
cd AgriMitra/frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

### AI service

In a separate terminal:

```bash
cd ai-model
pip install -r requirements.txt
uvicorn main:app --reload
```

Configure the required environment variables for the frontend and backend before running. Never commit real credentials or `.env` files.

## 🔭 Project direction

The current focus is the core farmer-facing experience: crop insights, weather, market information, community and diagnosis history. Data availability and third-party service uptime can affect individual features.

## 👨‍💻 Developer

**Thupakula Karthik** · [GitHub](https://github.com/thupakula-karthik) · [LinkedIn](https://www.linkedin.com/in/karthikkucet/)

---

<div align="center">

**AgriMitra — Technology for more informed farming.** 🌱

</div>
