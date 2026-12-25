"use client";

import { useEffect, useMemo, useState } from "react";
import { normalizeCoordinate } from "./location-utils";

type LocationMapPickerProps = {
  id: string;
  label: string;
  help: string;
  latitude: number;
  longitude: number;
  onChange: (coordinate: { latitude: number; longitude: number }) => void;
  privatePin?: boolean;
  useCurrentLocationLabel?: string;
  clickHint?: string;
  unavailableMessage?: string;
};

const TILE_SIZE = 256;
const MAP_WIDTH = 640;
const MAP_HEIGHT = 320;
const MIN_ZOOM = 3;
const MAX_ZOOM = 18;
const DEFAULT_ZOOM = 13;
const MAX_LATITUDE = 85.05112878;

function clampLatitude(latitude: number) {
  return Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latitude));
}

function worldPosition(latitude: number, longitude: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const lat = clampLatitude(latitude) * (Math.PI / 180);
  return {
    x: ((longitude + 180) / 360) * scale,
    y: ((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2) * scale,
  };
}

function coordinateAt(worldX: number, worldY: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const longitude = (worldX / scale) * 360 - 180;
  const latitude =
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * worldY) / scale))) * 180) /
    Math.PI;
  return {
    latitude: normalizeCoordinate(clampLatitude(latitude)),
    longitude: normalizeCoordinate(((longitude + 540) % 360) - 180),
  };
}

export function LocationMapPicker({
  id,
  label,
  help,
  latitude,
  longitude,
  onChange,
  privatePin = false,
  useCurrentLocationLabel = "Use my location",
  clickHint = "Click to move the pin",
  unavailableMessage = "Location access was unavailable. Click the map instead.",
}: LocationMapPickerProps) {
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [geolocationError, setGeolocationError] = useState(false);
  const center = useMemo(
    () => worldPosition(latitude, longitude, zoom),
    [latitude, longitude, zoom],
  );
  const originX = center.x - MAP_WIDTH / 2;
  const originY = center.y - MAP_HEIGHT / 2;
  const firstTileX = Math.floor(originX / TILE_SIZE);
  const firstTileY = Math.floor(originY / TILE_SIZE);
  const tileColumns = Math.ceil(MAP_WIDTH / TILE_SIZE) + 2;
  const tileRows = Math.ceil(MAP_HEIGHT / TILE_SIZE) + 2;
  const tileCount = 2 ** zoom;
  const tiles = Array.from({ length: tileColumns * tileRows }, (_, index) => {
    const column = index % tileColumns;
    const row = Math.floor(index / tileColumns);
    const x = firstTileX + column;
    const y = firstTileY + row;
    const wrappedX = ((x % tileCount) + tileCount) % tileCount;
    if (y < 0 || y >= tileCount) return null;
    return {
      key: `${zoom}-${wrappedX}-${y}`,
      src: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${y}.png`,
      left: x * TILE_SIZE - originX,
      top: y * TILE_SIZE - originY,
    };
  }).filter(Boolean) as Array<{
    key: string;
    src: string;
    left: number;
    top: number;
  }>;
  const pin = worldPosition(latitude, longitude, zoom);

  function pick(event: React.MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    onChange(
      coordinateAt(
        originX + event.clientX - rect.left,
        originY + event.clientY - rect.top,
        zoom,
      ),
    );
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setGeolocationError(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeolocationError(false);
        setZoom(Math.max(zoom, 15));
        onChange({
          latitude: normalizeCoordinate(position.coords.latitude),
          longitude: normalizeCoordinate(position.coords.longitude),
        });
      },
      () => setGeolocationError(true),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = "https://tile.openstreetmap.org";
    document.head.appendChild(link);
    return () => link.remove();
  }, []);

  return (
    <div className="location-picker" id={id}>
      <div className="location-picker-heading">
        <div>
          <p className="location-picker-label">{label}</p>
          <p className="form-help">{help}</p>
        </div>
        <div className="location-picker-actions">
          <button
            type="button"
            className="button ghost small"
            onClick={useCurrentLocation}
          >
            {useCurrentLocationLabel}
          </button>
          <button
            type="button"
            className="map-zoom-button"
            onClick={() => setZoom((value) => Math.max(MIN_ZOOM, value - 1))}
            aria-label="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            className="map-zoom-button"
            onClick={() => setZoom((value) => Math.min(MAX_ZOOM, value + 1))}
            aria-label="Zoom in"
          >
            +
          </button>
        </div>
      </div>
      <div
        className="location-map"
        role="application"
        aria-label={`${label}. Click the map to place a pin.`}
        onClick={pick}
      >
        {tiles.map((tile) => (
          <img
            key={tile.key}
            src={tile.src}
            alt=""
            aria-hidden="true"
            className="location-map-tile"
            style={{ left: tile.left, top: tile.top }}
          />
        ))}
        <span
          className={`location-map-pin${privatePin ? " private" : ""}`}
          style={{ left: pin.x - originX, top: pin.y - originY }}
          aria-hidden="true"
        />
        <span className="location-map-hint">{clickHint}</span>
      </div>
      <p className="location-map-attribution">© OpenStreetMap contributors</p>
      {geolocationError ? (
        <p className="form-error" role="status">
          {unavailableMessage}
        </p>
      ) : null}
    </div>
  );
}
