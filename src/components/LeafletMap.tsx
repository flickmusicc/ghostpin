import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LMap } from "leaflet";

type Props = {
  center: [number, number];
  zoom?: number;
  interactive?: boolean;
  marker?: boolean;
  onMove?: (lat: number, lng: number) => void;
  mapRef?: (m: LMap) => void;
};

export default function LeafletMap({ center, zoom = 15, interactive = true, marker, onMove, mapRef }: Props) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: LMap | undefined;
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !el.current) return;
      map = L.map(el.current, { zoomControl: false, attributionControl: true }).setView(center, zoom);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19,
        attribution: "",
      }).addTo(map);
      if (interactive) L.control.zoom({ position: "bottomright" }).addTo(map);
      if (marker) {
	const icon = L.divIcon({
  	className: "",
  	html: '<div class="spot-pin"></div>',
  	iconSize: [21, 30],
  	iconAnchor: [10.5, 28.5],
	});
        L.marker(center, { icon }).addTo(map);
      }
      const m = map;
      m.on("moveend", () => {
        const c = m.getCenter();
        onMove?.(c.lat, c.lng);
      });
      mapRef?.(m);
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={el} className="h-full w-full" />;
}
