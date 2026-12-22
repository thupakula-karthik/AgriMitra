
"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { FormEvent } from "react";
import type { LatLngTuple } from "leaflet";
import { area as turfArea } from "@turf/area";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

const MapEditor = dynamic(() => import("./MapEditor"), {
  ssr: false,
  loading: () => <div className="map-loading">Loading map...</div>,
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
}

type MappingMethod = "gps" | "manual" | "hybrid";

const t = {
  title: "My Farms & Fields",
  subtitle: "Manage your farms, field boundaries and crops in one place.",
  farms: "My Farms",
  addFarm: "Add Farm",
  editFarm: "Edit Farm",
  farmName: "Farm name",
  village: "Village",
  mandal: "Mandal",
  district: "District",
  saveFarm: "Save Farm",
  updateFarm: "Update Farm",
  overview: "Farm Overview",
  totalFarms: "Total Farms",
  totalFields: "Total Fields",
  totalArea: "Mapped Area",
  activeCrops: "Active Crops",
  fields: "Fields",
  addField: "Add Field",
  fieldName: "Field name",
  capturePin: "Capture GPS Location",
  startWalk: "Start GPS Boundary",
  stopWalk: "Stop GPS Boundary",
  manual: "Manual Map Marking",
  gps: "GPS Mapping",
  hybrid: "GPS + Manual",
  undo: "Undo Last Point",
  clear: "Clear Points",
  saveField: "Save Field",
  updateBoundary: "Update Field",
  editBoundary: "Edit Boundary",
  cancel: "Cancel",
  points: "Boundary points",
  area: "Approximate area",
  sqm: "Square metres",
  acres: "Acres",
  crops: "Crop Records",
  addCrop: "Add Crop",
  cropName: "Crop name",
  variety: "Variety",
  season: "Season",
  sowing: "Sowing date",
  harvest: "Expected harvest date",
  irrigation: "Irrigation method",
  saveCrop: "Save Crop",
  status: "Status",
  active: "Active",
  planned: "Planned",
  harvested: "Harvested",
  cancelled: "Cancelled",
  delete: "Delete",
  loading: "Loading your farms...",
  noFarms: "No farms added yet.",
  noFields: "No fields added to this farm yet.",
  noCrops: "No crop records yet.",
  chooseFarm: "Choose a farm to view its fields.",
  locationError: "Unable to get your location. Check GPS permission and try again.",
  saved: "Saved successfully.",
  areaNote: "Area is an estimate based on GPS/map points, not a legal land survey.",
  mapHelp: "Click on the map to mark the field boundary.",
  pinRequired: "Capture a GPS location or mark at least three boundary points on the map.",
  boundaryNote: "Add at least three points to calculate the field area.",
  confirmFarm: "Delete this farm? All its fields and crop records will also be permanently deleted.",
  confirmField: "Delete this field and all its crop records?",
  confirmCrop: "Delete this crop record?",
  error: "Something went wrong.",
  back: "Back to Dashboard",
  noDate: "Not specified",
  manualSaved: "Manual boundary saved without GPS location.",
  editHelp: "Modify the boundary points on the map and update the field.",
  gpsOnly: "GPS location saved. You can add boundary points for area calculation.",
  fieldCount: "Fields",
  cropCount: "Crops",
  noArea: "Area not recorded",
  deleteWarning: "This action cannot be undone.",
  gpsOptional: "GPS is optional. You can draw and save a field boundary without sharing your device location.",
  lowGps: "GPS accuracy is low. Wait for a better signal.",
  walkStarted: "GPS boundary recording started. Walk around the field perimeter.",
  stopWalkFirst: "Stop GPS boundary recording before saving.",
  saving: "Saving...",
  noMappedArea: "No mapped area yet",
  irrigationNotSet: "Irrigation not specified",
  farmLocation: "Farm location",
  mappingMethod: "Mapping method",
  fieldArea: "Field area",
  cropDetails: "Crop details",
  deleteFarmTitle: "Confirm farm deletion",
  deleteFieldTitle: "Confirm field deletion",
  deleteCropTitle: "Confirm crop deletion",
  noCropDetails: "No crop details added",
  gpsAccuracy: "GPS accuracy",
  farmMap: "Farm Map",
  farmMapHelp: "All saved field boundaries for this farm are displayed below.",
  noMappedFields: "No saved field boundaries to display yet. Add a field and save at least three boundary points.",
  mapFieldCount: "Mapped fields",
  selected: "Selected",
};

const DEFAULT_CENTER: LatLngTuple = [17.9, 79.0];
const SQM_PER_ACRE = 4046.8564224;

function getArea(points: LatLngTuple[]) {
  if (points.length < 3) {
    return { sqm: null, acres: null };
  }

  const ring: number[][] = points.map(([lat, lng]) => [lng, lat]);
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

    if (!Number.isFinite(sqm) || sqm <= 0) {
      return { sqm: null, acres: null };
    }

    return {
      sqm,
      acres: sqm / SQM_PER_ACRE,
    };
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
        (point) =>
          [Number(point[1]), Number(point[0])] as LatLngTuple
      )
      .filter(
        (point) =>
          Number.isFinite(point[0]) &&
          Number.isFinite(point[1])
      );
  } catch {
    return [];
  }
}

function getBoundaryCenter(points: LatLngTuple[]): LatLngTuple | null {
  if (points.length === 0) return null;

  const latitude =
    points.reduce((sum, point) => sum + point[0], 0) / points.length;

  const longitude =
    points.reduce((sum, point) => sum + point[1], 0) / points.length;

  return [latitude, longitude];
}

