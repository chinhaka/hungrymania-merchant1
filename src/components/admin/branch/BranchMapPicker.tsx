'use client';

import React, { useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';

interface BranchMapPickerProps {
  latitude: string;
  longitude: string;
  googleMapsUrl: string;
  canEdit: boolean;
  onSelectCoordinates: (
    lat: string,
    lng: string,
    mapsUrl: string,
    placeId?: string
  ) => void;
  onUseCurrentGps: () => void;
}

declare global {
  interface Window {
    google?: any;
  }
}

export default function BranchMapPicker({
  latitude,
  longitude,
  googleMapsUrl,
  canEdit,
  onSelectCoordinates,
  onUseCurrentGps,
}: BranchMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  const parsedLat = parseFloat(latitude);
  const parsedLng = parseFloat(longitude);
  const hasValidCoords = !Number.isNaN(parsedLat) && !Number.isNaN(parsedLng);

  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey || typeof window === 'undefined' || !mapContainerRef.current) return;

    function initMap() {
      if (!mapContainerRef.current || !window.google?.maps) return;
      const center = hasValidCoords
        ? { lat: parsedLat, lng: parsedLng }
        : { lat: 7.775, lng: 80.568 };

      const map = new window.google.maps.Map(mapContainerRef.current, {
        center,
        zoom: hasValidCoords ? 16 : 11,
        mapTypeControl: false,
        streetViewControl: false,
      });

      const marker = new window.google.maps.Marker({
        position: center,
        map,
        draggable: canEdit,
      });

      if (canEdit) {
        map.addListener('click', (e: any) => {
          const lat = e.latLng.lat().toFixed(7);
          const lng = e.latLng.lng().toFixed(7);
          marker.setPosition(e.latLng);
          const placeId = e.placeId ? String(e.placeId) : undefined;
          onSelectCoordinates(
            lat,
            lng,
            `https://www.google.com/maps?q=${lat},${lng}`,
            placeId
          );
        });

        marker.addListener('dragend', () => {
          const pos = marker.getPosition();
          if (!pos) return;
          const lat = pos.lat().toFixed(7);
          const lng = pos.lng().toFixed(7);
          onSelectCoordinates(lat, lng, `https://www.google.com/maps?q=${lat},${lng}`);
        });
      }

      mapInstanceRef.current = map;
      markerRef.current = marker;
    }

    if (window.google?.maps) {
      initMap();
      return;
    }

    const scriptId = 'hm-branch-gmap-script';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
      script.async = true;
      script.onload = initMap;
      document.head.appendChild(script);
    } else {
      script.addEventListener('load', initMap);
    }
  }, [canEdit, hasValidCoords, onSelectCoordinates, parsedLat, parsedLng]);

  useEffect(() => {
    if (mapInstanceRef.current && markerRef.current && hasValidCoords) {
      const nextPos = { lat: parsedLat, lng: parsedLng };
      markerRef.current.setPosition(nextPos);
      mapInstanceRef.current.panTo(nextPos);
    }
  }, [parsedLat, parsedLng, hasValidCoords]);

  const fallbackEmbedUrl = hasValidCoords
    ? `https://maps.google.com/maps?q=${encodeURIComponent(
        `${parsedLat},${parsedLng}`
      )}&z=15&output=embed`
    : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-800">
            <MapPin className="w-4 h-4 text-[#0F7626] shrink-0" aria-hidden="true" />
            <span>Choose Location on Google Map</span>
          </span>
          <span className="text-[11px] text-slate-500 block">
            Click on the map or drag the pin to set latitude, longitude, and Google Maps link.
          </span>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={onUseCurrentGps}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:border-[#0F7626] font-extrabold text-slate-800 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-[#0F7626] shrink-0" aria-hidden="true" />
            <span>Use Current Location</span>
          </button>
        )}
      </div>

      {process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ? (
        <div
          ref={mapContainerRef}
          className="w-full h-64 rounded-2xl border border-slate-300 overflow-hidden bg-slate-100"
        />
      ) : fallbackEmbedUrl ? (
        <div className="w-full h-60 rounded-2xl border border-slate-200 overflow-hidden">
          <iframe
            title="Branch Map Preview"
            src={fallbackEmbedUrl}
            className="w-full h-full border-0"
            loading="lazy"
          />
        </div>
      ) : null}

      {googleMapsUrl && (
        <div className="text-[11px]">
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-extrabold text-[#0F7626] hover:underline"
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Open Pin in Google Maps ↗</span>
          </a>
        </div>
      )}
    </div>
  );
}