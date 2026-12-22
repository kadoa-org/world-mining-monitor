import L from "leaflet";
import React, { useMemo } from "react";
import { CircleMarker, Tooltip as LeafletTooltip, MapContainer, Popup, TileLayer } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import "leaflet/dist/leaflet.css";
import { COMMODITY_COLORS, commodityLabel } from "./constants";
import { navigate, withBase } from "./router";

const BUBBLE_MIN = 4;
const BUBBLE_MAX = 22;

function getBubbleRadius(output, logMax) {
  if (!output || output <= 0) return BUBBLE_MIN;
  const normalized = Math.log10(output + 1) / logMax;
  return BUBBLE_MIN + normalized * (BUBBLE_MAX - BUBBLE_MIN);
}

function formatOutput(value, unit) {
  if (!Number.isFinite(Number(value))) return "--";
  const number = Number(value);
  if (unit === "kt") {
    if (number >= 1000) return `${(number / 1000).toFixed(1)} Mt`;
    if (number >= 1) return `${number.toFixed(1)} kt`;
    return `${(number * 1000).toFixed(0)} t`;
  }
  const display = number.toLocaleString("en-US", { maximumFractionDigits: number >= 1 ? 1 : 3 });
  return unit ? `${display} ${unit}` : display;
}

function createClusterIcon(cluster) {
  const count = cluster.getChildCount();
  const size = count < 10 ? 30 : count < 30 ? 36 : 42;

  return L.divIcon({
    html: `<div style="
      width: ${size}px;
      height: ${size}px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.85);
      border: 1.5px solid #b1b4b6;
      color: #23252a;
      font-size: 11px;
      font-weight: 700;
      font-family: "Atkinson Hyperlegible", arial, sans-serif;
      box-shadow: 0 1px 3px rgba(17,17,17,0.12);
    ">${count}</div>`,
    className: "custom-cluster-icon",
    iconSize: L.point(size, size),
  });
}

/**
 * `points`: { mine, values: [{ commodity, value?, unit? }] }. Without values a circle only marks the place. `linked`
 * adds a link to the mine's page.
 */
export default function MiningMap({ points, height = 560, center = [20, 10], zoom = 2, scaleByOutput = false, period, linked = true }) {
  const markers = useMemo(() => {
    const outputOf = (point) => (typeof point.values[0]?.value === "number" ? point.values[0].value : 0);
    const logMax = Math.log10(Math.max(...points.map(outputOf), 1) + 1);
    return points.map((point) => ({
      ...point,
      color: COMMODITY_COLORS[point.values[0]?.commodity] || "#6b7280",
      radius: scaleByOutput ? getBubbleRadius(outputOf(point), logMax) : BUBBLE_MIN + 2,
    }));
  }, [points, scaleByOutput]);

  return (
    <div style={{ width: "100%", height }}>
      <MapContainer
        center={center}
        zoom={zoom}
        minZoom={2}
        maxZoom={10}
        style={{ width: "100%", height: "100%" }}
        zoomControl={false}
        worldCopyJump={false}
      >
        {/* Esri World Light Gray: free, keyless, light-grey basemap. Replaced
            CARTO's basemaps.cartocdn.com, which began serving "API KEY REQUIRED"
            watermarked tiles to keyless requests. ArcGIS tile order is z/y/x,
            not Leaflet's default z/x/y. */}
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
          maxZoom={16}
          attribution="Tiles &copy; Esri"
        />
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
          maxZoom={16}
          minZoom={5}
          attribution="Tiles &copy; Esri"
        />

        <MarkerClusterGroup
          chunkedLoading
          maxClusterRadius={50}
          spiderfyOnMaxZoom
          showCoverageOnHover={false}
          iconCreateFunction={createClusterIcon}
        >
          {markers.map(({ mine, values, color, radius }) => {
            const known = values.some(({ value }) => value !== undefined);
            return (
              <CircleMarker
                key={mine.id}
                center={[mine.lat, mine.lng]}
                radius={radius}
                pathOptions={{
                  fillColor: color,
                  fillOpacity: 0.55,
                  color: color,
                  weight: 1.5,
                  opacity: 0.85,
                }}
              >
                <LeafletTooltip direction="top" offset={[0, -radius]} className="mine-leaflet-tooltip">
                  <span style={{ fontWeight: 600 }}>{mine.name}</span>
                  <br />
                  <span style={{ color: "#505a5f" }}>{mine.company}</span>
                </LeafletTooltip>
                <Popup className="mine-popup" maxWidth={340} minWidth={260}>
                  <section className="mine-popup-card" aria-labelledby={`mine-popup-${mine.id}`}>
                    <header className="mine-popup-header">
                      <h3 id={`mine-popup-${mine.id}`}>{mine.name}</h3>
                    </header>

                    <div className="mine-popup-body">
                      <dl className="mine-popup-summary">
                        <div>
                          <dt>Company</dt>
                          <dd>{mine.company}</dd>
                        </div>
                        <div>
                          <dt>Country</dt>
                          <dd>{mine.country || "Not available"}</dd>
                        </div>
                        {period ? (
                          <div>
                            <dt>Period</dt>
                            <dd>{period}</dd>
                          </div>
                        ) : null}
                      </dl>

                      <div className="mine-popup-production">
                        <h4>{known ? "Output" : "Commodities"}</h4>
                        <dl>
                          {values.slice(0, 6).map(({ commodity, value, unit }) => (
                            <div key={commodity}>
                              <dt>
                                <span className="mine-popup-dot" style={{ backgroundColor: COMMODITY_COLORS[commodity] || "#6b7280" }} aria-hidden="true" />
                                {commodityLabel(commodity)}
                              </dt>
                              {value !== undefined && <dd>{formatOutput(value, unit)}</dd>}
                            </div>
                          ))}
                        </dl>
                      </div>
                    </div>

                    {linked && (
                      <footer className="mine-popup-footer">
                        <a href={withBase(`/mine/${mine.id}`)} onClick={(event) => { event.preventDefault(); navigate(`/mine/${mine.id}`); }}>
                          View {mine.name}
                        </a>
                      </footer>
                    )}
                  </section>
                </Popup>
              </CircleMarker>
            );
          })}
        </MarkerClusterGroup>
      </MapContainer>
    </div>
  );
}