export default function MyFarmsPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState("");
  const [farms, setFarms] = useState<Farm[]>([]);
  const [fields, setFields] = useState<FarmField[]>([]);
  const [crops, setCrops] = useState<CropRecord[]>([]);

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

  const [farmName, setFarmName] = useState("");
  const [village, setVillage] = useState("");
  const [mandal, setMandal] = useState("");
  const [district, setDistrict] = useState("");

  const [fieldName, setFieldName] = useState("");
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);

  const [pin, setPin] = useState<LatLngTuple | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [boundaryPoints, setBoundaryPoints] = useState<LatLngTuple[]>([]);
  const [mappingMethod, setMappingMethod] =
    useState<MappingMethod>("manual");
  const [capturedAt, setCapturedAt] = useState<string | null>(null);
  const [walking, setWalking] = useState(false);

  const [cropName, setCropName] = useState("");
  const [cropVariety, setCropVariety] = useState("");
  const [season, setSeason] = useState("");
  const [sowingDate, setSowingDate] = useState("");
  const [harvestDate, setHarvestDate] = useState("");
  const [irrigation, setIrrigation] = useState("");
  const [cropStatus, setCropStatus] = useState("active");

  const watchId = useRef<number | null>(null);

  const selectedFarm = farms.find(
    (farm) => farm.id === selectedFarmId
  );

  const selectedField = fields.find(
    (field) => field.id === selectedFieldId
  );

  const currentFields = fields.filter(
    (field) => field.farm_id === selectedFarmId
  );

  const currentCrops = crops.filter(
    (crop) => crop.field_id === selectedFieldId
  );

  const estimatedArea = getArea(boundaryPoints);

  const totalMappedAcres = fields.reduce((total, field) => {
    const value = Number(field.area_acres);
    return total + (Number.isFinite(value) && value > 0 ? value : 0);
  }, 0);

  const totalMappedSqm = fields.reduce((total, field) => {
    const value = Number(field.area_sqm);
    return total + (Number.isFinite(value) && value > 0 ? value : 0);
  }, 0);

  const activeCropCount = crops.filter(
    (crop) => crop.status === "active"
  ).length;

  // Prepare all saved boundaries for the farm overview map.
  const savedMapFields = currentFields.map((field) => ({
    id: field.id,
    name: field.field_name,
    boundaryPoints: readBoundary(field.boundary_geojson),
    areaAcres:
      field.area_acres !== null && Number.isFinite(Number(field.area_acres))
        ? Number(field.area_acres)
        : null,
  }));

  // Use the selected field as the map focus.
  // If no field is selected, focus on the first available mapped field.
  const overviewSelectedField = currentFields.find(
    (field) => field.id === selectedFieldId
  );

  const firstMappedField = currentFields.find(
    (field) => readBoundary(field.boundary_geojson).length >= 3
  );

  const overviewFocusField = overviewSelectedField || firstMappedField;

  const overviewBoundary = overviewFocusField
    ? readBoundary(overviewFocusField.boundary_geojson)
    : [];

  const overviewMapCenter: LatLngTuple =
    getBoundaryCenter(overviewBoundary) ||
    (overviewFocusField?.latitude !== null &&
    overviewFocusField?.latitude !== undefined &&
    overviewFocusField?.longitude !== null &&
    overviewFocusField?.longitude !== undefined
      ? [overviewFocusField.latitude, overviewFocusField.longitude]
      : DEFAULT_CENTER);

  const mappedFieldCount = savedMapFields.filter(
    (field) => field.boundaryPoints.length >= 3
  ).length;

  const showMessage = (value: string) => {
    setMessage(value);
    setError("");
  };

  const showError = (value: string) => {
    setError(value);
    setMessage("");
  };

  const stopGPSWalk = useCallback(() => {
    if (watchId.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }

    setWalking(false);
  }, []);

  useEffect(() => {
    return () => {
      if (
        watchId.current !== null &&
        typeof navigator !== "undefined"
      ) {
        navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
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

      const farmIds = loadedFarms.map((farm) => farm.id);

      let loadedFields: FarmField[] = [];
      let loadedCrops: CropRecord[] = [];

      if (farmIds.length > 0) {
        const { data: fieldRows, error: fieldError } = await supabase
          .from("farm_fields")
          .select("*")
          .eq("user_id", user.id)
          .in("farm_id", farmIds)
          .order("created_at", { ascending: false });

        if (fieldError) throw fieldError;

        loadedFields = (fieldRows || []) as FarmField[];
      }

      setFields(loadedFields);

      const fieldIds = loadedFields.map((field) => field.id);

      if (fieldIds.length > 0) {
        const { data: cropRows, error: cropError } = await supabase
          .from("field_crop_records")
          .select("*")
          .eq("user_id", user.id)
          .in("field_id", fieldIds)
          .order("created_at", { ascending: false });

        if (cropError) throw cropError;

        loadedCrops = (cropRows || []) as CropRecord[];
      }

      setCrops(loadedCrops);

      setSelectedFarmId((previous) =>
        loadedFarms.some((farm) => farm.id === previous)
          ? previous
          : loadedFarms[0]?.id || ""
      );

      setSelectedFieldId((previous) =>
        loadedFields.some((field) => field.id === previous)
          ? previous
          : loadedFields[0]?.id || ""
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : t.error);
    } finally {
      setLoading(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  function editFarm(farm: Farm) {
    setFarmName(farm.farm_name);
    setVillage(farm.village || "");
    setMandal(farm.mandal || "");
    setDistrict(farm.district || "");
    setEditingFarmId(farm.id);
    setFarmFormOpen(true);
    setMessage("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveFarm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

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

        setFarms((previous) =>
          previous.map((farm) =>
            farm.id === editingFarmId ? (data as Farm) : farm
          )
        );
      } else {
        const { data, error: insertError } = await supabase
          .from("farms")
          .insert({
            user_id: userId,
            ...payload,
          })
          .select("*")
          .single();

        if (insertError) throw insertError;

        setFarms((previous) => [data as Farm, ...previous]);
        setSelectedFarmId(data.id);
        setSelectedFieldId("");
      }

      resetFarmForm();
      setFarmFormOpen(false);
      showMessage(t.saved);
    } catch (err) {
      showError(err instanceof Error ? err.message : t.error);
    } finally {
      setSaving(false);
    }
  }

  function captureGPSPin() {
    if (!navigator.geolocation) {
      showError(t.locationError);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point: LatLngTuple = [
          position.coords.latitude,
          position.coords.longitude,
        ];

        setPin(point);
        setGpsAccuracy(position.coords.accuracy);
        setCapturedAt(new Date().toISOString());

        setMappingMethod((previous) =>
          previous === "manual" && boundaryPoints.length >= 3
            ? "hybrid"
            : "gps"
        );

        showMessage(
          `${t.saved} GPS accuracy: ±${Math.round(
            position.coords.accuracy
          )} m`
        );
      },
      () => showError(t.locationError),
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  }

  function startGPSBoundary() {
    if (!navigator.geolocation) {
      showError(t.locationError);
      return;
    }

    if (watchId.current !== null) return;

    setBoundaryPoints([]);
    setMappingMethod("gps");
    setCapturedAt(new Date().toISOString());
    setError("");
    setMessage("");

    const id = navigator.geolocation.watchPosition(
      (position) => {
        const accuracy = position.coords.accuracy;

        if (accuracy > 30) {
          showError(t.lowGps);
          return;
        }

        const point: LatLngTuple = [
          position.coords.latitude,
          position.coords.longitude,
        ];

        setBoundaryPoints((previous) => {
          const last = previous[previous.length - 1];

          if (
            last &&
            Math.abs(last[0] - point[0]) < 0.000005 &&
            Math.abs(last[1] - point[1]) < 0.000005
          ) {
            return previous;
          }

          return [...previous, point];
        });

        setPin(point);
        setGpsAccuracy(accuracy);
      },
      () => {
        stopGPSWalk();
        showError(t.locationError);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1000,
        timeout: 20000,
      }
    );

    watchId.current = id;
    setWalking(true);
    showMessage(t.walkStarted);
  }

  function handleMapClick(point: LatLngTuple) {
    setBoundaryPoints((previous) => [...previous, point]);

    setMappingMethod((previous) =>
      previous === "gps" || previous === "hybrid"
        ? "hybrid"
        : "manual"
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

  function editField(field: FarmField) {
    stopGPSWalk();

    setSelectedFieldId(field.id);
    setSelectedFarmId(field.farm_id);
    setFieldName(field.field_name);
    setEditingFieldId(field.id);

    const savedBoundary = readBoundary(field.boundary_geojson);
    setBoundaryPoints(savedBoundary);

    if (field.latitude !== null && field.longitude !== null) {
      setPin([field.latitude, field.longitude]);
    } else {
      setPin(null);
    }

    setGpsAccuracy(field.gps_accuracy_m);

    setMappingMethod(
      field.mapping_method === "gps" ||
        field.mapping_method === "hybrid" ||
        field.mapping_method === "manual"
        ? field.mapping_method
        : "manual"
    );

    setCapturedAt(new Date().toISOString());
    setFieldFormOpen(true);
    setCropFormOpen(false);
    setError("");
    setMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveField(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFarmId || !fieldName.trim() || !userId) return;

    if (!pin && boundaryPoints.length < 3) {
      showError(t.pinRequired);
      return;
    }

    if (walking) {
      showError(t.stopWalkFirst);
      return;
    }

    stopGPSWalk();
    setSaving(true);
    setError("");

    try {
      const result = getArea(boundaryPoints);
      let boundaryGeoJSON = null;

      if (boundaryPoints.length >= 3) {
        const ring = boundaryPoints.map(([lat, lng]) => [lng, lat]);
        const first = ring[0];
        const last = ring[ring.length - 1];

        if (first[0] !== last[0] || first[1] !== last[1]) {
          ring.push([...first]);
        }

        boundaryGeoJSON = {
          type: "Polygon",
          coordinates: [ring],
        };
      }

      const fieldPayload = {
        farm_id: selectedFarmId,
        user_id: userId,
        field_name: fieldName.trim(),
        latitude: pin ? pin[0] : null,
        longitude: pin ? pin[1] : null,
        gps_accuracy_m: pin ? gpsAccuracy : null,
        boundary_geojson: boundaryGeoJSON,
        area_sqm: result.sqm,
        area_acres: result.acres,
        mapping_method: mappingMethod,
        captured_at: capturedAt || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      let savedField: FarmField;

      if (editingFieldId) {
        const { data, error: updateError } = await supabase
          .from("farm_fields")
          .update(fieldPayload)
          .eq("id", editingFieldId)
          .eq("user_id", userId)
          .select("*")
          .single();

        if (updateError) throw updateError;

        savedField = data as FarmField;

        setFields((previous) =>
          previous.map((field) =>
            field.id === editingFieldId ? savedField : field
          )
        );
      } else {
        const { data, error: insertError } = await supabase
          .from("farm_fields")
          .insert(fieldPayload)
          .select("*")
          .single();

        if (insertError) throw insertError;

        savedField = data as FarmField;
        setFields((previous) => [savedField, ...previous]);
      }

      setSelectedFieldId(savedField.id);
      resetFieldForm();
      setFieldFormOpen(false);
      showMessage(pin ? t.saved : t.manualSaved);
    } catch (err) {
      showError(err instanceof Error ? err.message : t.error);
    } finally {
      setSaving(false);
    }
  }

  async function addCrop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFieldId || !cropName.trim() || !userId) return;

    if (sowingDate && harvestDate && harvestDate < sowingDate) {
      showError("Expected harvest date cannot be earlier than sowing date.");
      return;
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
        })
        .select("*")
        .single();

      if (insertError) throw insertError;

      setCrops((previous) => [data as CropRecord, ...previous]);

      setCropName("");
      setCropVariety("");
      setSeason("");
      setSowingDate("");
      setHarvestDate("");
      setIrrigation("");
      setCropStatus("active");
      setCropFormOpen(false);

      showMessage(t.saved);
    } catch (err) {
      showError(err instanceof Error ? err.message : t.error);
    } finally {
      setSaving(false);
    }
  }

  async function deleteFarm(farmId: string) {
    const farm = farms.find((item) => item.id === farmId);
    if (!farm) return;

    const confirmed = window.confirm(
      `${t.confirmFarm}\n\nFarm: ${farm.farm_name}\n\n${t.deleteWarning}`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {
      const { error: deleteError } = await supabase
        .from("farms")
        .delete()
        .eq("id", farmId)
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      const removedFieldIds = fields
        .filter((field) => field.farm_id === farmId)
        .map((field) => field.id);

      setFarms((previous) =>
        previous.filter((item) => item.id !== farmId)
      );

      setFields((previous) =>
        previous.filter((field) => field.farm_id !== farmId)
      );

      setCrops((previous) =>
        previous.filter(
          (crop) => !removedFieldIds.includes(crop.field_id)
        )
      );

      if (selectedFarmId === farmId) {
        const nextFarm = farms.find((item) => item.id !== farmId);

        setSelectedFarmId(nextFarm?.id || "");
        setSelectedFieldId("");
        setFieldFormOpen(false);
        resetFieldForm();
        setCropFormOpen(false);
      }

      if (editingFarmId === farmId) {
        resetFarmForm();
        setFarmFormOpen(false);
      }

      showMessage("Farm and its related records deleted successfully.");
    } catch (err) {
      showError(err instanceof Error ? err.message : t.error);
    } finally {
      setSaving(false);
    }
  }

  async function deleteField(fieldId: string) {
    const field = fields.find((item) => item.id === fieldId);
    if (!field) return;

    if (
      !window.confirm(
        `${t.confirmField}\n\nField: ${field.field_name}\n\n${t.deleteWarning}`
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

      setFields((previous) =>
        previous.filter((item) => item.id !== fieldId)
      );

      setCrops((previous) =>
        previous.filter((crop) => crop.field_id !== fieldId)
      );

      if (selectedFieldId === fieldId) {
        setSelectedFieldId("");
        setCropFormOpen(false);
      }

      if (editingFieldId === fieldId) {
        resetFieldForm();
        setFieldFormOpen(false);
      }

      showMessage("Field and its crop records deleted successfully.");
    } catch (err) {
      showError(err instanceof Error ? err.message : t.error);
    } finally {
      setSaving(false);
    }
  }

  async function deleteCrop(cropId: string) {
    const crop = crops.find((item) => item.id === cropId);
    if (!crop) return;

    if (
      !window.confirm(
        `${t.confirmCrop}\n\nCrop: ${crop.crop_name}\n\n${t.deleteWarning}`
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
        .eq("id", cropId)
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      setCrops((previous) =>
        previous.filter((item) => item.id !== cropId)
      );

      showMessage("Crop record deleted successfully.");
    } catch (err) {
      showError(err instanceof Error ? err.message : t.error);
    } finally {
      setSaving(false);
    }
  }

  const mapCenter: LatLngTuple =
    pin ||
    boundaryPoints[0] ||
    (selectedField?.latitude !== null &&
    selectedField?.latitude !== undefined &&
    selectedField?.longitude !== null &&
    selectedField?.longitude !== undefined
      ? [selectedField.latitude, selectedField.longitude]
      : DEFAULT_CENTER);

  if (loading) {
    return (
      <main className="farm-page">
        <p className="loading-text">{t.loading}</p>
      </main>
    );
  }

  return (
    <main className="farm-page">
      <header className="farm-header">
        <button
          type="button"
          className="back-button"
          onClick={() => router.push("/dashboard")}
        >
          ← {t.back}
        </button>

        <span className="header-brand">AGRIMITRA</span>
      </header>

      <div className="farm-container">
        <section className="farm-intro">
          <div>
            <span className="farm-eyebrow">AGRIMITRA FARM MANAGEMENT</span>
            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>

          <div className="farm-intro-icon">🌾</div>
        </section>

        {message && (
          <div className="farm-message success-message">
            <span>{message}</span>
            <button
              type="button"
              onClick={() => setMessage("")}
              aria-label="Close message"
            >
              ×
            </button>
          </div>
        )}

        {error && (
          <div className="farm-message error-message">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Close error"
            >
              ×
            </button>
          </div>
        )}

        <section className="overview-section">
          <h2>{t.overview}</h2>

          <div className="overview-grid">
            <article className="overview-card">
              <span className="overview-icon">🌾</span>
              <small>{t.totalFarms}</small>
              <strong>{farms.length}</strong>
            </article>

            <article className="overview-card">
              <span className="overview-icon">🗺️</span>
              <small>{t.totalFields}</small>
              <strong>{fields.length}</strong>
            </article>

            <article className="overview-card">
              <span className="overview-icon">📐</span>
              <small>{t.totalArea}</small>
              <strong>
                {totalMappedAcres.toFixed(3)}
                <small className="unit-label"> {t.acres}</small>
              </strong>
              <small>{totalMappedSqm.toFixed(1)} {t.sqm}</small>
            </article>

            <article className="overview-card">
              <span className="overview-icon">🌱</span>
              <small>{t.activeCrops}</small>
              <strong>{activeCropCount}</strong>
            </article>
          </div>
        </section>

        <section className="farm-section">
          <div className="section-heading">
            <div>
              <h2>{t.farms}</h2>
              <p>{farms.length} {t.totalFarms}</p>
            </div>

            <button
              type="button"
              className="primary-action"
              onClick={openAddFarm}
            >
              + {t.addFarm}
            </button>
          </div>

          {farmFormOpen && (
            <form className="farm-form" onSubmit={saveFarm}>
              <div className="form-title-row full-width">
                <h3>{editingFarmId ? t.editFarm : t.addFarm}</h3>

                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => {
                    resetFarmForm();
                    setFarmFormOpen(false);
                  }}
                >
                  {t.cancel}
                </button>
              </div>

              <label>
                {t.farmName} *
                <input
                  required
                  maxLength={100}
                  value={farmName}
                  onChange={(event) => setFarmName(event.target.value)}
                  placeholder="Enter farm name"
                />
              </label>

              <label>
                {t.village}
                <input
                  maxLength={100}
                  value={village}
                  onChange={(event) => setVillage(event.target.value)}
                  placeholder="Enter village"
                />
              </label>

              <label>
                {t.mandal}
                <input
                  maxLength={100}
                  value={mandal}
                  onChange={(event) => setMandal(event.target.value)}
                  placeholder="Enter mandal"
                />
              </label>

              <label>
                {t.district}
                <input
                  maxLength={100}
                  value={district}
                  onChange={(event) => setDistrict(event.target.value)}
                  placeholder="Enter district"
                />
              </label>

              <button
                type="submit"
                className="primary-action"
                disabled={saving}
              >
                {saving
                  ? t.saving
                  : editingFarmId
                    ? t.updateFarm
                    : t.saveFarm}
              </button>
            </form>
          )}

          {farms.length === 0 ? (
            <div className="empty-state">{t.noFarms}</div>
          ) : (
            <div className="farm-list">
              {farms.map((farm) => {
                const farmFields = fields.filter(
                  (field) => field.farm_id === farm.id
                );

                const farmArea = farmFields.reduce(
                  (sum, field) =>
                    sum + (Number(field.area_acres) || 0),
                  0
                );

                const farmCropCount = crops.filter((crop) =>
                  farmFields.some((field) => field.id === crop.field_id)
                ).length;

                return (
                  <article
                    key={farm.id}
                    className={`farm-card ${
                      selectedFarmId === farm.id ? "selected" : ""
                    }`}
                  >
                    <button
                      type="button"
                      className="farm-select"
                      onClick={() => {
                        setSelectedFarmId(farm.id);
                        setSelectedFieldId("");
                        setFieldFormOpen(false);
                        resetFieldForm();
                        setCropFormOpen(false);
                      }}
                    >
                      <span className="farm-card-icon">🌱</span>

                      <span className="farm-card-copy">
                        <strong>{farm.farm_name}</strong>

                        <small>
                          {[farm.village, farm.mandal, farm.district]
                            .filter(Boolean)
                            .join(", ") || "Location not specified"}
                        </small>

                        <small className="farm-card-stats">
                          {farmFields.length} {t.fieldCount}
                          {" · "}
                          {farmArea.toFixed(3)} {t.acres}
                          {" · "}
                          {farmCropCount} {t.cropCount}
                        </small>
                      </span>
                    </button>

                    <div className="farm-actions">
                      <button
                        type="button"
                        className="edit-control"
                        onClick={() => editFarm(farm)}
                        title={t.editFarm}
                        aria-label={t.editFarm}
                      >
                        ✎
                      </button>

                      <button
                        type="button"
                        className="delete-control"
                        onClick={() => deleteFarm(farm.id)}
                        title={t.delete}
                        aria-label={t.delete}
                        disabled={saving}
                      >
                        ×
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {selectedFarm ? (
          <section className="farm-section">
            <div className="section-heading">
              <div>
                <h2>{t.fields}</h2>
                <p>{selectedFarm.farm_name}</p>
              </div>

              <button
                type="button"
                className="primary-action"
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
                + {t.addField}
              </button>
            </div>

            {/* BATCH 1: ALL SAVED FIELDS MAP */}
            <section className="farm-map-overview">
              <div className="map-overview-heading">
                <div>
                  <h3>🗺️ {t.farmMap}</h3>
                  <p>{t.farmMapHelp}</p>
                </div>

                <span className="mapped-count">
                  {mappedFieldCount} {t.mapFieldCount}
                </span>
              </div>

              {mappedFieldCount > 0 ? (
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

                  <div className="map-field-legend">
                    <span>
                      <i className="legend-dot saved-dot" />
                      Saved field
                    </span>

                    <span>
                      <i className="legend-dot selected-dot" />
                      Selected field
                    </span>
                  </div>

                  <div className="map-field-list">
                    {savedMapFields
                      .filter((field) => field.boundaryPoints.length >= 3)
                      .map((field) => (
                        <button
                          type="button"
                          key={field.id}
                          className={`map-field-item ${
                            selectedFieldId === field.id ? "active" : ""
                          }`}
                          onClick={() => {
                            setSelectedFieldId(field.id);
                            setFieldFormOpen(false);
                            resetFieldForm();
                            setCropFormOpen(false);
                          }}
                        >
                          <span>
                            <strong>{field.name}</strong>
                            <small>
                              {field.areaAcres !== null
                                ? `${field.areaAcres.toFixed(3)} acres`
                                : t.noArea}
                            </small>
                          </span>

                          {selectedFieldId === field.id && (
                            <span className="selected-label">
                              {t.selected}
                            </span>
                          )}
                        </button>
                      ))}
                  </div>
                </>
              ) : (
                <div className="empty-state map-empty-state">
                  {t.noMappedFields}
                </div>
              )}
            </section>

            {fieldFormOpen && (
              <form className="farm-form field-form" onSubmit={saveField}>
                <div className="form-title-row">
                  <h3>
                    {editingFieldId ? t.updateBoundary : t.addField}
                  </h3>

                  <button
                    type="button"
                    className="secondary-action"
                    onClick={() => {
                      resetFieldForm();
                      setFieldFormOpen(false);
                    }}
                  >
                    {t.cancel}
                  </button>
                </div>

                <label>
                  {t.fieldName} *
                  <input
                    required
                    maxLength={100}
                    value={fieldName}
                    onChange={(event) => setFieldName(event.target.value)}
                    placeholder="Enter field name"
                  />
                </label>

                <div className="mapping-info">
                  <strong>{t.manual}</strong>
                  <p>{editingFieldId ? t.editHelp : t.mapHelp}</p>
                  <p className="mapping-note">{t.gpsOptional}</p>
                </div>

                <div className="map-actions">
                  <button
                    type="button"
                    className="secondary-action"
                    onClick={captureGPSPin}
                  >
                    📍 {t.capturePin}
                  </button>

                  <button
                    type="button"
                    className="secondary-action"
                    onClick={walking ? stopGPSWalk : startGPSBoundary}
                  >
                    {walking ? `■ ${t.stopWalk}` : `🚶 ${t.startWalk}`}
                  </button>
                </div>

                {pin && (
                  <p className="gps-detail">
                    GPS: {pin[0].toFixed(6)}, {pin[1].toFixed(6)}
                    {gpsAccuracy !== null &&
                      ` · ±${Math.round(gpsAccuracy)} m`}
                  </p>
                )}

                {!pin && boundaryPoints.length >= 3 && (
                  <p className="gps-detail">{t.manualSaved}</p>
                )}

                <MapEditor
                  center={mapCenter}
                  pin={pin}
                  boundaryPoints={boundaryPoints}
                  onMapClick={handleMapClick}
                  readOnly={false}
                />

                <div className="map-actions">
                  <button
                    type="button"
                    className="secondary-action"
                    onClick={() =>
                      setBoundaryPoints((previous) =>
                        previous.slice(0, -1)
                      )
                    }
                    disabled={boundaryPoints.length === 0}
                  >
                    ↶ {t.undo}
                  </button>

                  <button
                    type="button"
                    className="secondary-action"
                    onClick={() => {
                      setBoundaryPoints([]);
                      setMappingMethod(pin ? "gps" : "manual");
                    }}
                    disabled={boundaryPoints.length === 0}
                  >
                    {t.clear}
                  </button>
                </div>

                <div className="area-summary">
                  <div>
                    <small>{t.points}</small>
                    <strong>{boundaryPoints.length}</strong>
                  </div>

                  <div>
                    <small>{t.area}</small>

                    <strong>
                      {estimatedArea.acres !== null
                        ? `${estimatedArea.acres.toFixed(3)} ${t.acres}`
                        : "—"}
                    </strong>

                    <small>
                      {estimatedArea.sqm !== null
                        ? `${estimatedArea.sqm.toFixed(1)} ${t.sqm}`
                        : t.boundaryNote}
                    </small>
                  </div>
                </div>

                <p className="area-note">ⓘ {t.areaNote}</p>

                <button
                  type="submit"
                  className="primary-action full-action"
                  disabled={saving || walking}
                >
                  {saving
                    ? t.saving
                    : editingFieldId
                      ? t.updateBoundary
                      : t.saveField}
                </button>
              </form>
            )}

            {currentFields.length === 0 ? (
              <div className="empty-state">{t.noFields}</div>
            ) : (
              <div className="field-list">
                {currentFields.map((field) => {
                  const fieldCrops = crops.filter(
                    (crop) => crop.field_id === field.id
                  );

                  return (
                    <article
                      key={field.id}
                      className={`field-card ${
                        selectedFieldId === field.id ? "selected" : ""
                      }`}
                    >
                      <button
                        type="button"
                        className="field-select"
                        onClick={() => {
                          setSelectedFieldId(field.id);
                          setFieldFormOpen(false);
                          resetFieldForm();
                          setCropFormOpen(false);
                        }}
                      >
                        <span className="field-icon">🗺️</span>

                        <span className="field-copy">
                          <strong>{field.field_name}</strong>

                          <small>
                            {field.area_acres !== null
                              ? `${Number(field.area_acres).toFixed(3)} ${t.acres}`
                              : t.noArea}
                          </small>

                          {field.area_sqm !== null && (
                            <small>
                              {Number(field.area_sqm).toFixed(1)} {t.sqm}
                            </small>
                          )}

                          <small className="mapping-method">
                            {field.mapping_method === "manual"
                              ? t.manual
                              : field.mapping_method === "hybrid"
                                ? t.hybrid
                                : t.gps}
                          </small>

                          <small className="field-crop-count">
                            🌱 {fieldCrops.length} {t.cropCount}
                          </small>

                          {fieldCrops.length > 0 && (
                            <small className="field-crop-names">
                              {fieldCrops
                                .map((crop) => crop.crop_name)
                                .join(", ")}
                            </small>
                          )}
                        </span>
                      </button>

                      <div className="field-actions">
                        <button
                          type="button"
                          className="edit-control"
                          onClick={() => editField(field)}
                          title={t.editBoundary}
                          aria-label={t.editBoundary}
                        >
                          ✎
                        </button>

                        <button
                          type="button"
                          className="delete-control"
                          onClick={() => deleteField(field.id)}
                          aria-label={t.delete}
                          disabled={saving}
                        >
                          ×
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {selectedField && selectedField.farm_id === selectedFarmId && (
              <div className="selected-field-panel">
                <div className="section-heading">
                  <div>
                    <h2>{selectedField.field_name}</h2>
                    <p>{t.crops}</p>
                  </div>

                  <button
                    type="button"
                    className="primary-action"
                    onClick={() => setCropFormOpen((value) => !value)}
                  >
                    + {t.addCrop}
                  </button>
                </div>

                {cropFormOpen && (
                  <form className="farm-form" onSubmit={addCrop}>
                    <label>
                      {t.cropName} *
                      <input
                        required
                        maxLength={100}
                        value={cropName}
                        onChange={(event) => setCropName(event.target.value)}
                        placeholder="Enter crop name"
                      />
                    </label>

                    <label>
                      {t.variety}
                      <input
                        value={cropVariety}
                        onChange={(event) =>
                          setCropVariety(event.target.value)
                        }
                      />
                    </label>

                    <label>
                      {t.season}
                      <input
                        value={season}
                        onChange={(event) => setSeason(event.target.value)}
                      />
                    </label>

                    <label>
                      {t.sowing}
                      <input
                        type="date"
                        value={sowingDate}
                        onChange={(event) => setSowingDate(event.target.value)}
                      />
                    </label>

                    <label>
                      {t.harvest}
                      <input
                        type="date"
                        value={harvestDate}
                        onChange={(event) => setHarvestDate(event.target.value)}
                        min={sowingDate || undefined}
                      />
                    </label>

                    <label>
                      {t.irrigation}
                      <input
                        value={irrigation}
                        onChange={(event) =>
                          setIrrigation(event.target.value)
                        }
                      />
                    </label>

                    <label>
                      {t.status}
                      <select
                        value={cropStatus}
                        onChange={(event) =>
                          setCropStatus(event.target.value)
                        }
                      >
                        <option value="active">{t.active}</option>
                        <option value="planned">{t.planned}</option>
                        <option value="harvested">{t.harvested}</option>
                        <option value="cancelled">{t.cancelled}</option>
                      </select>
                    </label>

                    <button
                      type="submit"
                      className="primary-action"
                      disabled={saving}
                    >
                      {saving ? t.saving : t.saveCrop}
                    </button>
                  </form>
                )}

                {currentCrops.length === 0 ? (
                  <div className="empty-state">{t.noCrops}</div>
                ) : (
                  <div className="crop-list">
                    {currentCrops.map((crop) => (
                      <article className="crop-card" key={crop.id}>
                        <div className="crop-main">
                          <strong>🌾 {crop.crop_name}</strong>

                          <small>
                            {crop.crop_variety || "—"}
                            {" · "}
                            {crop.season || "—"}
                          </small>

                          <small>
                            {t.sowing}: {crop.sowing_date || t.noDate}
                          </small>

                          <small>
                            {t.harvest}: {crop.expected_harvest_date || t.noDate}
                          </small>

                          <small>
                            {t.irrigation}: {crop.irrigation_method || t.irrigationNotSet}
                          </small>

                          <span className={`crop-status status-${crop.status}`}>
                            {crop.status === "active"
                              ? t.active
                              : crop.status === "planned"
                                ? t.planned
                                : crop.status === "harvested"
                                  ? t.harvested
                                  : t.cancelled}
                          </span>
                        </div>

                        <button
                          type="button"
                          className="delete-control"
                          onClick={() => deleteCrop(crop.id)}
                          aria-label={t.delete}
                          disabled={saving}
                        >
                          ×
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        ) : farms.length > 0 ? (
          <div className="empty-state">{t.chooseFarm}</div>
        ) : null}
      </div>

      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .farm-page {
          min-height: 100vh;
          background: #f4f7f4;
          color: #263b2b;
          padding-bottom: 40px;
        }

        .farm-header {
          min-height: 58px;
          padding: 8px 5%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          background: #fff;
          border-bottom: 1px solid #e3ebe4;
        }

        .header-brand {
          color: #176b36;
          font-size: 12px;
          font-weight: 850;
          letter-spacing: 1.4px;
        }

        .back-button {
          border: 1px solid #dce7dd;
          background: #fff;
          color: #176b36;
          padding: 9px 12px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 650;
        }

        .farm-container {
          max-width: 1100px;
          margin: 0 auto;
          padding: 22px;
        }

        .farm-intro {
          padding: 23px;
          border: 1px solid #d9eadc;
          border-radius: 15px;
          background: linear-gradient(110deg, #e5f4e8, #f8fbf8);
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          margin-bottom: 18px;
        }

        .farm-eyebrow {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.4px;
          color: #39824d;
        }

        .farm-intro h1 {
          color: #176b36;
          margin: 7px 0;
          font-size: 27px;
        }

        .farm-intro p {
          margin: 0;
          color: #637568;
          font-size: 14px;
          line-height: 1.5;
        }

        .farm-intro-icon {
          font-size: 43px;
          flex-shrink: 0;
        }

        .overview-section {
          margin-bottom: 17px;
        }

        .overview-section > h2 {
          font-size: 18px;
          color: #176b36;
          margin: 0 0 11px;
        }

        .overview-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 11px;
        }

        .overview-card {
          background: #fff;
          border: 1px solid #e1e9e2;
          border-radius: 12px;
          padding: 14px;
          display: grid;
          gap: 6px;
          min-width: 0;
        }

        .overview-icon {
          font-size: 22px;
        }

        .overview-card > small {
          color: #718073;
          font-size: 11px;
        }

        .overview-card > strong {
          color: #176b36;
          font-size: 22px;
          overflow-wrap: anywhere;
        }

        .unit-label {
          font-size: 11px;
          font-weight: 500;
        }

        .farm-section,
        .selected-field-panel {
          background: #fff;
          border: 1px solid #e1e9e2;
          border-radius: 13px;
          padding: 18px;
          margin-bottom: 16px;
          box-shadow: 0 2px 8px rgba(20, 60, 30, 0.035);
        }

        .section-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 15px;
        }

        .section-heading h2 {
          color: #176b36;
          font-size: 19px;
          margin: 0 0 4px;
        }

        .section-heading p {
          color: #718073;
          font-size: 12px;
          margin: 0;
        }

        .primary-action,
        .secondary-action {
          border: 0;
          border-radius: 8px;
          padding: 10px 14px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.15s ease, transform 0.15s ease;
        }

        .primary-action {
          color: white;
          background: #176b36;
        }

        .primary-action:hover:not(:disabled) {
          background: #10552a;
        }

        .primary-action:disabled,
        .secondary-action:disabled,
        .delete-control:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .secondary-action {
          background: #edf5ee;
          color: #176b36;
          border: 1px solid #d7e8da;
        }

        .secondary-action:hover:not(:disabled) {
          background: #e1f0e3;
        }

        .farm-list,
        .field-list,
        .crop-list {
          display: grid;
          gap: 9px;
        }

        .farm-card,
        .field-card,
        .crop-card {
          display: flex;
          align-items: center;
          gap: 12px;
          border: 1px solid #e1e9e2;
          border-radius: 10px;
          padding: 12px;
          background: #fff;
          min-width: 0;
        }

        .farm-card.selected,
        .field-card.selected {
          border-color: #39824d;
          background: #f0f8f1;
        }

        .farm-select,
        .field-select {
          display: flex;
          align-items: center;
          gap: 12px;
          flex: 1;
          min-width: 0;
          border: 0;
          background: transparent;
          text-align: left;
          cursor: pointer;
          color: inherit;
          padding: 0;
        }

        .farm-card-icon,
        .field-icon {
          font-size: 25px;
          flex-shrink: 0;
        }

        .farm-card-copy,
        .field-copy {
          display: grid;
          gap: 4px;
          flex: 1;
          min-width: 0;
        }

        .farm-card-copy small,
        .field-copy small,
        .crop-card small {
          color: #718073;
          font-size: 12px;
          overflow-wrap: anywhere;
          line-height: 1.45;
        }

        .farm-card-stats,
        .field-crop-count {
          color: #39824d !important;
          font-weight: 650;
        }

        .field-crop-names {
          color: #526456 !important;
        }

        .farm-actions,
        .field-actions {
          display: flex;
          gap: 7px;
          align-items: center;
          flex-shrink: 0;
        }

        .edit-control {
          flex-shrink: 0;
          border: 1px solid #d7e8da;
          background: #edf5ee;
          color: #176b36;
          border-radius: 7px;
          width: 34px;
          height: 30px;
          font-size: 18px;
          cursor: pointer;
        }

        .delete-control {
          flex-shrink: 0;
          border: 0;
          background: #fff0ee;
          color: #bd4337;
          border-radius: 7px;
          width: 30px;
          height: 30px;
          font-size: 20px;
          cursor: pointer;
        }

        .field-card {
          justify-content: space-between;
        }

        .farm-form {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
          padding: 15px;
          border: 1px solid #e3ebe4;
          border-radius: 10px;
          margin-bottom: 15px;
          background: #fbfdfb;
        }

        .farm-form label {
          display: grid;
          gap: 6px;
          font-size: 12px;
          font-weight: 700;
          color: #526456;
          min-width: 0;
        }

        .farm-form input,
        .farm-form select {
          width: 100%;
          min-height: 41px;
          padding: 9px 10px;
          border: 1px solid #d9e3da;
          border-radius: 7px;
          background: white;
          color: #263b2b;
          font: inherit;
          font-weight: 400;
        }

        .farm-form input:focus,
        .farm-form select:focus {
          outline: 2px solid #9ac9a4;
          border-color: #39824d;
        }

        .farm-form > button {
          justify-self: start;
          align-self: end;
        }

        .field-form {
          grid-template-columns: 1fr;
        }

        .field-form > label {
          max-width: 520px;
        }

        .form-title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .form-title-row h3 {
          margin: 0;
          color: #176b36;
          font-size: 17px;
        }

        .full-width {
          grid-column: 1 / -1;
        }

        .mapping-info {
          display: grid;
          gap: 6px;
          padding: 11px;
          background: #f0f8f1;
          border: 1px solid #dcebdd;
          border-radius: 8px;
          color: #176b36;
          font-size: 12px;
        }

        .mapping-info p {
          margin: 0;
          line-height: 1.5;
        }

        .mapping-note {
          color: #637568;
        }

        .mapping-method {
          font-size: 10px !important;
        }

        .map-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .gps-detail {
          font-size: 12px;
          color: #526456;
          margin: 0;
          overflow-wrap: anywhere;
        }

        .farm-map-wrapper {
          width: 100%;
          min-width: 0;
        }

        .farm-map-help {
          font-size: 12px;
          color: #526456;
          margin-bottom: 7px;
        }

        .farm-map {
          width: 100%;
          height: 390px;
          border-radius: 10px;
          border: 1px solid #dce7dd;
          z-index: 1;
        }

        .map-loading {
          height: 300px;
          display: grid;
          place-items: center;
          background: #edf3ed;
          border-radius: 10px;
        }

        .farm-map-overview {
          padding: 14px;
          border: 1px solid #e1e9e2;
          border-radius: 11px;
          background: #fbfdfb;
          margin-bottom: 18px;
        }

        .map-overview-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          margin-bottom: 13px;
        }

        .map-overview-heading h3 {
          margin: 0 0 5px;
          color: #176b36;
          font-size: 16px;
        }

        .map-overview-heading p {
          margin: 0;
          color: #718073;
          font-size: 12px;
          line-height: 1.5;
        }

        .mapped-count {
          color: #176b36;
          background: #e7f4e9;
          border: 1px solid #d5e9d8;
          border-radius: 20px;
          padding: 6px 10px;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
        }

        .map-field-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 15px;
          padding: 11px 0;
          color: #526456;
          font-size: 11px;
        }

        .map-field-legend span {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .legend-dot {
          display: inline-block;
          width: 10px;
          height: 10px;
          border-radius: 50%;
        }

        .saved-dot {
          background: #176b36;
        }

        .selected-dot {
          background: #f59e0b;
        }

        .map-field-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
          margin-top: 4px;
        }

        .map-field-item {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          text-align: left;
          border: 1px solid #e1e9e2;
          background: white;
          color: #263b2b;
          padding: 10px;
          border-radius: 8px;
          cursor: pointer;
          min-width: 0;
        }

        .map-field-item.active {
          border-color: #e6a32a;
          background: #fff9eb;
        }

        .map-field-item > span:first-child {
          display: grid;
          gap: 4px;
          min-width: 0;
        }

        .map-field-item strong {
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .map-field-item small {
          color: #718073;
          font-size: 11px;
        }

        .selected-label {
          color: #95600b;
          font-size: 10px;
          font-weight: 800;
          flex-shrink: 0;
        }

        .map-empty-state {
          margin-top: 5px;
        }

        .area-summary {
          display: flex;
          gap: 30px;
          flex-wrap: wrap;
          background: #f0f8f1;
          border: 1px solid #dcebdd;
          border-radius: 9px;
          padding: 13px;
        }

        .area-summary > div {
          display: grid;
          gap: 5px;
        }

        .area-summary small {
          color: #637568;
          font-size: 11px;
        }

        .area-summary strong {
          color: #176b36;
          font-size: 17px;
        }

        .area-note {
          color: #8a682f;
          background: #fff8e8;
          border-radius: 7px;
          padding: 10px;
          font-size: 11px;
          line-height: 1.5;
          margin: 0;
        }

        .full-action {
          width: fit-content;
        }

        .crop-card {
          align-items: flex-start;
          justify-content: space-between;
        }

        .crop-main {
          display: grid;
          gap: 6px;
          min-width: 0;
        }

        .crop-status {
          width: fit-content;
          padding: 4px 8px;
          border-radius: 20px;
          background: #edf5ee;
          color: #176b36;
          font-size: 11px;
          font-weight: 700;
        }

        .status-harvested {
          background: #edf0f5;
          color: #46566c;
        }

        .status-planned {
          background: #fff8e8;
          color: #8a682f;
        }

        .status-cancelled {
          background: #fff0ee;
          color: #bd4337;
        }

        .empty-state {
          padding: 25px 15px;
          text-align: center;
          color: #718073;
          background: #f8faf8;
          border: 1px dashed #dce7dd;
          border-radius: 10px;
          font-size: 13px;
        }

        .farm-message {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 11px 13px;
          border-radius: 8px;
          margin-bottom: 12px;
          font-size: 13px;
          line-height: 1.5;
        }

        .farm-message button {
          border: 0;
          background: transparent;
          font-size: 20px;
          cursor: pointer;
        }

        .success-message {
          background: #e4f4e7;
          color: #176b36;
        }

        .error-message {
          background: #fff0ee;
          color: #a52e27;
        }

        .loading-text {
          padding: 30px;
          text-align: center;
        }

        @media (max-width: 760px) {
          .overview-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .farm-container {
            padding: 12px;
          }

          .farm-intro {
            padding: 16px;
          }

          .farm-intro h1 {
            font-size: 21px;
          }

          .farm-intro p {
            font-size: 12px;
            line-height: 1.5;
          }

          .farm-section,
          .selected-field-panel {
            padding: 13px;
          }

          .section-heading {
            align-items: flex-start;
          }

          .section-heading h2 {
            font-size: 16px;
          }

          .primary-action,
          .secondary-action {
            padding: 9px 10px;
            font-size: 12px;
          }

          .farm-form {
            grid-template-columns: 1fr;
            padding: 11px;
          }

          .farm-map {
            height: 310px;
          }

          .area-summary {
            gap: 15px;
          }

          .field-actions,
          .farm-actions {
            gap: 5px;
          }

          .form-title-row {
            flex-wrap: wrap;
          }

          .overview-card {
            padding: 11px;
          }

          .overview-card > strong {
            font-size: 19px;
          }

          .farm-card,
          .field-card {
            padding: 10px;
            gap: 7px;
          }

          .farm-card-icon,
          .field-icon {
            font-size: 21px;
          }

          .farm-card-copy small,
          .field-copy small {
            font-size: 11px;
          }

          .edit-control {
            width: 31px;
            height: 29px;
          }

          .delete-control {
            width: 29px;
            height: 29px;
          }

          .farm-header {
            padding: 8px 12px;
          }

          .farm-map-overview {
            padding: 10px;
          }

          .map-field-list {
            grid-template-columns: 1fr;
          }

          .map-overview-heading h3 {
            font-size: 15px;
          }
        }

        @media (max-width: 360px) {
          .farm-actions,
          .field-actions {
            flex-direction: column;
          }

          .section-heading {
            flex-wrap: wrap;
          }

          .farm-intro-icon {
            font-size: 32px;
          }
        }
      `}</style>
    </main>
  );
}
