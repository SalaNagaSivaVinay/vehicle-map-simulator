import React, { useEffect, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";

// Car Icon
const carIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/744/744465.png",
  iconSize: [45, 45],
  iconAnchor: [22, 22],
  popupAnchor: [0, -22],
});

// Fit map to route
function FitBounds({ coords }) {
  const map = useMap();
  useEffect(() => {
    if (!coords || coords.length === 0) return;
    const bounds = L.latLngBounds(coords);
    map.fitBounds(bounds, { padding: [50, 50] });
  }, [coords, map]);
  return null;
}

export default function MapComponent() {
  const [route, setRoute] = useState([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentPos, setCurrentPos] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [showPopup, setShowPopup] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [distance, setDistance] = useState(0);
  const rafRef = useRef(null);

  // Fetch real route following roads
  useEffect(() => {
    const start = [78.486671, 17.385044]; // [lng, lat]
    const end = [78.489671, 17.388044];

    fetch(
      `https://router.project-osrm.org/route/v1/driving/${start.join(",")};${end.join(
        ","
      )}?overview=full&geometries=geojson`
    )
      .then((res) => res.json())
      .then((data) => {
        const coords = data.routes[0].geometry.coordinates.map(([lng, lat]) => ({
          lat,
          lng,
        }));
        setRoute(coords);
        if (coords.length) setCurrentPos(coords[0]);
      })
      .catch(() => alert("Failed to load route. Try again later."));
  }, []);

  // Animate movement
  useEffect(() => {
    if (!playing || route.length === 0) return;

    let t0 = null;
    const animate = (t) => {
      if (!t0) t0 = t;
      const dt = ((t - t0) / 1000) * speedMultiplier;
      t0 = t;

      let newIndex = index + dt * 1.5; // control speed

      if (newIndex >= route.length - 1) {
        newIndex = route.length - 1;
        setPlaying(false);
      }

      const iLow = Math.floor(newIndex);
      const iHigh = Math.min(iLow + 1, route.length - 1);
      const f = newIndex - iLow;

      if (route[iLow] && route[iHigh]) {
        const lat = route[iLow].lat + (route[iHigh].lat - route[iLow].lat) * f;
        const lng = route[iLow].lng + (route[iHigh].lng - route[iLow].lng) * f;
        setCurrentPos({ lat, lng });
      }

      // calculate traveled distance
      if (route[iLow] && route[iHigh]) {
        const dist = L.latLng(route[iLow]).distanceTo(L.latLng(route[iHigh])) / 1000;
        setDistance((prev) => prev + dist);
      }

      setIndex(newIndex);
      setElapsed((prev) => prev + dt);
      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing, route, index, speedMultiplier]);

  const togglePlay = () => setPlaying((p) => !p);
  const reset = () => {
    setPlaying(false);
    setIndex(0);
    setElapsed(0);
    setDistance(0);
    if (route.length) setCurrentPos(route[0]);
  };
  const handleSpeedChange = (e) => setSpeedMultiplier(Number(e.target.value));

  return (
    <div
      className="app"
      style={{
        width: "100%",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Map Area */}
      <div style={{ flex: 1, position: "relative" }}>
        <MapContainer
          center={route.length ? [route[0].lat, route[0].lng] : [17.385044, 78.486671]}
          zoom={15}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {route.length > 0 && (
            <>
              <Polyline positions={route.map((p) => [p.lat, p.lng])} color="blue" weight={4} />
              {currentPos && (
                <Marker
                  position={[currentPos.lat, currentPos.lng]}
                  icon={carIcon}
                  eventHandlers={{ click: () => setShowPopup(true) }}
                >
                  {showPopup && (
                    <Popup onClose={() => setShowPopup(false)}>
                      <div style={{ fontSize: "14px", lineHeight: "1.4" }}>
                        <h3>WIRELESS O</h3>
                        <p>Jul 20, 07:09 AM</p>
                        <p>A/23/28, Vijay Naga</p>
                        <p><b>Speed:</b> {(speedMultiplier * 30).toFixed(2)} km/h</p>
                        <p><b>Total Distance:</b> {distance.toFixed(2)} km</p>
                        <p><b>Status:</b> {playing ? "RUNNING" : "STOPPED"}</p>
                        <p><b>Battery:</b> 16%</p>

                        <div style={{ marginTop: "10px" }}>
                          <button style={{ marginRight: "5px" }}>Configure</button>
                          <select>
                            <option>Today</option>
                            <option>Yesterday</option>
                            <option>This Week</option>
                            <option>Previous Week</option>
                            <option>This Month</option>
                            <option>Previous Month</option>
                            <option>Custom</option>
                          </select>
                          <button style={{ marginLeft: "5px" }}>SHOW</button>
                        </div>
                      </div>
                    </Popup>
                  )}
                </Marker>
              )}
              <FitBounds coords={route.map((p) => [p.lat, p.lng])} />
            </>
          )}
        </MapContainer>

        {/* Map Action Icons */}
        <div
          style={{
            position: "absolute",
            top: "10px",
            right: "10px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            zIndex: 1000,
          }}
        >
          <button title="Traffic">
            🚦
          </button>
          <button title="Layers">
            🗺️
          </button>
          <button title="Configuration" onClick={() => setShowConfig((prev) => !prev)}>
            💻
          </button>
        </div>

        {/* Configuration Panel */}
        {showConfig && (
          <div
            style={{
              position: "absolute",
              top: "60px",
              right: "10px",
              background: "white",
              padding: "10px",
              borderRadius: "8px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
              zIndex: 1001,
            }}
          >
            <h4>Configuration</h4>
            <label>
              Speed Multiplier:
              <input
                type="range"
                min="0.25"
                max="4"
                step="0.25"
                value={speedMultiplier}
                onChange={handleSpeedChange}
              />
            </label>
            <p>Speed: {speedMultiplier}x</p>
            <button onClick={() => setShowConfig(false)}>Close</button>
          </div>
        )}
      </div>

      {/* 🎛️ Bottom Controls */}
      <div
        className="controls"
        style={{
          background: "#f2f2f2",
          padding: "1rem",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <h2>Vehicle Simulator</h2>
        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={togglePlay}>{playing ? "Pause" : "Play"}</button>
          <button onClick={reset}>Reset</button>
        </div>

        <div style={{ marginTop: "10px" }}>
          <label>
            Speed: {speedMultiplier}x
            <input
              type="range"
              min="0.25"
              max="4"
              step="0.25"
              value={speedMultiplier}
              onChange={handleSpeedChange}
              style={{ width: "100%" }}
            />
          </label>
        </div>

        <p style={{ marginTop: "8px" }}>⏱ Elapsed: {elapsed.toFixed(1)}s</p>
        <p> Distance: {distance.toFixed(2)} km</p>
      </div>
    </div>
  );
}