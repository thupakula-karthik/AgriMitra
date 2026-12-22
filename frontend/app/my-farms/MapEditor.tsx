
"use client";

import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polygon,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";

import type { LatLngTuple } from "leaflet";
import "leaflet/dist/leaflet.css";

interface SavedField {
  id: string;
  name: string;
  boundaryPoints: LatLngTuple[];
  areaAcres: number | null;
}

interface MapEditorProps {
  center: LatLngTuple;
  pin: LatLngTuple | null;
  boundaryPoints: LatLngTuple[];
  onMapClick: (point: LatLngTuple) => void;

  savedFields?: SavedField[];
  selectedFieldId?: string | null;
  readOnly?: boolean;
}

type MapStyle = "street" | "satellite";

function MapClickHandler({
  onMapClick,
  readOnly,
}: {
  onMapClick: (point: LatLngTuple) => void;
  readOnly: boolean;
}) {
  useMapEvents({
    click(event) {
      if (!readOnly) {
        onMapClick([event.latlng.lat, event.latlng.lng]);
      }
    },
  });

  return null;
}

function MapCenterUpdater({
  center,
  selectedFieldId,
}: {
  center: LatLngTuple;
  selectedFieldId?: string | null;
}) {
  const map = useMap();

  useEffect(() => {
    map.flyTo(center, selectedFieldId ? 17 : map.getZoom(), {
      animate: true,
      duration: 0.7,
    });
  }, [center, selectedFieldId, map]);

  return null;
}

function MapResizeHandler() {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => window.clearTimeout(timer);
  }, [map]);

  return null;
}

export default function MapEditor({
  center,
  pin,
  boundaryPoints,
  onMapClick,
  savedFields = [],
  selectedFieldId = null,
  readOnly = false,
}: MapEditorProps) {
  const [mapStyle, setMapStyle] = useState<MapStyle>("street");

  const tileUrl =
    mapStyle === "satellite"
      ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

  const attribution =
    mapStyle === "satellite"
      ? "Tiles &copy; Esri"
      : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  return (
    <div className="farm-map-wrapper">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "12px",
        }}
      >
        <div className="farm-map-help">
          {readOnly
            ? "View your saved field boundaries on the map."
            : "Click on the map to add field boundary points."}
        </div>

        <div
          style={{
            display: "flex",
            gap: "6px",
            padding: "4px",
            background: "#eef2ef",
            borderRadius: "10px",
          }}
        >
          <button
            type="button"
            onClick={() => setMapStyle("street")}
            style={{
              padding: "8px 13px",
              border: "none",
              borderRadius: "7px",
              background:
                mapStyle === "street" ? "#176b36" : "transparent",
              color: mapStyle === "street" ? "#ffffff" : "#334155",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Street
          </button>

          <button
            type="button"
            onClick={() => setMapStyle("satellite")}
            style={{
              padding: "8px 13px",
              border: "none",
              borderRadius: "7px",
              background:
                mapStyle === "satellite" ? "#176b36" : "transparent",
              color: mapStyle === "satellite" ? "#ffffff" : "#334155",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Satellite
          </button>
        </div>
      </div>

      <MapContainer
        center={center}
        zoom={16}
        scrollWheelZoom
        className="farm-map"
        style={{
          height: "min(390px, 55vh)",
          minHeight: "280px",
          width: "100%",
          display: "block",
          borderRadius: "12px",
        }}
      >
        <TileLayer
          key={mapStyle}
          attribution={attribution}
          url={tileUrl}
        />

        <MapCenterUpdater
          center={center}
          selectedFieldId={selectedFieldId}
        />

        <MapResizeHandler />

        <MapClickHandler
          onMapClick={onMapClick}
          readOnly={readOnly}
        />

        {/* All saved field boundaries */}
        {savedFields.map((field) => {
          if (field.boundaryPoints.length < 3) {
            return null;
          }

          const isSelected = field.id === selectedFieldId;

          return (
            <Polygon
              key={field.id}
              positions={field.boundaryPoints}
              pathOptions={{
                color: isSelected ? "#f59e0b" : "#176b36",
                weight: isSelected ? 5 : 3,
                fillColor: isSelected ? "#fbbf24" : "#55b96b",
                fillOpacity: isSelected ? 0.35 : 0.2,
              }}
            >
              <Tooltip sticky>
                <div style={{ minWidth: "130px" }}>
                  <strong>{field.name}</strong>
                  <br />
                  Area:{" "}
                  {field.areaAcres !== null
                    ? `${Number(field.areaAcres).toFixed(2)} acres`
                    : "Not available"}
                  {isSelected && (
                    <>
                      <br />
                      <strong>Selected field</strong>
                    </>
                  )}
                </div>
              </Tooltip>
            </Polygon>
          );
        })}

        {/* Current field being created or edited */}
        {boundaryPoints.length >= 3 && (
          <Polygon
            positions={boundaryPoints}
            pathOptions={{
              color: "#2563eb",
              weight: 3,
              fillColor: "#60a5fa",
              fillOpacity: 0.3,
              dashArray: "7 5",
            }}
          />
        )}

        {/* Current GPS pin */}
        {pin && (
          <CircleMarker
            center={pin}
            radius={8}
            pathOptions={{
              color: "#ffffff",
              weight: 3,
              fillColor: "#176b36",
              fillOpacity: 1,
            }}
          >
            <Tooltip>GPS location</Tooltip>
          </CircleMarker>
        )}

        {/* Boundary points being marked */}
        {boundaryPoints.map((point, index) => (
          <CircleMarker
            key={`${index}-${point[0]}-${point[1]}`}
            center={point}
            radius={5}
            pathOptions={{
              color: "#ffffff",
              weight: 2,
              fillColor: "#e58b22",
              fillOpacity: 1,
            }}
          >
            <Tooltip>Point {index + 1}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "14px",
          marginTop: "12px",
          fontSize: "12px",
          color: "#475569",
        }}
      >
        <span>🟢 Saved fields</span>
        <span>🟠 Selected field</span>
        <span>🔵 Current boundary</span>
        <span>📍 GPS location</span>
      </div>

      {!readOnly && (
        <p
          style={{
            fontSize: "12px",
            color: "#64748b",
            marginTop: "8px",
          }}
        >
          Use the map to mark boundary points. Add at least three points to
          create a field boundary.
        </p>
      )}
    </div>
  );
}
