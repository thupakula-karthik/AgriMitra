
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

type Language = "en" | "te";

type Crop = {
  id: string;
  field_id: string;
  crop_name: string;
  crop_variety: string | null;
  season: string | null;
  sowing_date: string | null;
  expected_harvest_date: string | null;
  status: string;
  growth_stage: string | null;
};

type Field = {
  id: string;
  farm_id: string;
  field_name: string;
};

type Farm = {
  id: string;
  farm_name: string;
  village: string | null;
  district: string | null;
};

type Activity = {
  id: string;
  field_id: string;
  activity_type: string;
  activity_date: string;
  description: string | null;
  quantity: number | null;
  quantity_unit: string | null;
};

type CalendarEvent = {
  id: string;
  date: string;
  kind: "sowing" | "harvest" | "activity";
  title: string;
  detail: string;
  field: string;
  crop: string;
};

const copy = {
  en: {
    back: "← Dashboard",
    eyebrow: "PLAN YOUR FARMING",
    title: "Crop Calendar",
    intro: "Keep track of sowing, harvest dates and field activities in one place.",
    today: "Today",
    previous: "Previous month",
    next: "Next month",
    upcoming: "Upcoming reminders",
    events: "Selected day",
    all: "All events",
    noEvents: "No events on this day.",
    noCrops: "No crop records yet",
    noCropsText: "Add a crop in My Farms & Fields to see its dates here.",
    openFarms: "Open My Farms",
    loading: "Loading your crop calendar…",
    error: "We couldn't load your calendar.",
    retry: "Try again",
    sowing: "Sowing",
    harvest: "Expected harvest",
    activity: "Farm activity",
    active: "Active crops",
    planned: "Planned crops",
    harvested: "Harvested",
    activities: "Activities",
    overdue: "Overdue",
    days: "days",
    todayLabel: "Today",
    field: "Field",
    farm: "Farm",
    crop: "Crop",
    season: "Season",
    stage: "Growth stage",
    noUpcoming: "No upcoming reminders. Your calendar is clear!",
    legendSowing: "Sowing",
    legendHarvest: "Harvest",
    legendActivity: "Activity",
    viewAll: "View all dates",
    language: "తెలుగు",
  },
  te: {
    back: "← డాష్‌బోర్డ్",
    eyebrow: "మీ వ్యవసాయ ప్రణాళిక",
    title: "పంట క్యాలెండర్",
    intro: "విత్తనాలు, కోత తేదీలు మరియు పొలం పనులను ఒకేచోట చూడండి.",
    today: "ఈ రోజు",
    previous: "మునుపటి నెల",
    next: "తదుపరి నెల",
    upcoming: "రాబోయే గుర్తింపులు",
    events: "ఎంచుకున్న రోజు",
    all: "అన్ని కార్యక్రమాలు",
    noEvents: "ఈ రోజుకు కార్యక్రమాలు లేవు.",
    noCrops: "ఇంకా పంట వివరాలు లేవు",
    noCropsText: "ఇక్కడ తేదీలు చూడటానికి నా పొలాలు పేజీలో పంటను జోడించండి.",
    openFarms: "నా పొలాలు తెరవండి",
    loading: "పంట క్యాలెండర్ లోడ్ అవుతోంది…",
    error: "క్యాలెండర్ వివరాలు లోడ్ కాలేదు.",
    retry: "మళ్లీ ప్రయత్నించండి",
    sowing: "విత్తే తేదీ",
    harvest: "అంచనా కోత",
    activity: "పొలం పని",
    active: "ప్రస్తుతం పంటలు",
    planned: "ప్రణాళిక పంటలు",
    harvested: "కోత పూర్తైనవి",
    activities: "పనులు",
    overdue: "గడువు దాటినవి",
    days: "రోజులు",
    todayLabel: "ఈ రోజు",
    field: "పొలం",
    farm: "వ్యవసాయ క్షేత్రం",
    crop: "పంట",
    season: "సీజన్",
    stage: "పెరుగుదల దశ",
    noUpcoming: "రాబోయే గుర్తింపులు లేవు.",
    legendSowing: "విత్తడం",
    legendHarvest: "కోత",
    legendActivity: "పని",
    viewAll: "అన్ని తేదీలు",
    language: "English",
  },
};

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const parseDate = (value: string) =>
  new Date(`${value.slice(0, 10)}T12:00:00`);

