import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { BuildingMarker, markerId } from "./BuildingMarker";
import type { BuildingSummary } from "../types";
import { MapLegend } from "./MapLegend";

const DEFAULT_CENTER: [number, number] = [-71.4025, 41.8268]; // College Hill, Providence
const EMPTY_SET: ReadonlySet<string> = new Set();

interface Props {
  summaries: BuildingSummary[];
  selectedId: string | null;
  /** Buildings of recommended rooms: drawn with a dashed outline and a "Suggested" label. */
  suggestedIds?: ReadonlySet<string>;
  onSelect: (buildingId: string) => void;
  onClear: () => void;
  /** Defaults to VITE_MAPBOX_TOKEN. Without a token the map is replaced by a message. */
  token?: string;
}

export function CampusMap({
  summaries,
  selectedId,
  suggestedIds = EMPTY_SET,
  onSelect,
  onClear,
  token = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef(new Map<string, mapboxgl.Marker>());
  const fittedRef = useRef(false);
  const [markerEls, setMarkerEls] = useState<Record<string, HTMLElement>>({});

  const placed = summaries.filter((s) => s.coords !== null);
  const placedKey = placed.map((s) => `${s.building.id}:${s.coords!.lat}:${s.coords!.lng}`).join("|");

  // Create the map once (per token).
  useEffect(() => {
    if (!token || !containerRef.current) return;
    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: DEFAULT_CENTER,
      zoom: 15,
    });
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;
    const markers = markersRef.current;
    return () => {
      markers.forEach((m) => m.remove());
      markers.clear();
      map.remove();
      mapRef.current = null;
      fittedRef.current = false;
      setMarkerEls({});
    };
  }, [token]);

  // Keep one Mapbox marker per building that has coordinates.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const wanted = new Set(placed.map((s) => s.building.id));
    markersRef.current.forEach((marker, id) => {
      if (!wanted.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    });
    for (const s of placed) {
      const { lat, lng } = s.coords!;
      const existing = markersRef.current.get(s.building.id);
      if (existing) {
        existing.setLngLat([lng, lat]);
      } else {
        const el = document.createElement("div");
        const marker = new mapboxgl.Marker({ element: el, anchor: "center" }).setLngLat([lng, lat]).addTo(map);
        markersRef.current.set(s.building.id, marker);
      }
    }
    setMarkerEls(
      Object.fromEntries([...markersRef.current].map(([id, marker]) => [id, marker.getElement()])),
    );
    if (!fittedRef.current && placed.length > 0) {
      const lats = placed.map((s) => s.coords!.lat);
      const lngs = placed.map((s) => s.coords!.lng);
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: 80, maxZoom: 17, duration: 0 },
      );
      fittedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placedKey, token]);

  // raise the selected pin above its neighbours
  useEffect(() => {
    markersRef.current.forEach((marker, id) => {
      marker.getElement().style.zIndex = id === selectedId ? "10" : "";
    });
  }, [selectedId, placedKey]);
  
  const clearAndRefocus = () => {
    const id = selectedId;
    onClear();
    if (id) setTimeout(() => document.getElementById(markerId(id))?.focus(), 0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && selectedId) {
      e.stopPropagation();
      clearAndRefocus();
    }
  };

  if (!token) {
    return (
      <p className="bab-map-fallback" role="status">
        The map is unavailable because no Mapbox token is set. Use the building list instead.
      </p>
    );
  }

  const selected = summaries.find((s) => s.building.id === selectedId);

  return (
    // The wrapper only listens for Esc bubbling up from the focusable buttons inside it.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="bab-map" onKeyDown={onKeyDown}>
      <div ref={containerRef} className="bab-map__canvas" />
      {placed.map((s) => {
        const el = markerEls[s.building.id];
        return el
          ? createPortal(
              <BuildingMarker
                summary={s}
                selected={s.building.id === selectedId}
                suggested={suggestedIds.has(s.building.id)}
                onSelect={onSelect}
              />,
              el,
              s.building.id,
            )
          : null;
      })}
      {selected && (
        <section className="bab-map__card" aria-label={`Selected building: ${selected.building.name}`}>
          <p className="bab-map__card-title">{selected.building.name}</p>
          <p>
            {selected.availableCount} {selected.availableCount === 1 ? "room" : "rooms"} free in your time window
          </p>
          <button type="button" className="bab-btn" onClick={clearAndRefocus}>
            Close (Esc)
          </button>
        </section>
      )}
    </div>
  );
}
