"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { LatLngTuple } from "leaflet";
import { area as turfArea } from "@turf/area";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

const MapEditor = dynamic(() => import("./MapEditor"), {
  ssr: false,
  loading: () => <div className="map-loading">🗺️ Loading map...</div>,
});

interface Farm {
  id: string;
  farm_name: string;
  village: string | null;
  mandal: string | null;
  district: string | null;
}

interface FarmField {
  id: string;
  farm_id: string;
  field_name: string;
  latitude: number | null;
  longitude: number | null;
  gps_accuracy_m: number | null;
  boundary_geojson: any;
  area_sqm: number | null;
  area_acres: number | null;
  mapping_method: string;
}

type GrowthStage =
  | "newly_sown"
  | "vegetative"
  | "flowering"
  | "fruiting"
  | "ready_to_harvest"
  | "harvested";

interface CropRecord {
  id: string;
  field_id: string;
  crop_name: string;
  crop_variety: string | null;
  season: string | null;
  sowing_date: string | null;
  expected_harvest_date: string | null;
  irrigation_method: string | null;
  status: string;
  growth_stage: GrowthStage | null;
}

interface FieldWeather {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
    precipitation_sum?: number[];
    weather_code?: number[];
  };
}

interface FarmActivity {
  id: string;
  field_id: string;
  user_id: string;
  activity_type: string;
  activity_date: string;
  description: string | null;
  quantity: number | null;
  quantity_unit: string | null;
  created_at: string;
}

type MappingMethod = "gps" | "manual" | "hybrid";

const STAGES: {
  value: GrowthStage;
  label: string;
  icon: string;
}[] = [
  { value: "newly_sown", label: "Newly sown", icon: "🌱" },
  { value: "vegetative", label: "Growing", icon: "🌿" },
  { value: "flowering", label: "Flowering", icon: "🌼" },
  { value: "fruiting", label: "Fruiting", icon: "🍅" },
  { value: "ready_to_harvest", label: "Ready to harvest", icon: "🌾" },
  { value: "harvested", label: "Harvested", icon: "🧺" },
];

const ACTIVITIES = [
  { value: "irrigation", label: "Irrigation", icon: "💧" },
  { value: "fertilizer", label: "Fertilizer", icon: "🧪" },
  { value: "pesticide", label: "Pesticide", icon: "🛡️" },
  { value: "weeding", label: "Weeding", icon: "🌱" },
  { value: "sowing", label: "Sowing", icon: "🌾" },
  { value: "pruning", label: "Pruning", icon: "✂️" },
  { value: "harvesting", label: "Harvesting", icon: "🧺" },
  { value: "other", label: "Other", icon: "📝" },
];

const DEFAULT_CENTER: LatLngTuple = [17.9, 79.0];
const SQM_PER_ACRE = 4046.8564224;

function localDate() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
}

function getArea(points: LatLngTuple[]) {
  if (points.length < 3) {
    return {
      sqm: null as number | null,
      acres: null as number | null,
    };
  }

  const ring = points.map(([lat, lng]) => [lng, lat]);
  const first = ring[0];
  const last = ring[ring.length - 1];

  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([...first]);
  }

  try {
    const sqm = turfArea({
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [ring],
      },
    });

    return Number.isFinite(sqm) && sqm > 0
      ? { sqm, acres: sqm / SQM_PER_ACRE }
      : { sqm: null, acres: null };
  } catch {
    return { sqm: null, acres: null };
  }
}

function readBoundary(value: any): LatLngTuple[] {
  try {
    let ring: number[][] | undefined;

    if (value?.type === "Polygon") {
      ring = value.coordinates?.[0];
    } else if (value?.type === "MultiPolygon") {
      ring = value.coordinates?.[0]?.[0];
    }

    if (!Array.isArray(ring)) return [];

    return ring
      .slice(0, -1)
      .map(
        (p) => [Number(p[1]), Number(p[0])] as LatLngTuple
      )
      .filter(
        (p) => Number.isFinite(p[0]) && Number.isFinite(p[1])
      );
  } catch {
    return [];
  }
}

function describeWeatherCode(code: number | undefined) {
  if (code == null) {
    return { label: "Unavailable", icon: "🌡️" };
  }

  if (code === 0) return { label: "Clear sky", icon: "☀️" };
  if ([1, 2].includes(code)) {
    return { label: "Partly cloudy", icon: "🌤️" };
  }
  if (code === 3) return { label: "Overcast", icon: "☁️" };
  if ([45, 48].includes(code)) return { label: "Fog", icon: "🌫️" };

  if ([51, 53, 55, 56, 57].includes(code)) {
    return { label: "Drizzle", icon: "🌦️" };
  }

  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { label: "Rain", icon: "🌧️" };
  }

  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return { label: "Snow", icon: "❄️" };
  }

  if ([95, 96, 99].includes(code)) {
    return { label: "Thunderstorm", icon: "⛈️" };
  }

  return { label: "Mixed conditions", icon: "🌥️" };
}

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function getBoundaryCenter(
  points: LatLngTuple[]
): LatLngTuple | null {
  if (!points.length) return null;

  return [
    points.reduce((s, p) => s + p[0], 0) / points.length,
    points.reduce((s, p) => s + p[1], 0) / points.length,
  ];
}