const prettyDate = (value: string, locale: string) =>
  parseDate(value).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export default function CropCalendarPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [language, setLanguage] = useState<Language>("en");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [crops, setCrops] = useState<Crop[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);

  // Static initial values avoid reading the current time during prerender.
  const [month, setMonth] = useState(() => new Date(2000, 0, 1));
  const [selectedDate, setSelectedDate] = useState("");
  const [today, setToday] = useState("");

  const t = copy[language];

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("preferred_language")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.preferred_language === "te") {
        setLanguage("te");
      }

      const [farmResult, cropResult] = await Promise.all([
        supabase
          .from("farms")
          .select("id,farm_name,village,district")
          .eq("user_id", user.id),

        supabase
          .from("field_crop_records")
          .select(
            "id,field_id,crop_name,crop_variety,season,sowing_date,expected_harvest_date,status,growth_stage"
          )
          .eq("user_id", user.id)
          .order("sowing_date", { ascending: true }),
      ]);

      if (farmResult.error) throw farmResult.error;
      if (cropResult.error) throw cropResult.error;

      const farmRows = (farmResult.data || []) as Farm[];
      const farmIds = farmRows.map((farm) => farm.id);

      let fieldRows: Field[] = [];

      if (farmIds.length) {
        const { data, error: fieldError } = await supabase
          .from("farm_fields")
          .select("id,farm_id,field_name")
          .eq("user_id", user.id)
          .in("farm_id", farmIds);

        if (fieldError) throw fieldError;

        fieldRows = (data || []) as Field[];
      }

      const fieldIds = fieldRows.map((field) => field.id);

      let activityRows: Activity[] = [];

      if (fieldIds.length) {
        const { data, error: activityError } = await supabase
          .from("farm_activities")
          .select(
            "id,field_id,activity_type,activity_date,description,quantity,quantity_unit"
          )
          .eq("user_id", user.id)
          .in("field_id", fieldIds)
          .order("activity_date", { ascending: true });

        if (activityError) throw activityError;

        activityRows = (data || []) as Activity[];
      }

      setFarms(farmRows);
      setFields(fieldRows);
      setCrops((cropResult.data || []) as Crop[]);
      setActivities(activityRows);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load calendar data."
      );
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  // Read today's date only after the component mounts in the browser.
  useEffect(() => {
    const currentDate = new Date();
    const currentKey = dateKey(currentDate);

    setToday(currentKey);
    setMonth(
      new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
    );
    setSelectedDate(currentKey);

    void load();
  }, [load]);

  // Convert crop records and farm activities into calendar events.
  const events = useMemo(() => {
    const result: CalendarEvent[] = [];
    const fieldMap = new Map(fields.map((field) => [field.id, field]));

    for (const crop of crops) {
      const field = fieldMap.get(crop.field_id);
      const fieldName = field?.field_name || "Field";

      if (crop.sowing_date) {
        result.push({
          id: `${crop.id}-sow`,
          date: crop.sowing_date.slice(0, 10),
          kind: "sowing",
          title: "Sowing",
          detail: `${crop.crop_name}${
            crop.crop_variety ? ` · ${crop.crop_variety}` : ""
          }`,
          field: fieldName,
          crop: crop.crop_name,
        });
      }

      if (
        crop.expected_harvest_date &&
        crop.status !== "harvested" &&
        crop.status !== "cancelled"
      ) {
        result.push({
          id: `${crop.id}-harvest`,
          date: crop.expected_harvest_date.slice(0, 10),
          kind: "harvest",
          title: "Expected harvest",
          detail: crop.crop_name,
          field: fieldName,
          crop: crop.crop_name,
        });
      }
    }

    for (const activity of activities) {
      const fieldName =
        fieldMap.get(activity.field_id)?.field_name || "Field";

      result.push({
        id: activity.id,
        date: activity.activity_date.slice(0, 10),
        kind: "activity",
        title: activity.activity_type.replace(/_/g, " "),
        detail:
          activity.description ||
          activity.activity_type.replace(/_/g, " "),
        field: fieldName,
        crop: "",
      });
    }

    return result.sort((a, b) => a.date.localeCompare(b.date));
  }, [crops, fields, activities]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();

    for (const event of events) {
      map.set(event.date, [
        ...(map.get(event.date) || []),
        event,
      ]);
    }

    return map;
  }, [events]);

  const selectedEvents = eventsByDate.get(selectedDate) || [];

  const upcoming = events
    .filter((event) => event.kind !== "activity" && event.date >= today)
    .slice(0, 6);

  const overdue = events.filter(
    (event) => event.kind === "harvest" && today !== "" && event.date < today
  ).length;

  const activeCount = crops.filter(
    (crop) => crop.status === "active"
  ).length;

  const plannedCount = crops.filter(
    (crop) => crop.status === "planned"
  ).length;

  const harvestedCount = crops.filter(
    (crop) => crop.status === "harvested"
  ).length;

  const locale = language === "te" ? "te-IN" : "en-IN";

  const monthLabel = month.toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });

  const firstDay = new Date(
    month.getFullYear(),
    month.getMonth(),
    1
  ).getDay();

  const daysInMonth = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0
  ).getDate();

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  while (cells.length % 7) {
    cells.push(null);
  }

  const weekdays =
    language === "te"
      ? ["ఆది", "సోమ", "మంగళ", "బుధ", "గురు", "శుక్ర", "శని"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function changeMonth(amount: number) {
    const next = new Date(
      month.getFullYear(),
      month.getMonth() + amount,
      1
    );

    setMonth(next);
    setSelectedDate(
      dateKey(new Date(next.getFullYear(), next.getMonth(), 1))
    );
  }

  function goToToday() {
    if (!today) return;

    const currentDate = parseDate(today);

    setMonth(
      new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
    );

    setSelectedDate(today);
  }

  if (loading) {
    return (
      <main className="cc-page">
        <div className="cc-loading">
          <span className="cc-brand">🌿 AgriMitra</span>
          <p>{t.loading}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="cc-page">
      <header className="cc-topbar">
        <button
          className="cc-back"
          onClick={() => router.push("/dashboard")}
        >
          {t.back}
        </button>

        <button
          className="cc-brand"
          onClick={() => router.push("/dashboard")}
        >
          🌿 AGRIMITRA
        </button>

        <button
          className="cc-language"
          onClick={() =>
            setLanguage((value) => (value === "en" ? "te" : "en"))
          }
        >
          {t.language}
        </button>
      </header>

      <div className="cc-wrap">
        <section className="cc-hero">
          <div>
            <span className="cc-eyebrow">{t.eyebrow}</span>
            <h1>🌱 {t.title}</h1>
            <p>{t.intro}</p>
          </div>

          <div className="cc-hero-art" aria-hidden="true">
            🗓️
          </div>
        </section>

        {error && (
          <div className="cc-error">
            {t.error} <span>{error}</span>
            <button onClick={() => void load()}>{t.retry}</button>
          </div>
        )}

        <section className="cc-stats">
          <article>
            <span>🌿</span>
            <small>{t.active}</small>
            <strong>{activeCount}</strong>
          </article>

          <article>
            <span>📝</span>
            <small>{t.planned}</small>
            <strong>{plannedCount}</strong>
          </article>

          <article>
            <span>🧺</span>
            <small>{t.harvested}</small>
            <strong>{harvestedCount}</strong>
          </article>

          <article>
            <span>⏰</span>
            <small>{t.overdue}</small>
            <strong>{overdue}</strong>
          </article>
        </section>

        {crops.length === 0 ? (
          <section className="cc-empty">
            <div>🌾</div>
            <h2>{t.noCrops}</h2>
            <p>{t.noCropsText}</p>
            <button onClick={() => router.push("/my-farms")}>
              {t.openFarms}
            </button>
          </section>
        ) : (
          <div className="cc-layout">
            <section className="cc-calendar-card">
              <div className="cc-month-head">
                <div>
                  <span className="cc-eyebrow">{t.all}</span>
                  <h2>{monthLabel}</h2>
                </div>

                <div className="cc-month-actions">
                  <button
                    aria-label={t.previous}
                    onClick={() => changeMonth(-1)}
                  >
                    ‹
                  </button>

                  <button onClick={goToToday}>{t.today}</button>

                  <button
                    aria-label={t.next}
                    onClick={() => changeMonth(1)}
                  >
                    ›
                  </button>
                </div>
              </div>

              <div className="cc-weekdays">
                {weekdays.map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>

              <div className="cc-days">
                {cells.map((day, index) => {
                  if (!day) {
                    return (
                      <div
                        className="cc-day cc-blank"
                        key={`blank-${index}`}
                      />
                    );
                  }

                  const key = dateKey(
                    new Date(
                      month.getFullYear(),
                      month.getMonth(),
                      day
                    )
                  );

                  const dayEvents = eventsByDate.get(key) || [];

                  const kinds = [
                    ...new Set(dayEvents.map((event) => event.kind)),
                  ];

                  return (
                    <button
                      key={key}
                      className={`cc-day ${
                        key === selectedDate ? "selected" : ""
                      } ${key === today ? "is-today" : ""}`}
                      onClick={() => setSelectedDate(key)}
                      aria-label={`${day}, ${dayEvents.length} events`}
                    >
                      <span className="cc-day-number">{day}</span>

                      <span className="cc-dots">
                        {kinds.includes("sowing") && (
                          <i className="dot-sowing" />
                        )}

                        {kinds.includes("harvest") && (
                          <i className="dot-harvest" />
                        )}

                        {kinds.includes("activity") && (
                          <i className="dot-activity" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="cc-legend">
                <span>
                  <i className="dot-sowing" />
                  {t.legendSowing}
                </span>

                <span>
                  <i className="dot-harvest" />
                  {t.legendHarvest}
                </span>

                <span>
                  <i className="dot-activity" />
                  {t.legendActivity}
                </span>
              </div>
            </section>

            <aside className="cc-side">
              <section className="cc-panel">
                <div className="cc-panel-title">
                  <div>
                    <span className="cc-eyebrow">{t.events}</span>
                    <h2>
                      {selectedDate
                        ? prettyDate(selectedDate, locale)
                        : t.events}
                    </h2>
                  </div>

                  <span className="cc-count">
                    {selectedEvents.length}
                  </span>
                </div>

                {selectedEvents.length ? (
                  <div className="cc-event-list">
                    {selectedEvents.map((event) => (
                      <article className="cc-event" key={event.id}>
                        <span
                          className={`cc-event-icon ${event.kind}`}
                        >
                          {event.kind === "sowing"
                            ? "🌱"
                            : event.kind === "harvest"
                              ? "🌾"
                              : "🧑‍🌾"}
                        </span>

                        <div>
                          <strong>
                            {event.kind === "sowing"
                              ? t.sowing
                              : event.kind === "harvest"
                                ? t.harvest
                                : event.title}
                          </strong>

                          <p>{event.detail}</p>

                          <small>
                            {t.field}: {event.field}
                          </small>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="cc-muted cc-no-events">
                    {t.noEvents}
                  </p>
                )}
              </section>

              <section className="cc-panel">
                <div className="cc-panel-title">
                  <div>
                    <span className="cc-eyebrow">{t.upcoming}</span>
                    <h2>{t.upcoming}</h2>
                  </div>

                  <span>🔔</span>
                </div>

                {upcoming.length ? (
                  <div className="cc-upcoming">
                    {upcoming.map((event) => (
                      <button
                        key={event.id}
                        onClick={() => {
                          const date = parseDate(event.date);

                          setMonth(
                            new Date(
                              date.getFullYear(),
                              date.getMonth(),
                              1
                            )
                          );

                          setSelectedDate(event.date);
                        }}
                      >
                        <span
                          className={`cc-mini-dot ${event.kind}`}
                        />

                        <span>
                          <strong>{event.crop || event.title}</strong>

                          <small>
                            {event.kind === "sowing"
                              ? t.sowing
                              : t.harvest}{" "}
                            · {event.field}
                          </small>
                        </span>

                        <time>
                          {prettyDate(event.date, locale)}
                        </time>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="cc-muted">{t.noUpcoming}</p>
                )}
              </section>
            </aside>
          </div>
        )}

        <footer className="cc-footer">
          <span>🌿 AgriMitra</span>

          <span>
            {t.activities}: {activities.length} · {t.farm}: {farms.length}
          </span>

          <button onClick={() => router.push("/my-farms")}>
            {t.openFarms} →
          </button>
        </footer>
      </div>

      <style jsx>{`
        .cc-page {
          min-height: 100vh;
          background: #f5f8f4;
          color: #20372a;
          font-family: Arial, sans-serif;
        }

        .cc-topbar {
          height: 66px;
          padding: 0 max(5vw, 20px);
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #fff;
          border-bottom: 1px solid #e7eee7;
        }

        .cc-back,
        .cc-language,
        .cc-brand {
          border: 0;
          background: none;
          cursor: pointer;
        }

        .cc-back {
          color: #267044;
          font-weight: 700;
          font-size: 13px;
        }

        .cc-brand {
          font-weight: 900;
          letter-spacing: 1.2px;
          color: #175b36;
          font-size: 15px;
        }

        .cc-language {
          border: 1px solid #dce9de;
          border-radius: 20px;
          padding: 8px 13px;
          color: #21633c;
          background: #f8fcf8;
          font-weight: 700;
        }

        .cc-wrap {
          max-width: 1160px;
          margin: auto;
          padding: 30px 22px 40px;
        }

        .cc-hero {
          background: linear-gradient(120deg, #e6f4e8, #f4f8e9);
          border: 1px solid #dcebdc;
          border-radius: 20px;
          padding: 27px 32px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .cc-eyebrow {
          font-size: 10px;
          letter-spacing: 1.6px;
          font-weight: 800;
          color: #5b8b67;
          text-transform: uppercase;
        }

        .cc-hero h1 {
          font-size: 30px;
          margin: 8px 0;
          color: #174e30;
        }

        .cc-hero p {
          font-size: 13px;
          color: #637568;
          max-width: 560px;
        }

        .cc-hero-art {
          font-size: 58px;
          background: #fff9;
          border-radius: 20px;
          width: 100px;
          height: 100px;
          display: grid;
          place-items: center;
        }

        .cc-stats {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 13px;
          margin: 18px 0;
        }

        .cc-stats article {
          background: #fff;
          border: 1px solid #e7eee7;
          border-radius: 13px;
          padding: 15px;
          display: grid;
          grid-template-columns: 34px 1fr;
          align-items: center;
          column-gap: 8px;
        }

        .cc-stats article > span {
          grid-row: span 2;
          font-size: 23px;
        }

        .cc-stats small {
          font-size: 11px;
          color: #77867a;
        }

        .cc-stats strong {
          font-size: 23px;
          color: #205c38;
        }

        .cc-layout {
          display: grid;
          grid-template-columns: minmax(0, 1.55fr) minmax(280px, 0.85fr);
          gap: 17px;
          align-items: start;
        }

        .cc-calendar-card,
        .cc-panel {
          background: white;
          border: 1px solid #e6ede6;
          border-radius: 16px;
          padding: 20px;
        }

        .cc-month-head,
        .cc-panel-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .cc-month-head h2,
        .cc-panel-title h2 {
          font-size: 19px;
          color: #214b30;
          margin-top: 5px;
        }

        .cc-month-actions {
          display: flex;
          gap: 6px;
        }

        .cc-month-actions button {
          border: 1px solid #e2eae2;
          background: #fff;
          border-radius: 8px;
          padding: 7px 11px;
          color: #356346;
          cursor: pointer;
          font-weight: 700;
        }

        .cc-month-actions button:first-child,
        .cc-month-actions button:last-child {
          font-size: 20px;
          line-height: 16px;
        }

        .cc-weekdays,
        .cc-days {
          display: grid;
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 5px;
        }

        .cc-weekdays {
          margin: 22px 0 8px;
        }

        .cc-weekdays span {
          text-align: center;
          color: #829087;
          font-size: 11px;
          font-weight: 700;
          padding: 5px;
        }

        .cc-day {
          height: 66px;
          border: 1px solid #edf1ed;
          background: #fff;
          border-radius: 9px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          color: #314b38;
        }

        .cc-day:hover {
          background: #f3faf3;
          border-color: #c8dfca;
        }

        .cc-day.selected {
          background: #eaf6eb;
          border: 1.5px solid #4a9b60;
          color: #175d34;
        }

        .cc-day.is-today .cc-day-number {
          font-weight: 900;
          text-decoration: underline;
          text-underline-offset: 3px;
        }

        .cc-blank {
          background: #fafbfa;
          border-color: transparent;
          cursor: default;
        }

        .cc-day-number {
          font-size: 13px;
        }

        .cc-dots {
          height: 7px;
          display: flex;
          gap: 4px;
        }

        .cc-dots i,
        .cc-legend i,
        .cc-mini-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          display: inline-block;
        }

        .dot-sowing,
        .cc-mini-dot.sowing {
          background: #4a9a62;
        }

        .dot-harvest,
        .cc-mini-dot.harvest {
          background: #e2a23c;
        }

        .dot-activity,
        .cc-mini-dot.activity {
          background: #658bd2;
        }

        .cc-legend {
          display: flex;
          gap: 18px;
          justify-content: center;
          margin-top: 17px;
          color: #718075;
          font-size: 10px;
        }

        .cc-legend span {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .cc-side {
          display: grid;
          gap: 15px;
        }

        .cc-panel {
          padding: 18px;
        }

        .cc-count {
          background: #edf6ed;
          color: #2a7545;
          border-radius: 20px;
          padding: 5px 10px;
          font-size: 12px;
          font-weight: 800;
        }

        .cc-event-list {
          display: grid;
          gap: 13px;
          margin-top: 16px;
        }

        .cc-event {
          display: flex;
          gap: 11px;
          align-items: flex-start;
        }

        .cc-event-icon {
          width: 35px;
          height: 35px;
          border-radius: 10px;
          display: grid;
          place-items: center;
          flex: none;
          background: #edf6ee;
        }

        .cc-event-icon.harvest {
          background: #fff5e4;
        }

        .cc-event-icon.activity {
          background: #edf2fc;
        }

        .cc-event strong {
          font-size: 12px;
          text-transform: capitalize;
          color: #31533a;
        }

        .cc-event p {
          font-size: 12px;
          margin: 3px 0;
          color: #526457;
        }

        .cc-event small {
          font-size: 10px;
          color: #879389;
        }

        .cc-muted {
          color: #879389;
          font-size: 12px;
          line-height: 1.5;
          margin-top: 15px;
        }

        .cc-no-events {
          padding: 10px 0;
        }

        .cc-upcoming {
          display: grid;
          margin-top: 12px;
        }

        .cc-upcoming button {
          display: flex;
          align-items: center;
          gap: 9px;
          text-align: left;
          padding: 11px 0;
          border: 0;
          border-bottom: 1px solid #eff2ef;
          background: none;
          cursor: pointer;
        }

        .cc-upcoming button:last-child {
          border-bottom: 0;
        }

        .cc-upcoming button > span:nth-child(2) {
          display: grid;
          gap: 4px;
          flex: 1;
          min-width: 0;
        }

        .cc-upcoming strong {
          font-size: 11px;
          color: #35563d;
        }

        .cc-upcoming small {
          font-size: 10px;
          color: #859087;
          text-transform: capitalize;
        }

        .cc-upcoming time {
          font-size: 10px;
          color: #718075;
          white-space: nowrap;
        }

        .cc-mini-dot {
          width: 9px;
          height: 9px;
          flex: none;
        }

        .cc-mini-dot.sowing {
          background: #4a9a62;
        }

        .cc-mini-dot.harvest {
          background: #e2a23c;
        }

        .cc-empty {
          background: #fff;
          border: 1px solid #e4ede4;
          border-radius: 16px;
          text-align: center;
          padding: 48px 20px;
          margin-top: 18px;
        }

        .cc-empty > div {
          font-size: 45px;
        }

        .cc-empty h2 {
          font-size: 20px;
          color: #245b37;
          margin: 12px 0 7px;
        }

        .cc-empty p {
          font-size: 13px;
          color: #7b887e;
        }

        .cc-empty button,
        .cc-error button {
          margin-top: 16px;
          border: 0;
          border-radius: 9px;
          background: #207343;
          color: #fff;
          padding: 11px 17px;
          font-weight: 700;
          cursor: pointer;
        }

        .cc-error {
          background: #fff1ef;
          color: #9d3b30;
          padding: 13px;
          border-radius: 10px;
          margin: 15px 0;
          font-size: 12px;
        }

        .cc-error span {
          opacity: 0.75;
        }

        .cc-error button {
          margin: 0 0 0 12px;
          padding: 7px 11px;
        }

        .cc-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 22px;
          color: #879288;
          font-size: 10px;
        }

        .cc-footer span:first-child {
          font-weight: 800;
          color: #3d714b;
        }

        .cc-footer button {
          border: 0;
          background: none;
          color: #267044;
          font-weight: 700;
          cursor: pointer;
        }

        .cc-loading {
          min-height: 100vh;
          display: grid;
          place-content: center;
          text-align: center;
          gap: 15px;
          color: #67816b;
        }

        .cc-loading .cc-brand {
          font-size: 20px;
          color: #176b36;
        }

        @media (max-width: 760px) {
          .cc-wrap {
            padding: 18px 12px 30px;
          }

          .cc-topbar {
            height: 58px;
            padding: 0 13px;
          }

          .cc-hero {
            padding: 20px;
            border-radius: 15px;
          }

          .cc-hero h1 {
            font-size: 24px;
          }

          .cc-hero p {
            font-size: 11px;
            line-height: 1.5;
          }

          .cc-hero-art {
            width: 65px;
            height: 65px;
            font-size: 36px;
          }

          .cc-stats {
            grid-template-columns: repeat(2, 1fr);
            gap: 8px;
          }

          .cc-stats article {
            padding: 11px;
          }

          .cc-layout {
            grid-template-columns: 1fr;
          }

          .cc-calendar-card {
            padding: 13px;
          }

          .cc-day {
            height: 54px;
          }

          .cc-month-head h2 {
            font-size: 17px;
          }

          .cc-month-actions button {
            padding: 6px 8px;
          }

          .cc-footer {
            flex-wrap: wrap;
          }

          .cc-footer span:nth-child(2) {
            order: 3;
            width: 100%;
          }
        }

        @media (max-width: 380px) {
          .cc-day {
            height: 47px;
          }

          .cc-weekdays span {
            font-size: 9px;
          }

          .cc-hero-art {
            display: none;
          }

          .cc-month-actions button {
            font-size: 11px;
          }
        }
      `}</style>
    </main>
  );
}
