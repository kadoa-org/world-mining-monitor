import L from "leaflet";
import React, { useEffect } from "react";
import { useMap, ZoomControl } from "react-leaflet";
import "./map-style.css";

// The look of every map on the site: pale sea and off-white land behind solid markers, square zoom buttons at the bottom
// right, and a key under the map, where it hides no marker.

/** Recolours the grey basemap: sea to a pale blue grey, land to off-white. The tables run from black to white. */
const ramp = (sea, land) => {
  const seaIn = 0.815, landIn = 0.937;
  return Array.from({ length: 101 }, (_, i) => {
    const v = i / 100;
    const out = v <= seaIn ? (v / seaIn) * sea : sea + ((v - seaIn) / (landIn - seaIn)) * (land - sea);
    return Math.min(1, out).toFixed(3);
  }).join(" ");
};
const RED = ramp(0.835, 0.957), GREEN = ramp(0.878, 0.953), BLUE = ramp(0.898, 0.941);

/** Zoom buttons, the basemap colours, and on touch screens one finger that scrolls the page while two move the map. */
export function MapFrame() {
  const map = useMap();
  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return undefined;
    const container = map.getContainer();
    map.dragging.disable();
    const sync = (e) => (e.touches.length >= 2 ? map.dragging.enable() : map.dragging.disable());
    container.addEventListener("touchstart", sync, { passive: true });
    container.addEventListener("touchend", sync, { passive: true });
    return () => {
      container.removeEventListener("touchstart", sync);
      container.removeEventListener("touchend", sync);
    };
  }, [map]);
  return <ZoomControl position="bottomright" />;
}

export const BasemapColours = () => (
  <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
    <filter id="map-basemap" colorInterpolationFilters="sRGB">
      <feComponentTransfer>
        <feFuncR type="table" tableValues={RED} /><feFuncG type="table" tableValues={GREEN} /><feFuncB type="table" tableValues={BLUE} />
      </feComponentTransfer>
    </filter>
  </svg>
);

/** A group of places too close together to show one by one: a solid circle with their number. */
export function clusterIcon(cluster) {
  const count = cluster.getChildCount();
  const size = count < 10 ? 30 : count < 100 ? 36 : 44;
  return L.divIcon({ html: `<span>${count}</span>`, className: "map-cluster", iconSize: L.point(size, size) });
}

/** `items`: { label, color?, group? }. A group item shows the numbered circle. */
export function MapKey({ items }) {
  return (
    <div className="map-key">
      <h4>Key</h4>
      <ul>
        {items.map((item) => (
          <li key={item.label}>{item.group ? <span className="map-cluster map-key__group" aria-hidden="true">12</span> : <span className="map-key__dot" style={{ background: item.color }} aria-hidden="true" />}{item.label}</li>
        ))}
      </ul>
    </div>
  );
}