export default function MyFarmsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState("");
  const [farms, setFarms] = useState<Farm[]>([]);
  const [fields, setFields] = useState<FarmField[]>([]);
  const [crops, setCrops] = useState<CropRecord[]>([]);
  const [activities, setActivities] = useState<FarmActivity[]>([]);

  const [selectedFarmId, setSelectedFarmId] = useState("");
  const [selectedFieldId, setSelectedFieldId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [farmFormOpen, setFarmFormOpen] = useState(false);
  const [editingFarmId, setEditingFarmId] = useState<string | null>(null);
  const [fieldFormOpen, setFieldFormOpen] = useState(false);
  const [cropFormOpen, setCropFormOpen] = useState(false);
  const [activityFormOpen, setActivityFormOpen] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);

  const [farmName, setFarmName] = useState("");
  const [village, setVillage] = useState("");
  const [mandal, setMandal] = useState("");
  const [district, setDistrict] = useState("");

  const [fieldName, setFieldName] = useState("");
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [pin, setPin] = useState<LatLngTuple | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [boundaryPoints, setBoundaryPoints] = useState<LatLngTuple[]>([]);
  const [mappingMethod, setMappingMethod] = useState<MappingMethod>("manual");
  const [capturedAt, setCapturedAt] = useState<string | null>(null);
  const [walking, setWalking] = useState(false);

  const [cropName, setCropName] = useState("");
  const [cropVariety, setCropVariety] = useState("");
  const [season, setSeason] = useState("");
  const [sowingDate, setSowingDate] = useState("");
  const [harvestDate, setHarvestDate] = useState("");
  const [irrigation, setIrrigation] = useState("");
  const [cropStatus, setCropStatus] = useState("active");

  const [activityType, setActivityType] = useState("irrigation");
  const [activityDate, setActivityDate] = useState("");
  const [activityDescription, setActivityDescription] = useState("");
  const [activityQuantity, setActivityQuantity] = useState("");
  const [activityUnit, setActivityUnit] = useState("");

  const [fieldWeather, setFieldWeather] = useState<FieldWeather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [weatherRefreshKey, setWeatherRefreshKey] = useState(0);

  const watchId = useRef<number | null>(null);

  const selectedFarm = farms.find((f) => f.id === selectedFarmId);
  const selectedField = fields.find((f) => f.id === selectedFieldId);

  const currentFields = fields.filter(
    (f) => f.farm_id === selectedFarmId
  );

  const currentCrops = crops.filter(
    (c) => c.field_id === selectedFieldId
  );

  const currentActivities = activities
    .filter((a) => a.field_id === selectedFieldId)
    .sort(
      (a, b) =>
        b.activity_date.localeCompare(a.activity_date) ||
        b.created_at.localeCompare(a.created_at)
    );

  const estimatedArea = getArea(boundaryPoints);

  const totalMappedAcres = fields.reduce(
    (s, f) =>
      s + (Number(f.area_acres) > 0 ? Number(f.area_acres) : 0),
    0
  );

  const totalMappedSqm = fields.reduce(
    (s, f) =>
      s + (Number(f.area_sqm) > 0 ? Number(f.area_sqm) : 0),
    0
  );

  const activeCropCount = crops.filter(
    (c) => c.status === "active"
  ).length;

  const savedMapFields = currentFields.map((f) => ({
    id: f.id,
    name: f.field_name,
    boundaryPoints: readBoundary(f.boundary_geojson),
    areaAcres:
      f.area_acres !== null &&
      Number.isFinite(Number(f.area_acres))
        ? Number(f.area_acres)
        : null,
  }));

  const overviewSelectedField = currentFields.find(
    (f) => f.id === selectedFieldId
  );

  const firstMappedField = currentFields.find(
    (f) => readBoundary(f.boundary_geojson).length >= 3
  );

  const overviewFocusField =
    overviewSelectedField || firstMappedField;

  const overviewBoundary = overviewFocusField
    ? readBoundary(overviewFocusField.boundary_geojson)
    : [];

  const overviewMapCenter: LatLngTuple =
    getBoundaryCenter(overviewBoundary) ||
    (overviewFocusField?.latitude != null &&
    overviewFocusField?.longitude != null
      ? [
          overviewFocusField.latitude,
          overviewFocusField.longitude,
        ]
      : DEFAULT_CENTER);

  const mappedFieldCount = savedMapFields.filter(
    (f) => f.boundaryPoints.length >= 3
  ).length;

  const weatherBoundaryCenter = selectedField
    ? getBoundaryCenter(readBoundary(selectedField.boundary_geojson))
    : null;

  const weatherLatitude =
    selectedField?.latitude ?? weatherBoundaryCenter?.[0] ?? null;

  const weatherLongitude =
    selectedField?.longitude ?? weatherBoundaryCenter?.[1] ?? null;

  const mapCenter: LatLngTuple =
    pin ||
    boundaryPoints[0] ||
    (selectedField?.latitude != null &&
    selectedField?.longitude != null
      ? [selectedField.latitude, selectedField.longitude]
      : DEFAULT_CENTER);

  const showMessage = (value: string) => {
    setMessage(value);
    setError("");
  };

  const showError = (value: string) => {
    setError(value);
    setMessage("");
  };

  const stopGPSWalk = useCallback(() => {
    if (
      watchId.current !== null &&
      typeof navigator !== "undefined"
    ) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }

    setWalking(false);
  }, []);

  useEffect(() => {
    setActivityDate(localDate());
  }, []);

  useEffect(() => {
    return () => {
      if (
        watchId.current !== null &&
        typeof navigator !== "undefined"
      ) {
        navigator.geolocation.clearWatch(watchId.current);
      }
    };
  }, []);

  const loadData = useCallback(async () => {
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

      setUserId(user.id);

      const { data: farmRows, error: farmError } = await supabase
        .from("farms")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (farmError) throw farmError;

      const loadedFarms = (farmRows || []) as Farm[];
      setFarms(loadedFarms);

      const farmIds = loadedFarms.map((f) => f.id);

      let loadedFields: FarmField[] = [];
      let loadedCrops: CropRecord[] = [];
      let loadedActivities: FarmActivity[] = [];

      if (farmIds.length) {
        const { data, error: fieldError } = await supabase
          .from("farm_fields")
          .select("*")
          .eq("user_id", user.id)
          .in("farm_id", farmIds)
          .order("created_at", { ascending: false });

        if (fieldError) throw fieldError;

        loadedFields = (data || []) as FarmField[];
      }

      setFields(loadedFields);

      const fieldIds = loadedFields.map((f) => f.id);

      if (fieldIds.length) {
        const [cropResult, activityResult] = await Promise.all([
          supabase
            .from("field_crop_records")
            .select("*")
            .eq("user_id", user.id)
            .in("field_id", fieldIds)
            .order("created_at", { ascending: false }),

          supabase
            .from("farm_activities")
            .select("*")
            .eq("user_id", user.id)
            .in("field_id", fieldIds)
            .order("activity_date", { ascending: false }),
        ]);

        if (cropResult.error) throw cropResult.error;
        if (activityResult.error) throw activityResult.error;

        loadedCrops = (cropResult.data || []) as CropRecord[];
        loadedActivities = (activityResult.data || []) as FarmActivity[];
      }

      setCrops(loadedCrops);
      setActivities(loadedActivities);

      setSelectedFarmId((prev) =>
        loadedFarms.some((f) => f.id === prev)
          ? prev
          : loadedFarms[0]?.id || ""
      );

      setSelectedFieldId((prev) =>
        loadedFields.some((f) => f.id === prev)
          ? prev
          : loadedFields[0]?.id || ""
      );
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (
      weatherLatitude == null ||
      weatherLongitude == null
    ) {
      setFieldWeather(null);
      setWeatherError(
        "Add a GPS location or map boundary to this field to view local weather."
      );
      setWeatherLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadWeather() {
      setWeatherLoading(true);
      setWeatherError("");

      try {
        const params = new URLSearchParams({
          latitude: String(weatherLatitude),
          longitude: String(weatherLongitude),
          current:
            "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
          daily:
            "temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,weather_code",
          forecast_days: "5",
          timezone: "auto",
        });

        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(
            "Weather service is temporarily unavailable."
          );
        }

        const data = (await response.json()) as FieldWeather;
        setFieldWeather(data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setFieldWeather(null);
          setWeatherError(
            err instanceof Error
              ? err.message
              : "Could not load field weather."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setWeatherLoading(false);
        }
      }
    }

    loadWeather();

    return () => controller.abort();
  }, [
    selectedField?.id,
    weatherLatitude,
    weatherLongitude,
    weatherRefreshKey,
  ]);

  function resetFarmForm() {
    setFarmName("");
    setVillage("");
    setMandal("");
    setDistrict("");
    setEditingFarmId(null);
  }

  function openAddFarm() {
    resetFarmForm();
    setFarmFormOpen(true);
    setMessage("");
    setError("");
  }

  function editFarm(f: Farm) {
    setFarmName(f.farm_name);
    setVillage(f.village || "");
    setMandal(f.mandal || "");
    setDistrict(f.district || "");
    setEditingFarmId(f.id);
    setFarmFormOpen(true);
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveFarm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!farmName.trim() || !userId) return;

    setSaving(true);
    setError("");

    try {
      const payload = {
        farm_name: farmName.trim(),
        village: village.trim() || null,
        mandal: mandal.trim() || null,
        district: district.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (editingFarmId) {
        const { data, error: updateError } = await supabase
          .from("farms")
          .update(payload)
          .eq("id", editingFarmId)
          .eq("user_id", userId)
          .select("*")
          .single();

        if (updateError) throw updateError;

        setFarms((p) =>
          p.map((f) =>
            f.id === editingFarmId ? (data as Farm) : f
          )
        );
      } else {
        const { data, error: insertError } = await supabase
          .from("farms")
          .insert({ user_id: userId, ...payload })
          .select("*")
          .single();

        if (insertError) throw insertError;

        setFarms((p) => [data as Farm, ...p]);
        setSelectedFarmId(data.id);
        setSelectedFieldId("");
      }

      resetFarmForm();
      setFarmFormOpen(false);
      showMessage("✅ Farm saved successfully.");
    } catch (err) {
      showError(
        err instanceof Error ? err.message : "Could not save farm."
      );
    } finally {
      setSaving(false);
    }
  }

  function captureGPSPin() {
    if (!navigator.geolocation) {
      return showError("Location is unavailable on this device.");
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point: LatLngTuple = [
          pos.coords.latitude,
          pos.coords.longitude,
        ];

        setPin(point);
        setGpsAccuracy(pos.coords.accuracy);
        setCapturedAt(new Date().toISOString());

        setMappingMethod((p) =>
          p === "manual" && boundaryPoints.length >= 3
            ? "hybrid"
            : "gps"
        );

        showMessage(
          `📍 GPS location captured · accuracy ±${Math.round(
            pos.coords.accuracy
          )} m`
        );
      },
      () =>
        showError(
          "Unable to get your location. Check GPS permission and try again."
        ),
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  }

  function startGPSBoundary() {
    if (!navigator.geolocation) {
      return showError("Location is unavailable on this device.");
    }

    if (watchId.current !== null) return;

    setBoundaryPoints([]);
    setMappingMethod("gps");
    setCapturedAt(new Date().toISOString());
    setError("");
    setMessage("");

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const accuracy = pos.coords.accuracy;

        if (accuracy > 30) {
          return showError(
            "GPS accuracy is low. Wait for a better signal."
          );
        }

        const point: LatLngTuple = [
          pos.coords.latitude,
          pos.coords.longitude,
        ];

        setBoundaryPoints((p) => {
          const last = p[p.length - 1];

          if (
            last &&
            Math.abs(last[0] - point[0]) < 0.000005 &&
            Math.abs(last[1] - point[1]) < 0.000005
          ) {
            return p;
          }

          return [...p, point];
        });

        setPin(point);
        setGpsAccuracy(accuracy);
      },
      () => {
        stopGPSWalk();
        showError(
          "Unable to get your location. Check GPS permission and try again."
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1000,
        timeout: 20000,
      }
    );

    watchId.current = id;
    setWalking(true);

    showMessage(
      "🚶 GPS recording started. Walk around the field boundary."
    );
  }

  function handleMapClick(point: LatLngTuple) {
    setBoundaryPoints((p) => [...p, point]);

    setMappingMethod((p) =>
      p === "gps" || p === "hybrid" ? "hybrid" : "manual"
    );
  }

  function resetFieldForm() {
    stopGPSWalk();
    setFieldName("");
    setEditingFieldId(null);
    setPin(null);
    setGpsAccuracy(null);
    setBoundaryPoints([]);
    setCapturedAt(null);
    setMappingMethod("manual");
  }

  function editField(f: FarmField) {
    stopGPSWalk();

    setSelectedFieldId(f.id);
    setSelectedFarmId(f.farm_id);
    setFieldName(f.field_name);
    setEditingFieldId(f.id);
    setBoundaryPoints(readBoundary(f.boundary_geojson));

    setPin(
      f.latitude != null && f.longitude != null
        ? [f.latitude, f.longitude]
        : null
    );

    setGpsAccuracy(f.gps_accuracy_m);

    setMappingMethod(
      f.mapping_method === "gps" ||
        f.mapping_method === "hybrid"
        ? f.mapping_method
        : "manual"
    );

    setCapturedAt(new Date().toISOString());
    setFieldFormOpen(true);
    setCropFormOpen(false);
    setError("");
    setMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveField(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!selectedFarmId || !fieldName.trim() || !userId) {
      return;
    }

    if (!pin && boundaryPoints.length < 3) {
      return showError(
        "Capture a GPS location or mark at least three boundary points."
      );
    }

    if (walking) {
      return showError(
        "Stop GPS boundary recording before saving."
      );
    }

    stopGPSWalk();
    setSaving(true);
    setError("");

    try {
      const result = getArea(boundaryPoints);

      let boundaryGeoJSON: any = null;

      if (boundaryPoints.length >= 3) {
        const ring = boundaryPoints.map(([lat, lng]) => [
          lng,
          lat,
        ]);

        const first = ring[0];
        const last = ring[ring.length - 1];

        if (
          first[0] !== last[0] ||
          first[1] !== last[1]
        ) {
          ring.push([...first]);
        }

        boundaryGeoJSON = {
          type: "Polygon",
          coordinates: [ring],
        };
      }

      const payload = {
        farm_id: selectedFarmId,
        user_id: userId,
        field_name: fieldName.trim(),
        latitude: pin?.[0] ?? null,
        longitude: pin?.[1] ?? null,
        gps_accuracy_m: pin ? gpsAccuracy : null,
        boundary_geojson: boundaryGeoJSON,
        area_sqm: result.sqm,
        area_acres: result.acres,
        mapping_method: mappingMethod,
        captured_at: capturedAt || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      let saved: FarmField;

      if (editingFieldId) {
        const { data, error: updateError } = await supabase
          .from("farm_fields")
          .update(payload)
          .eq("id", editingFieldId)
          .eq("user_id", userId)
          .select("*")
          .single();

        if (updateError) throw updateError;

        saved = data as FarmField;

        setFields((p) =>
          p.map((f) =>
            f.id === editingFieldId ? saved : f
          )
        );
      } else {
        const { data, error: insertError } = await supabase
          .from("farm_fields")
          .insert(payload)
          .select("*")
          .single();

        if (insertError) throw insertError;

        saved = data as FarmField;
        setFields((p) => [saved, ...p]);
      }

      setSelectedFieldId(saved.id);
      resetFieldForm();
      setFieldFormOpen(false);

      showMessage("✅ Field saved successfully.");
    } catch (err) {
      showError(
        err instanceof Error ? err.message : "Could not save field."
      );
    } finally {
      setSaving(false);
    }
  }

  async function addCrop(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!selectedFieldId || !cropName.trim() || !userId) {
      return;
    }

    if (
      sowingDate &&
      harvestDate &&
      harvestDate < sowingDate
    ) {
      return showError(
        "Expected harvest date cannot be earlier than sowing date."
      );
    }

    setSaving(true);
    setError("");

    try {
      const { data, error: insertError } = await supabase
        .from("field_crop_records")
        .insert({
          field_id: selectedFieldId,
          user_id: userId,
          crop_name: cropName.trim(),
          crop_variety: cropVariety.trim() || null,
          season: season.trim() || null,
          sowing_date: sowingDate || null,
          expected_harvest_date: harvestDate || null,
          irrigation_method: irrigation.trim() || null,
          status: cropStatus,
          growth_stage:
            cropStatus === "harvested"
              ? "harvested"
              : "newly_sown",
        })
        .select("*")
        .single();

      if (insertError) throw insertError;

      setCrops((p) => [data as CropRecord, ...p]);

      setCropName("");
      setCropVariety("");
      setSeason("");
      setSowingDate("");
      setHarvestDate("");
      setIrrigation("");
      setCropStatus("active");
      setCropFormOpen(false);

      showMessage("🌱 Crop added successfully.");
    } catch (err) {
      showError(
        err instanceof Error ? err.message : "Could not save crop."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateGrowthStage(
    cropId: string,
    stage: GrowthStage
  ) {
    setSaving(true);
    setError("");

    try {
      const { data, error: updateError } = await supabase
        .from("field_crop_records")
        .update({
          growth_stage: stage,
          updated_at: new Date().toISOString(),
        })
        .eq("id", cropId)
        .eq("user_id", userId)
        .select("*")
        .single();

      if (updateError) throw updateError;

      setCrops((p) =>
        p.map((c) =>
          c.id === cropId ? (data as CropRecord) : c
        )
      );

      showMessage("🌿 Crop growth stage updated.");
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "Could not update crop stage."
      );
    } finally {
      setSaving(false);
    }
  }

  function resetActivityForm() {
    setActivityType("irrigation");
    setActivityDate(localDate());
    setActivityDescription("");
    setActivityQuantity("");
    setActivityUnit("");
    setEditingActivityId(null);
  }

  function editActivity(a: FarmActivity) {
    setActivityType(a.activity_type);
    setActivityDate(a.activity_date);
    setActivityDescription(a.description || "");
    setActivityQuantity(
      a.quantity == null ? "" : String(a.quantity)
    );
    setActivityUnit(a.quantity_unit || "");
    setEditingActivityId(a.id);
    setActivityFormOpen(true);
  }

  async function saveActivity(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!selectedFieldId || !userId || !activityDate) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = {
        field_id: selectedFieldId,
        user_id: userId,
        activity_type: activityType,
        activity_date: activityDate,
        description: activityDescription.trim() || null,
        quantity: activityQuantity.trim()
          ? Number(activityQuantity)
          : null,
        quantity_unit: activityUnit.trim() || null,
      };

      if (
        payload.quantity !== null &&
        (!Number.isFinite(payload.quantity) ||
          payload.quantity < 0)
      ) {
        throw new Error("Enter a valid non-negative quantity.");
      }

      if (editingActivityId) {
        const { data, error: updateError } = await supabase
          .from("farm_activities")
          .update(payload)
          .eq("id", editingActivityId)
          .eq("user_id", userId)
          .select("*")
          .single();

        if (updateError) throw updateError;

        setActivities((p) =>
          p.map((a) =>
            a.id === editingActivityId
              ? (data as FarmActivity)
              : a
          )
        );
      } else {
        const { data, error: insertError } = await supabase
          .from("farm_activities")
          .insert(payload)
          .select("*")
          .single();

        if (insertError) throw insertError;

        setActivities((p) => [
          data as FarmActivity,
          ...p,
        ]);
      }

      resetActivityForm();
      setActivityFormOpen(false);

      showMessage("🧑‍🌾 Farm activity saved.");
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "Could not save activity."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteActivity(id: string) {
    if (!window.confirm("Delete this farm activity?")) return;

    setSaving(true);
    setError("");

    try {
      const { error: deleteError } = await supabase
        .from("farm_activities")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      setActivities((p) => p.filter((a) => a.id !== id));

      showMessage("🗑️ Activity deleted.");
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "Could not delete activity."
      );
    } finally {
      setSaving(false);
    }
  }

  function downloadFarmReport() {
    if (!selectedFarm) return;

    const farmFields = fields.filter(
      (f) => f.farm_id === selectedFarm.id
    );

    const farmFieldIds = farmFields.map((f) => f.id);

    const farmCrops = crops.filter((c) =>
      farmFieldIds.includes(c.field_id)
    );

    const farmActivities = activities.filter((a) =>
      farmFieldIds.includes(a.field_id)
    );

    const rows: unknown[][] = [
      [
        "Record type",
        "Farm",
        "Field",
        "Name / Activity",
        "Date",
        "Status / Stage",
        "Quantity",
        "Unit",
        "Details",
        "Area acres",
      ],
      [
        "Farm",
        selectedFarm.farm_name,
        "",
        "",
        "",
        "",
        "",
        "",
        [
          selectedFarm.village,
          selectedFarm.mandal,
          selectedFarm.district,
        ]
          .filter(Boolean)
          .join(", "),
        "",
      ],
    ];

    for (const field of farmFields) {
      rows.push([
        "Field",
        selectedFarm.farm_name,
        field.field_name,
        "",
        "",
        field.mapping_method,
        "",
        "",
        `${field.latitude ?? ""} ${field.longitude ?? ""}`.trim(),
        field.area_acres ?? "",
      ]);
    }

    for (const crop of farmCrops) {
      const field = farmFields.find(
        (f) => f.id === crop.field_id
      );

      rows.push([
        "Crop",
        selectedFarm.farm_name,
        field?.field_name || "",
        crop.crop_name,
        crop.sowing_date || "",
        `${crop.status} / ${crop.growth_stage || "not set"}`,
        "",
        "",
        [
          crop.crop_variety,
          crop.season,
          crop.expected_harvest_date &&
            `Expected harvest: ${crop.expected_harvest_date}`,
          crop.irrigation_method &&
            `Irrigation: ${crop.irrigation_method}`,
        ]
          .filter(Boolean)
          .join("; "),
        field?.area_acres ?? "",
      ]);
    }

    for (const activity of farmActivities) {
      const field = farmFields.find(
        (f) => f.id === activity.field_id
      );

      rows.push([
        "Activity",
        selectedFarm.farm_name,
        field?.field_name || "",
        activity.activity_type,
        activity.activity_date,
        "",
        activity.quantity ?? "",
        activity.quantity_unit || "",
        activity.description || "",
        field?.area_acres ?? "",
      ]);
    }

    const csv = rows
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${
      selectedFarm.farm_name
        .trim()
        .replace(/[^a-z0-9-_]+/gi, "-") || "farm"
    }-report.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    showMessage("📊 Farm report downloaded.");
  }

  async function deleteFarm(farmId: string) {
    const farm = farms.find((f) => f.id === farmId);
    if (!farm) return;

    if (
      !window.confirm(
        `Delete farm "${farm.farm_name}" and all its fields and records? This cannot be undone.`
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const removedIds = fields
        .filter((f) => f.farm_id === farmId)
        .map((f) => f.id);

      const { error: deleteError } = await supabase
        .from("farms")
        .delete()
        .eq("id", farmId)
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      setFarms((p) => p.filter((f) => f.id !== farmId));
      setFields((p) =>
        p.filter((f) => f.farm_id !== farmId)
      );
      setCrops((p) =>
        p.filter((c) => !removedIds.includes(c.field_id))
      );
      setActivities((p) =>
        p.filter((a) => !removedIds.includes(a.field_id))
      );

      if (selectedFarmId === farmId) {
        const next = farms.find((f) => f.id !== farmId);

        setSelectedFarmId(next?.id || "");
        setSelectedFieldId("");
        setFieldFormOpen(false);

        resetFieldForm();
        setCropFormOpen(false);
        setActivityFormOpen(false);
      }

      if (editingFarmId === farmId) {
        resetFarmForm();
        setFarmFormOpen(false);
      }

      showMessage("🗑️ Farm and related records deleted.");
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "Could not delete farm."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteField(fieldId: string) {
    const field = fields.find((f) => f.id === fieldId);
    if (!field) return;

    if (
      !window.confirm(
        `Delete field "${field.field_name}" and all its crop/activity records?`
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const { error: deleteError } = await supabase
        .from("farm_fields")
        .delete()
        .eq("id", fieldId)
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      setFields((p) =>
        p.filter((f) => f.id !== fieldId)
      );
      setCrops((p) =>
        p.filter((c) => c.field_id !== fieldId)
      );
      setActivities((p) =>
        p.filter((a) => a.field_id !== fieldId)
      );

      if (selectedFieldId === fieldId) {
        setSelectedFieldId("");
        setCropFormOpen(false);
        setActivityFormOpen(false);
      }

      if (editingFieldId === fieldId) {
        resetFieldForm();
        setFieldFormOpen(false);
      }

      showMessage("🗑️ Field and related records deleted.");
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "Could not delete field."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteCrop(id: string) {
    const crop = crops.find((c) => c.id === id);
    if (!crop) return;

    if (
      !window.confirm(
        `Delete crop record "${crop.crop_name}"?`
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const { error: deleteError } = await supabase
        .from("field_crop_records")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      setCrops((p) => p.filter((c) => c.id !== id));

      showMessage("🗑️ Crop record deleted.");
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "Could not delete crop."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="farm-page">
        <div className="loading-card">
          <span>🌱</span>
          <b>Loading your farms...</b>
          <small>Preparing your farm dashboard</small>
        </div>
      </main>
    );
  }

  return (
    <main className="farm-page">
      <header className="farm-header">
        <button
          className="back-button"
          onClick={() => router.push("/dashboard")}
        >
          ← Dashboard
        </button>

        <b className="header-brand">🌿 AGRIMITRA</b>
      </header>

      <div className="farm-container">
        <section className="farm-intro">
          <div>
            <span className="farm-eyebrow">
              🌾 FARM MANAGEMENT
            </span>
            <h1>My Farms & Fields</h1>
            <p>
              Your farm, crops and daily activities — all in one place.
            </p>
          </div>

          <span className="intro-icon">🌱</span>
        </section>

        {message && (
          <div className="notice success">
            <span>✅ {message}</span>
            <button
              aria-label="Close message"
              onClick={() => setMessage("")}
            >
              ×
            </button>
          </div>
        )}

        {error && (
          <div className="notice danger">
            <span>⚠️ {error}</span>
            <button
              aria-label="Close error"
              onClick={() => setError("")}
            >
              ×
            </button>
          </div>
        )}

        <section className="overview-grid">
          <div className="stat">
            <span>🏡</span>
            <small>My farms</small>
            <strong>{farms.length}</strong>
          </div>

          <div className="stat">
            <span>🗺️</span>
            <small>My fields</small>
            <strong>{fields.length}</strong>
          </div>

          <div className="stat">
            <span>📐</span>
            <small>Mapped area</small>
            <strong>
              {totalMappedAcres.toFixed(2)}{" "}
              <small>acres</small>
            </strong>
            <em>{totalMappedSqm.toFixed(0)} m²</em>
          </div>

          <div className="stat">
            <span>🌱</span>
            <small>Active crops</small>
            <strong>{activeCropCount}</strong>
          </div>
        </section>

        <section className="panel">
          <div className="heading">
            <div>
              <h2>🏡 My Farms</h2>
              <p>Manage your registered farms</p>
            </div>

            <button
              className="primary"
              onClick={openAddFarm}
            >
              ＋ Add farm
            </button>
          </div>

          {farmFormOpen && (
            <form className="form-grid" onSubmit={saveFarm}>
              <h3 className="wide">
                {editingFarmId
                  ? "✏️ Edit farm details"
                  : "🌱 Register a new farm"}
              </h3>

              <label>
                🏡 Farm name *
                <input
                  required
                  maxLength={100}
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="Enter farm name"
                />
              </label>

              <label>
                📍 Village
                <input
                  maxLength={100}
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="Village name"
                />
              </label>

              <label>
                🏘️ Mandal
                <input
                  maxLength={100}
                  value={mandal}
                  onChange={(e) => setMandal(e.target.value)}
                  placeholder="Mandal name"
                />
              </label>

              <label>
                📌 District
                <input
                  maxLength={100}
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="District name"
                />
              </label>

              <div className="form-buttons wide">
                <button className="primary" disabled={saving}>
                  {saving ? "Saving..." : "💾 Save farm"}
                </button>

                <button
                  type="button"
                  className="soft"
                  onClick={() => {
                    resetFarmForm();
                    setFarmFormOpen(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {!farms.length ? (
            <div className="empty">
              <span>🏡</span>
              <b>No farms added yet</b>
              <small>
                Start by registering your first farm.
              </small>
            </div>
          ) : (
            <div className="farm-list">
              {farms.map((farm) => {
                const ff = fields.filter(
                  (f) => f.farm_id === farm.id
                );

                const area = ff.reduce(
                  (s, f) => s + (Number(f.area_acres) || 0),
                  0
                );

                const count = crops.filter((c) =>
                  ff.some((f) => f.id === c.field_id)
                ).length;

                return (
                  <article
                    className={`farm-row ${
                      selectedFarmId === farm.id ? "chosen" : ""
                    }`}
                    key={farm.id}
                  >
                    <button
                      className="select-row"
                      onClick={() => {
                        setSelectedFarmId(farm.id);
                        setSelectedFieldId("");
                        setFieldFormOpen(false);
                        resetFieldForm();
                        setCropFormOpen(false);
                        setActivityFormOpen(false);
                      }}
                    >
                      <span className="row-icon">🌱</span>

                      <span className="row-copy">
                        <b>{farm.farm_name}</b>

                        <small>
                          📍{" "}
                          {[
                            farm.village,
                            farm.mandal,
                            farm.district,
                          ]
                            .filter(Boolean)
                            .join(", ") || "Location not set"}
                        </small>

                        <small>
                          🗺️ {ff.length} fields · 📐{" "}
                          {area.toFixed(2)} acres · 🌱 {count} crops
                        </small>
                      </span>
                    </button>

                    <div className="icon-actions">
                      <button
                        className="icon-btn"
                        title="Edit farm"
                        aria-label="Edit farm"
                        onClick={() => editFarm(farm)}
                      >
                        ✏️
                      </button>

                      <button
                        className="icon-btn delete"
                        title="Delete farm"
                        aria-label="Delete farm"
                        disabled={saving}
                        onClick={() => deleteFarm(farm.id)}
                      >
                        🗑️
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {selectedFarm ? (
          <section className="panel">
            <div className="heading">
              <div>
                <h2>🗺️ Fields</h2>
                <p>
                  Manage fields in {selectedFarm.farm_name}
                </p>
              </div>

              <button
                className="primary"
                onClick={() => {
                  if (fieldFormOpen) {
                    resetFieldForm();
                    setFieldFormOpen(false);
                  } else {
                    resetFieldForm();
                    setFieldFormOpen(true);
                  }
                }}
              >
                ＋ Add field
              </button>
            </div>

            <div className="map-panel">
              <div className="map-title">
                <b>🌍 Farm map</b>
                <span>🗺️ {mappedFieldCount} mapped fields</span>
              </div>

              {mappedFieldCount ? (
                <>
                  <MapEditor
                    center={overviewMapCenter}
                    pin={null}
                    boundaryPoints={[]}
                    onMapClick={() => {}}
                    savedFields={savedMapFields}
                    selectedFieldId={selectedFieldId || null}
                    readOnly={true}
                  />

                  <div className="map-legend">
                    <span>🟢 Saved field</span>
                    <span>🟠 Selected field</span>
                  </div>

                  <div className="map-field-list">
                    {savedMapFields
                      .filter(
                        (f) => f.boundaryPoints.length >= 3
                      )
                      .map((f) => (
                        <button
                          key={f.id}
                          className={`map-chip ${
                            selectedFieldId === f.id
                              ? "active"
                              : ""
                          }`}
                          onClick={() => {
                            setSelectedFieldId(f.id);
                            setFieldFormOpen(false);
                            resetFieldForm();
                            setCropFormOpen(false);
                            setActivityFormOpen(false);
                          }}
                        >
                          <b>🗺️ {f.name}</b>

                          <small>
                            {f.areaAcres == null
                              ? "Area n/a"
                              : `${f.areaAcres.toFixed(3)} ac`}
                          </small>
                        </button>
                      ))}
                  </div>
                </>
              ) : (
                <div className="empty">
                  <span>📍</span>
                  <b>No field boundaries yet</b>
                  <small>
                    Add a field and mark at least three boundary points.
                  </small>
                </div>
              )}
            </div>

            {fieldFormOpen && (
              <form
                className="form-grid one-col"
                onSubmit={saveField}
              >
                <div className="heading wide">
                  <h3>
                    {editingFieldId
                      ? "✏️ Edit field"
                      : "🗺️ Add a new field"}
                  </h3>

                  <button
                    type="button"
                    className="soft"
                    onClick={() => {
                      resetFieldForm();
                      setFieldFormOpen(false);
                    }}
                  >
                    ✕ Close
                  </button>
                </div>

                <label>
                  🏷️ Field name *
                  <input
                    required
                    maxLength={100}
                    value={fieldName}
                    onChange={(e) => setFieldName(e.target.value)}
                    placeholder="Example: North Field"
                  />
                </label>

                <div className="hint">
                  <b>🧭 Mark your field boundary</b>
                  <p>
                    Tap the map to add boundary points, or use GPS
                    to record your field boundary while walking.
                  </p>
                </div>

                <div className="form-buttons">
                  <button
                    type="button"
                    className="soft"
                    onClick={captureGPSPin}
                  >
                    📍 Current location
                  </button>

                  <button
                    type="button"
                    className="soft"
                    onClick={
                      walking ? stopGPSWalk : startGPSBoundary
                    }
                  >
                    {walking
                      ? "⏹ Stop GPS"
                      : "🚶 Walk boundary"}
                  </button>
                </div>

                {pin && (
                  <small className="muted">
                    📍 GPS: {pin[0].toFixed(6)},{" "}
                    {pin[1].toFixed(6)} · Accuracy ±
                    {Math.round(gpsAccuracy || 0)} m
                  </small>
                )}

                <MapEditor
                  center={mapCenter}
                  pin={pin}
                  boundaryPoints={boundaryPoints}
                  onMapClick={handleMapClick}
                  readOnly={false}
                />

                <div className="form-buttons">
                  <button
                    type="button"
                    className="soft"
                    disabled={!boundaryPoints.length}
                    onClick={() =>
                      setBoundaryPoints((p) => p.slice(0, -1))
                    }
                  >
                    ↶ Undo
                  </button>

                  <button
                    type="button"
                    className="soft"
                    disabled={!boundaryPoints.length}
                    onClick={() => {
                      setBoundaryPoints([]);
                      setMappingMethod(
                        pin ? "gps" : "manual"
                      );
                    }}
                  >
                    🧹 Clear points
                  </button>
                </div>

                <div className="area-box">
                  <span>
                    📍 {boundaryPoints.length} boundary points
                  </span>

                  <b>
                    📐{" "}
                    {estimatedArea.acres == null
                      ? "Area not calculated"
                      : `${estimatedArea.acres.toFixed(3)} acres`}
                  </b>
                </div>

                <small className="muted">
                  ℹ️ Area is approximate and not a legal land survey.
                </small>

                <button
                  className="primary wide"
                  disabled={saving || walking}
                >
                  {saving
                    ? "Saving..."
                    : editingFieldId
                      ? "💾 Update field"
                      : "💾 Save field"}
                </button>
              </form>
            )}

            {!currentFields.length ? (
              <div className="empty">
                <span>🗺️</span>
                <b>No fields in this farm</b>
                <small>
                  Add your first field to start tracking crops.
                </small>
              </div>
            ) : (
              <div className="field-list">
                {currentFields.map((field) => {
                  const fc = crops.filter(
                    (c) => c.field_id === field.id
                  );

                  return (
                    <article
                      key={field.id}
                      className={`field-row ${
                        selectedFieldId === field.id
                          ? "chosen"
                          : ""
                      }`}
                    >
                      <button
                        className="select-row"
                        onClick={() => {
                          setSelectedFieldId(field.id);
                          setFieldFormOpen(false);
                          resetFieldForm();
                          setCropFormOpen(false);
                          setActivityFormOpen(false);
                        }}
                      >
                        <span className="row-icon">🗺️</span>

                        <span className="row-copy">
                          <b>{field.field_name}</b>

                          <small>
                            📐{" "}
                            {field.area_acres == null
                              ? "Area not recorded"
                              : `${Number(
                                  field.area_acres
                                ).toFixed(3)} acres`}
                          </small>

                          <small>
                            {field.mapping_method === "manual"
                              ? "✍️ Manual mapping"
                              : field.mapping_method === "hybrid"
                                ? "📍 GPS + manual"
                                : "📡 GPS mapping"}{" "}
                            · 🌱 {fc.length} crops
                          </small>

                          {fc.length > 0 && (
                            <small>
                              🌾{" "}
                              {fc
                                .map((c) => c.crop_name)
                                .join(", ")}
                            </small>
                          )}
                        </span>
                      </button>

                      <div className="icon-actions">
                        <button
                          className="icon-btn"
                          title="Edit field boundary"
                          aria-label="Edit field boundary"
                          onClick={() => editField(field)}
                        >
                          ✏️
                        </button>

                        <button
                          className="icon-btn delete"
                          title="Delete field"
                          aria-label="Delete field"
                          disabled={saving}
                          onClick={() => deleteField(field.id)}
                        >
                          🗑️
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {selectedField &&
              selectedField.farm_id === selectedFarmId && (
                <section className="detail-panel">
                  <div className="selected-field-title">
                    <div>
                      <span className="section-kicker">
                        SELECTED FIELD
                      </span>
                      <h2>🌱 {selectedField.field_name}</h2>
                      <p>
                        Manage crops, weather and farm activities.
                      </p>
                    </div>
                  </div>

                  <div className="heading">
                    <div>
                      <h2>🌤️ Field weather</h2>
                      <p>Local weather forecast</p>
                    </div>

                    <button
                      type="button"
                      className="soft"
                      onClick={() => {
                        setWeatherError("");
                        setWeatherRefreshKey((v) => v + 1);
                      }}
                    >
                      ↻ Refresh
                    </button>
                  </div>

                  {weatherLoading ? (
                    <div className="empty">
                      🌤️ Loading field weather...
                    </div>
                  ) : fieldWeather?.current ? (
                    <>
                      <div className="weather-current">
                        <div className="weather-main">
                          <span>
                            {
                              describeWeatherCode(
                                fieldWeather.current.weather_code
                              ).icon
                            }
                          </span>

                          <div>
                            <b>
                              {Math.round(
                                fieldWeather.current.temperature_2m ?? 0
                              )}
                              °C
                            </b>

                            <small>
                              {
                                describeWeatherCode(
                                  fieldWeather.current.weather_code
                                ).label
                              }
                            </small>
                          </div>
                        </div>

                        <div className="weather-facts">
                          <span>
                            🤗 Feels{" "}
                            {Math.round(
                              fieldWeather.current.apparent_temperature ?? 0
                            )}
                            °C
                          </span>

                          <span>
                            💧{" "}
                            {fieldWeather.current.relative_humidity_2m ??
                              "—"}
                            %
                          </span>

                          <span>
                            🌧️{" "}
                            {fieldWeather.current.precipitation ?? 0} mm
                          </span>

                          <span>
                            💨{" "}
                            {Math.round(
                              fieldWeather.current.wind_speed_10m ?? 0
                            )}{" "}
                            km/h
                          </span>
                        </div>
                      </div>

                      <div className="sub-heading">
                        <b>📅 5-day forecast</b>
                      </div>

                      <div className="forecast-list">
                        {(fieldWeather.daily?.time || []).map(
                          (day, index) => {
                            const dayWeather = describeWeatherCode(
                              fieldWeather.daily?.weather_code?.[index]
                            );

                            return (
                              <div
                                className="forecast-day"
                                key={day}
                              >
                                <b>
                                  {index === 0
                                    ? "Today"
                                    : new Date(
                                        `${day}T12:00:00`
                                      ).toLocaleDateString(
                                        "en-IN",
                                        { weekday: "short" }
                                      )}
                                </b>

                                <span>{dayWeather.icon}</span>

                                <small>
                                  {Math.round(
                                    fieldWeather.daily
                                      ?.temperature_2m_min?.[index] ?? 0
                                  )}
                                  ° /{" "}
                                  {Math.round(
                                    fieldWeather.daily
                                      ?.temperature_2m_max?.[index] ?? 0
                                  )}
                                  °
                                </small>

                                <small>
                                  🌧️{" "}
                                  {fieldWeather.daily
                                    ?.precipitation_probability_max?.[
                                    index
                                  ] ?? 0}
                                  %
                                </small>
                              </div>
                            );
                          }
                        )}
                      </div>

                      <small className="muted">
                        🌍 Weather from Open-Meteo. Forecast is
                        approximate for this field location.
                      </small>
                    </>
                  ) : (
                    <div className="empty">
                      🌤️{" "}
                      {weatherError ||
                        "Weather is not available for this field."}
                    </div>
                  )}

                  <div className="heading crop-heading">
                    <div>
                      <h2>🌱 Crop growth</h2>
                      <p>
                        Track crops and update their growth stages.
                      </p>
                    </div>

                    <button
                      className="primary"
                      onClick={() => setCropFormOpen((v) => !v)}
                    >
                      ＋ Crop
                    </button>
                  </div>

                  {cropFormOpen && (
                    <form
                      className="form-grid"
                      onSubmit={addCrop}
                    >
                      <label>
                        🌾 Crop name *
                        <input
                          required
                          maxLength={100}
                          value={cropName}
                          onChange={(e) =>
                            setCropName(e.target.value)
                          }
                          placeholder="Example: Paddy"
                        />
                      </label>

                      <label>
                        🌱 Variety
                        <input
                          value={cropVariety}
                          onChange={(e) =>
                            setCropVariety(e.target.value)
                          }
                          placeholder="Crop variety"
                        />
                      </label>

                      <label>
                        📅 Season
                        <input
                          value={season}
                          onChange={(e) =>
                            setSeason(e.target.value)
                          }
                          placeholder="Example: Kharif"
                        />
                      </label>

                      <label>
                        🌱 Sowing date
                        <input
                          type="date"
                          value={sowingDate}
                          onChange={(e) =>
                            setSowingDate(e.target.value)
                          }
                        />
                      </label>

                      <label>
                        🌾 Expected harvest
                        <input
                          type="date"
                          min={sowingDate || undefined}
                          value={harvestDate}
                          onChange={(e) =>
                            setHarvestDate(e.target.value)
                          }
                        />
                      </label>

                      <label>
                        💧 Irrigation method
                        <input
                          value={irrigation}
                          onChange={(e) =>
                            setIrrigation(e.target.value)
                          }
                          placeholder="Example: Drip"
                        />
                      </label>

                      <label>
                        📌 Crop status
                        <select
                          value={cropStatus}
                          onChange={(e) =>
                            setCropStatus(e.target.value)
                          }
                        >
                          <option value="active">🟢 Active</option>
                          <option value="planned">🟡 Planned</option>
                          <option value="harvested">🧺 Harvested</option>
                          <option value="cancelled">🔴 Cancelled</option>
                        </select>
                      </label>

                      <div className="form-buttons wide">
                        <button
                          className="primary"
                          disabled={saving}
                        >
                          {saving ? "Saving..." : "💾 Save crop"}
                        </button>

                        <button
                          type="button"
                          className="soft"
                          onClick={() => setCropFormOpen(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {!currentCrops.length ? (
                    <div className="empty">
                      <span>🌱</span>
                      <b>No crops added to this field</b>
                      <small>
                        Add a crop to start tracking its growth.
                      </small>
                    </div>
                  ) : (
                    <div className="crop-list">
                      {currentCrops.map((crop) => {
                        const stage =
                          crop.growth_stage ||
                          (crop.status === "harvested"
                            ? "harvested"
                            : "newly_sown");

                        const stageIndex = STAGES.findIndex(
                          (s) => s.value === stage
                        );

                        const percent = Math.round(
                          (Math.max(0, stageIndex) /
                            (STAGES.length - 1)) *
                            100
                        );

                        const stageInfo =
                          STAGES.find((s) => s.value === stage) ||
                          STAGES[0];

                        return (
                          <article
                            className="crop-card"
                            key={crop.id}
                          >
                            <div className="crop-top">
                              <div>
                                <b>
                                  🌾 {crop.crop_name}
                                </b>

                                <small>
                                  {[
                                    crop.crop_variety,
                                    crop.season,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ") ||
                                    "Variety / season not set"}
                                </small>
                              </div>

                              <button
                                className="icon-btn delete"
                                title="Delete crop"
                                aria-label="Delete crop"
                                disabled={saving}
                                onClick={() => deleteCrop(crop.id)}
                              >
                                🗑️
                              </button>
                            </div>

                            <div className="crop-meta">
                              <span>
                                🗓️ Sown: {crop.sowing_date || "—"}
                              </span>

                              <span>
                                🎯 Harvest:{" "}
                                {crop.expected_harvest_date || "—"}
                              </span>

                              <span>
                                💧{" "}
                                {crop.irrigation_method ||
                                  "Irrigation not set"}
                              </span>
                            </div>

                            <div className="stage-head">
                              <b>
                                {stageInfo.icon} {stageInfo.label}
                              </b>

                              <small>
                                {percent}% stage index
                              </small>
                            </div>

                            <div
                              className="progress"
                              aria-label={`Stage index ${percent}%`}
                            >
                              <span
                                style={{ width: `${percent}%` }}
                              />
                            </div>

                            <div className="stage-track">
                              {STAGES.map((s, i) => (
                                <span
                                  key={s.value}
                                  className={
                                    i <= stageIndex ? "passed" : ""
                                  }
                                  title={s.label}
                                >
                                  {s.icon}
                                </span>
                              ))}
                            </div>

                            <label className="stage-select">
                              🌿 Update growth stage

                              <select
                                value={stage}
                                disabled={saving}
                                onChange={(e) =>
                                  updateGrowthStage(
                                    crop.id,
                                    e.target.value as GrowthStage
                                  )
                                }
                              >
                                {STAGES.map((s) => (
                                  <option
                                    key={s.value}
                                    value={s.value}
                                  >
                                    {s.icon} {s.label}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <span
                              className={`status-pill status-${crop.status}`}
                            >
                              {crop.status === "active"
                                ? "🟢 Active"
                                : crop.status === "planned"
                                  ? "🟡 Planned"
                                  : crop.status === "harvested"
                                    ? "🧺 Harvested"
                                    : "🔴 Cancelled"}
                            </span>

                            <small className="muted">
                              ℹ️ Stage index is based on the stage
                              selected by the farmer, not actual
                              crop-growth measurement.
                            </small>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  <div className="heading activity-heading">
                    <div>
                      <h2>🧑‍🌾 Farm activities</h2>
                      <p>
                        Record irrigation, fertilizer, pesticide
                        and other field work.
                      </p>
                    </div>

                    <button
                      className="primary"
                      onClick={() => {
                        if (activityFormOpen) {
                          resetActivityForm();
                          setActivityFormOpen(false);
                        } else {
                          resetActivityForm();
                          setActivityFormOpen(true);
                        }
                      }}
                    >
                      ＋ Activity
                    </button>
                  </div>

                  {activityFormOpen && (
                    <form
                      className="form-grid"
                      onSubmit={saveActivity}
                    >
                      <label>
                        🧑‍🌾 Activity type

                        <select
                          value={activityType}
                          onChange={(e) =>
                            setActivityType(e.target.value)
                          }
                        >
                          {ACTIVITIES.map((a) => (
                            <option
                              key={a.value}
                              value={a.value}
                            >
                              {a.icon} {a.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        📅 Activity date

                        <input
                          required
                          type="date"
                          value={activityDate}
                          onChange={(e) =>
                            setActivityDate(e.target.value)
                          }
                        />
                      </label>

                      <label>
                        ⚖️ Quantity (optional)

                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={activityQuantity}
                          onChange={(e) =>
                            setActivityQuantity(e.target.value)
                          }
                          placeholder="Example: 25"
                        />
                      </label>

                      <label>
                        📦 Unit

                        <input
                          value={activityUnit}
                          onChange={(e) =>
                            setActivityUnit(e.target.value)
                          }
                          placeholder="kg, litres, bags..."
                        />
                      </label>

                      <label className="wide">
                        📝 Notes

                        <input
                          maxLength={500}
                          value={activityDescription}
                          onChange={(e) =>
                            setActivityDescription(e.target.value)
                          }
                          placeholder="Add a short note..."
                        />
                      </label>

                      <div className="form-buttons wide">
                        <button
                          className="primary"
                          disabled={saving}
                        >
                          {saving
                            ? "Saving..."
                            : editingActivityId
                              ? "💾 Update activity"
                              : "💾 Save activity"}
                        </button>

                        <button
                          type="button"
                          className="soft"
                          onClick={() => {
                            resetActivityForm();
                            setActivityFormOpen(false);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {!currentActivities.length ? (
                    <div className="empty">
                      <span>🧑‍🌾</span>
                      <b>No activities recorded</b>
                      <small>
                        Your field work history will appear here.
                      </small>
                    </div>
                  ) : (
                    <div className="activity-list">
                      {currentActivities.map((a) => {
                        const info = ACTIVITIES.find(
                          (x) => x.value === a.activity_type
                        );

                        return (
                          <article
                            className="activity-row"
                            key={a.id}
                          >
                            <span className="activity-icon">
                              {info?.icon || "📝"}
                            </span>

                            <div className="activity-copy">
                              <b>
                                {info?.label || a.activity_type}
                              </b>

                              <small>
                                📅 {a.activity_date}
                                {a.quantity != null
                                  ? ` · ${a.quantity} ${
                                      a.quantity_unit || ""
                                    }`
                                  : ""}
                              </small>

                              {a.description && (
                                <small>{a.description}</small>
                              )}
                            </div>

                            <div className="icon-actions">
                              <button
                                className="icon-btn"
                                title="Edit activity"
                                aria-label="Edit activity"
                                onClick={() => editActivity(a)}
                              >
                                ✏️
                              </button>

                              <button
                                className="icon-btn delete"
                                title="Delete activity"
                                aria-label="Delete activity"
                                disabled={saving}
                                onClick={() => deleteActivity(a.id)}
                              >
                                🗑️
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
          </section>
        ) : farms.length ? (
          <div className="empty">
            <span>🏡</span>
            <b>Select a farm</b>
            <small>Choose a farm above to view its fields.</small>
          </div>
        ) : null}

        {selectedFarm && (
          <section className="panel report-panel">
            <div className="heading">
              <div>
                <h2>📊 Farm reports</h2>
                <p>
                  Summary of fields, crops and farm activities.
                </p>
              </div>

              <button
                type="button"
                className="primary"
                onClick={downloadFarmReport}
              >
                ⬇ Download CSV
              </button>
            </div>

            <div className="report-grid">
              <div>
                <small>🗺️ Fields</small>
                <b>{currentFields.length}</b>
              </div>

              <div>
                <small>📐 Mapped area</small>
                <b>
                  {currentFields
                    .reduce(
                      (sum, field) =>
                        sum + (Number(field.area_acres) || 0),
                      0
                    )
                    .toFixed(2)}{" "}
                  ac
                </b>
              </div>

              <div>
                <small>🌱 Crop records</small>
                <b>
                  {
                    crops.filter((crop) =>
                      currentFields.some(
                        (field) => field.id === crop.field_id
                      )
                    ).length
                  }
                </b>
              </div>

              <div>
                <small>🧑‍🌾 Activities</small>
                <b>
                  {
                    activities.filter((activity) =>
                      currentFields.some(
                        (field) => field.id === activity.field_id
                      )
                    ).length
                  }
                </b>
              </div>
            </div>

            <small className="muted">
              📄 CSV report includes field details, crop records,
              growth stages and activity history.
            </small>
          </section>
        )}
      </div>

      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .farm-page {
          min-height: 100vh;
          background: #f4f7f4;
          color: #263b2b;
          padding-bottom: 32px;
        }

        .farm-header {
          height: 54px;
          padding: 7px 5%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: #fff;
          border-bottom: 1px solid #e3ebe4;
        }

        .header-brand {
          font-size: 12px;
          letter-spacing: 1px;
          color: #176b36;
        }

        .back-button,
        .soft {
          border: 1px solid #d7e8da;
          background: #edf5ee;
          color: #176b36;
          border-radius: 8px;
          padding: 8px 11px;
          font-weight: 650;
          cursor: pointer;
        }

        .farm-container {
          max-width: 1050px;
          margin: auto;
          padding: 18px;
        }

        .farm-intro {
          padding: 17px 20px;
          border: 1px solid #d9eadc;
          border-radius: 13px;
          background: linear-gradient(110deg, #e5f4e8, #f8fbf8);
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 14px;
        }

        .farm-eyebrow {
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.2px;
          color: #39824d;
        }

        .farm-intro h1 {
          font-size: 23px;
          color: #176b36;
          margin: 5px 0;
        }

        .farm-intro p {
          margin: 0;
          color: #637568;
          font-size: 12px;
        }

        .intro-icon {
          font-size: 38px;
        }

        .notice {
          padding: 10px 12px;
          border-radius: 8px;
          margin-bottom: 10px;
          display: flex;
          justify-content: space-between;
          gap: 10px;
          font-size: 12px;
        }

        .notice button {
          border: 0;
          background: none;
          font-size: 18px;
          cursor: pointer;
        }

        .success {
          background: #e4f4e7;
          color: #176b36;
        }

        .danger {
          background: #fff0ee;
          color: #a52e27;
        }

        .overview-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 9px;
          margin-bottom: 13px;
        }

        .stat {
          background: white;
          border: 1px solid #e1e9e2;
          border-radius: 10px;
          padding: 11px;
          display: grid;
          gap: 3px;
        }

        .stat > span {
          font-size: 19px;
        }

        .stat > small,
        .stat em {
          font-size: 10px;
          color: #718073;
          font-style: normal;
        }

        .stat strong {
          font-size: 19px;
          color: #176b36;
        }

        .panel,
        .detail-panel {
          background: white;
          border: 1px solid #e1e9e2;
          border-radius: 12px;
          padding: 14px;
          margin-bottom: 13px;
          box-shadow: 0 2px 8px #143c1e08;
        }

        .heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 9px;
          margin-bottom: 11px;
        }

        .heading h2 {
          font-size: 16px;
          color: #176b36;
          margin: 0 0 3px;
        }

        .heading h3 {
          font-size: 14px;
          color: #176b36;
          margin: 0;
        }

        .heading p {
          font-size: 11px;
          color: #718073;
          margin: 0;
        }

        .primary {
          border: 0;
          border-radius: 8px;
          padding: 8px 11px;
          background: #176b36;
          color: white;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.2s;
        }

        .primary:hover {
          background: #10552a;
        }

        .primary:disabled,
        .icon-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .farm-list,
        .field-list,
        .crop-list,
        .activity-list {
          display: grid;
          gap: 7px;
        }

        .farm-row,
        .field-row,
        .activity-row {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 9px;
          border: 1px solid #e1e9e2;
          border-radius: 9px;
          min-width: 0;
          transition: border-color 0.2s;
        }

        .chosen {
          border-color: #39824d;
          background: #f0f8f1;
        }

        .select-row {
          display: flex;
          align-items: center;
          gap: 9px;
          flex: 1;
          min-width: 0;
          text-align: left;
          border: 0;
          background: none;
          color: inherit;
          padding: 0;
          cursor: pointer;
        }

        .row-icon {
          font-size: 21px;
        }

        .row-copy {
          display: grid;
          gap: 3px;
          min-width: 0;
        }

        .row-copy b {
          font-size: 13px;
        }

        .row-copy small {
          font-size: 10px;
          color: #718073;
          overflow-wrap: anywhere;
        }

        .icon-actions {
          display: flex;
          gap: 4px;
          flex-shrink: 0;
        }

        .icon-btn {
          width: 30px;
          height: 29px;
          border: 1px solid #d7e8da;
          background: #edf5ee;
          border-radius: 7px;
          cursor: pointer;
          font-size: 13px;
        }

        .icon-btn.delete {
          background: #fff0ee;
          border-color: #f5d8d4;
        }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          padding: 12px;
          border: 1px solid #e3ebe4;
          border-radius: 9px;
          background: #fbfdfb;
          margin-bottom: 12px;
        }

        .form-grid label,
        .stage-select {
          display: grid;
          gap: 5px;
          font-size: 11px;
          font-weight: 700;
          color: #526456;
          min-width: 0;
        }

        .form-grid input,
        .form-grid select,
        .stage-select select {
          width: 100%;
          min-height: 36px;
          padding: 7px 9px;
          border: 1px solid #d9e3da;
          border-radius: 7px;
          background: white;
          color: #263b2b;
          font: inherit;
          font-weight: 400;
        }

        .form-grid input:focus,
        .form-grid select:focus,
        .stage-select select:focus {
          outline: 2px solid #b8dfc1;
          border-color: #39824d;
        }

        .wide {
          grid-column: 1 / -1;
        }

        .form-buttons {
          display: flex;
          gap: 7px;
          flex-wrap: wrap;
          align-items: center;
        }

        .one-col {
          grid-template-columns: 1fr;
        }

        .hint {
          background: #f0f8f1;
          padding: 10px;
          border-radius: 8px;
          font-size: 11px;
          color: #176b36;
        }

        .hint p {
          margin: 4px 0 0;
          color: #637568;
          line-height: 1.5;
        }

        .muted {
          font-size: 10px;
          color: #718073;
          line-height: 1.5;
        }

        .map-panel {
          padding: 11px;
          border: 1px solid #e1e9e2;
          border-radius: 10px;
          background: #fbfdfb;
          margin-bottom: 13px;
        }

        .map-title {
          display: flex;
          justify-content: space-between;
          margin-bottom: 9px;
          color: #176b36;
          font-size: 13px;
        }

        .map-title span {
          font-size: 10px;
          background: #e7f4e9;
          padding: 4px 8px;
          border-radius: 20px;
        }

        .map-legend {
          display: flex;
          gap: 13px;
          font-size: 10px;
          color: #637568;
          padding: 8px 0;
        }

        .map-field-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 6px;
        }

        .map-chip {
          display: flex;
          justify-content: space-between;
          gap: 6px;
          text-align: left;
          padding: 8px;
          border: 1px solid #e1e9e2;
          background: white;
          border-radius: 7px;
          cursor: pointer;
          min-width: 0;
        }

        .map-chip.active {
          border-color: #e6a32a;
          background: #fff9eb;
        }

        .map-chip b {
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .map-chip small {
          font-size: 10px;
          color: #718073;
          white-space: nowrap;
        }

        .map-loading {
          height: 280px;
          display: grid;
          place-items: center;
          background: #edf3ed;
          border-radius: 9px;
        }

        .area-box {
          display: flex;
          gap: 15px;
          flex-wrap: wrap;
          padding: 9px;
          background: #f0f8f1;
          border-radius: 8px;
          color: #176b36;
          font-size: 12px;
        }

        .detail-panel {
          margin-top: 13px;
          padding: 12px;
          background: #fbfdfb;
        }

        .selected-field-title {
          padding: 11px;
          background: #eff8f0;
          border: 1px solid #dcebdd;
          border-radius: 9px;
          margin-bottom: 15px;
        }

        .section-kicker {
          color: #39824d;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .selected-field-title h2 {
          margin: 4px 0;
          color: #176b36;
          font-size: 18px;
        }

        .selected-field-title p {
          margin: 0;
          color: #718073;
          font-size: 11px;
        }

        .crop-card {
          padding: 10px;
          border: 1px solid #e1e9e2;
          border-radius: 9px;
          background: white;
          display: grid;
          gap: 8px;
        }

        .crop-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }

        .crop-top > div {
          display: grid;
          gap: 3px;
        }

        .crop-top b {
          font-size: 13px;
        }

        .crop-top small,
        .crop-meta {
          font-size: 10px;
          color: #718073;
        }

        .crop-meta {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .stage-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 11px;
          color: #176b36;
        }

        .stage-head small {
          font-size: 10px;
          color: #718073;
        }

        .progress {
          height: 7px;
          background: #e9eee9;
          border-radius: 10px;
          overflow: hidden;
        }

        .progress span {
          display: block;
          height: 100%;
          background: #48a568;
          border-radius: 10px;
          transition: width 0.2s;
        }

        .stage-track {
          display: flex;
          justify-content: space-between;
          font-size: 15px;
          opacity: 0.35;
        }

        .stage-track .passed {
          opacity: 1;
        }

        .stage-select {
          grid-template-columns: 1fr auto;
          align-items: center;
        }

        .stage-select select {
          max-width: 190px;
        }

        .status-pill {
          width: max-content;
          padding: 4px 8px;
          border-radius: 20px;
          background: #edf5ee;
          color: #176b36;
          font-size: 10px;
        }

        .status-planned {
          background: #fff8e8;
          color: #8a682f;
        }

        .status-harvested {
          background: #edf0f5;
          color: #46566c;
        }

        .status-cancelled {
          background: #fff0ee;
          color: #bd4337;
        }

        .activity-heading {
          margin-top: 18px;
          padding-top: 12px;
          border-top: 1px solid #e6eee7;
        }

        .activity-row {
          background: white;
        }

        .activity-icon {
          font-size: 20px;
        }

        .activity-copy {
          display: grid;
          gap: 3px;
          flex: 1;
          min-width: 0;
        }

        .activity-copy b {
          font-size: 12px;
        }

        .activity-copy small {
          font-size: 10px;
          color: #718073;
          overflow-wrap: anywhere;
        }

        .weather-current {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 12px;
          background: #f0f8f1;
          border: 1px solid #dcebdd;
          border-radius: 9px;
        }

        .weather-main {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .weather-main > span {
          font-size: 34px;
        }

        .weather-main > div {
          display: grid;
          gap: 2px;
        }

        .weather-main b {
          font-size: 23px;
          color: #176b36;
        }

        .weather-main small {
          font-size: 11px;
          color: #637568;
        }

        .weather-facts {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 7px;
          font-size: 10px;
          color: #526456;
        }

        .sub-heading {
          margin: 12px 0 8px;
          font-size: 12px;
          color: #176b36;
        }

        .forecast-list {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 6px;
          margin: 9px 0;
        }

        .forecast-day {
          display: grid;
          justify-items: center;
          gap: 4px;
          padding: 8px 3px;
          background: #fff;
          border: 1px solid #e1e9e2;
          border-radius: 8px;
        }

        .forecast-day b {
          font-size: 10px;
        }

        .forecast-day span {
          font-size: 17px;
        }

        .forecast-day small {
          font-size: 9px;
          color: #637568;
          text-align: center;
        }

        .crop-heading {
          margin-top: 16px;
        }

        .report-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 8px;
          margin-bottom: 9px;
        }

        .report-grid > div {
          display: grid;
          gap: 4px;
          padding: 10px;
          background: #f6faf6;
          border: 1px solid #e1e9e2;
          border-radius: 8px;
        }

        .report-grid small {
          font-size: 10px;
          color: #718073;
        }

        .report-grid b {
          font-size: 16px;
          color: #176b36;
        }

        .empty {
          padding: 20px 12px;
          text-align: center;
          color: #718073;
          background: #f8faf8;
          border: 1px dashed #dce7dd;
          border-radius: 9px;
          font-size: 12px;
          display: grid;
          justify-items: center;
          gap: 5px;
        }

        .empty span {
          font-size: 26px;
        }

        .empty b {
          color: #526456;
          font-size: 12px;
        }

        .empty small {
          font-size: 10px;
        }

        .loading-card {
          min-height: 70vh;
          display: grid;
          place-content: center;
          justify-items: center;
          gap: 8px;
          color: #176b36;
        }

        .loading-card span {
          font-size: 36px;
        }

        .loading-card small {
          color: #718073;
        }

        @media (max-width: 700px) {
          .overview-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .farm-container {
            padding: 11px;
          }

          .farm-intro {
            padding: 13px;
          }

          .farm-intro h1 {
            font-size: 19px;
          }

          .panel {
            padding: 11px;
          }

          .map-field-list {
            grid-template-columns: 1fr;
          }

          .weather-current {
            align-items: flex-start;
            flex-direction: column;
          }

          .report-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 430px) {
          .form-grid {
            grid-template-columns: 1fr;
          }

          .wide {
            grid-column: 1;
          }

          .heading {
            align-items: flex-start;
          }

          .primary {
            padding: 8px;
            font-size: 11px;
          }

          .stage-select {
            grid-template-columns: 1fr;
          }

          .stage-select select {
            max-width: none;
          }

          .row-copy small {
            font-size: 9px;
          }

          .farm-row,
          .field-row {
            padding: 8px;
          }

          .forecast-list {
            gap: 3px;
          }

          .forecast-day {
            padding: 7px 1px;
          }

          .forecast-day small {
            font-size: 8px;
          }

          .weather-facts {
            width: 100%;
          }
        }
      `}</style>
    </main>
  );
}