import React, { useMemo } from "react";
import { CircleMarker, Tooltip as LeafletTooltip, MapContainer, Popup, TileLayer } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import "leaflet/dist/leaflet.css";
import { commodityLabel } from "./constants";
import { BasemapColours, clusterIcon, MapFrame, MapKey } from "./MapStyle.jsx";
import { navigate, withBase } from "./router";

const MINE_COLOR = "#1d70b8";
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
      radius: scaleByOutput ? getBubbleRadius(outputOf(point), logMax) : BUBBLE_MIN + 2,
    }));
  }, [points, scaleByOutput]);

  // On a phone the usual zoom would show one continent of a world map.
  const start = zoom === 2 && window.innerWidth < 640 ? 1 : zoom;
  return (
    <div className="map-frame">
    <BasemapColours />
    <div style={{ width: "100%", height: start === 1 ? Math.min(height, 380) : height }}>
      <MapContainer
        center={center}
        zoom={start}
        minZoom={1}
        maxZoom={10}
        style={{ width: "100%", height: "100%" }}
        zoomControl={false}
        scrollWheelZoom={false}
        worldCopyJump={false}
      >
        <MapFrame />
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
          iconCreateFunction={clusterIcon}
        >
          {markers.map(({ mine, values, radius }) => {
            const known = values.some(({ value }) => value !== undefined);
            return (
              <CircleMarker
                key={mine.id}
                center={[mine.lat, mine.lng]}
                radius={radius}
                pathOptions={{
                  fillColor: MINE_COLOR,
                  fillOpacity: scaleByOutput ? 0.75 : 1,
                  color: "#fff",
                  weight: 1.5,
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
    {points.length > 1 && <MapKey items={[{ label: scaleByOutput ? "One mine, larger for more output" : "One mine or plant", color: MINE_COLOR }, { label: "Number of mines close together", group: true }]} />}
    </div>
  );
}
