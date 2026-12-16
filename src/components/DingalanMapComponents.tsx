import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Crosshair,
  Home,
  MapPin,
  Radio,
  Store as StoreIcon,
} from 'lucide-react';
import { DingalanBarangay, DingalanGeo } from '../geo/dingalanGeo';
import {
  DELIVERY_METHOD_META,
  Order,
  ORDER_STATUS_META,
  OrderStatus,
  RiderProfile,
} from '../types/pabili';
import { StatusBadge } from './CommonComponents';

function createPinDivIcon(color: string, label: string, pulse = false): L.DivIcon {
  const pulseRing = pulse
    ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:${color};opacity:0.32;animation:ping 1.4s cubic-bezier(0,0,0.2,1) infinite;"></span>`
    : '';
  return L.divIcon({
    className: 'pabili-custom-pin',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
    html: `
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        ${pulseRing}
        <div style="position:relative;width:26px;height:26px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(10,37,64,0.35);display:flex;align-items:center;justify-content:center;color:#ffffff;font-family:Outfit,sans-serif;font-weight:700;font-size:11px;">
          ${label}
        </div>
      </div>
    `,
  });
}

export function DingalanMapPinPicker({
  pinnedLat,
  pinnedLng,
  pinLabel,
  barangays = DingalanGeo.BARANGAYS,
  onPinChanged,
}: {
  pinnedLat: number;
  pinnedLng: number;
  pinLabel: string;
  barangays?: DingalanBarangay[];
  onPinChanged: (
    lat: number,
    lng: number,
    barangay: string,
    insideDingalan: boolean
  ) => void;
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const brgyLayerRef = useRef<L.LayerGroup | null>(null);
  const barangaysRef = useRef<DingalanBarangay[]>(barangays);
  barangaysRef.current = barangays;
  const onPinChangedRef = useRef(onPinChanged);
  onPinChangedRef.current = onPinChanged;

  const insideDingalan = DingalanGeo.isInsideDingalan(pinnedLat, pinnedLng);
  const nearestBarangay = useMemo(
    () => DingalanGeo.nearestBarangay(pinnedLat, pinnedLng, barangays),
    [pinnedLat, pinnedLng, barangays]
  );

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [pinnedLat, pinnedLng],
      zoom: 13,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const boundaryLatLngs = DingalanGeo.MUNICIPAL_BOUNDARY.map(
      (pt) => [pt.lat, pt.lng] as [number, number]
    );
    L.polygon(boundaryLatLngs, {
      color: '#0284C7',
      weight: 2,
      dashArray: '6 5',
      fillColor: '#0284C7',
      fillOpacity: 0.08,
    }).addTo(map);

    const brgyLayer = L.layerGroup().addTo(map);
    brgyLayerRef.current = brgyLayer;

    const marker = L.marker([pinnedLat, pinnedLng], {
      draggable: true,
      icon: createPinDivIcon(insideDingalan ? '#0284C7' : '#DC2626', '●'),
    }).addTo(map);

    const emitPin = (lat: number, lng: number) => {
      const inside = DingalanGeo.isInsideDingalan(lat, lng);
      const nearest = DingalanGeo.nearestBarangay(lat, lng, barangaysRef.current);
      onPinChangedRef.current(lat, lng, nearest.name, inside);
    };

    map.on('click', (e: L.LeafletMouseEvent) => {
      emitPin(e.latlng.lat, e.latlng.lng);
    });

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      emitPin(pos.lat, pos.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      brgyLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render barangay markers whenever Admin updates Barangay Pins
  useEffect(() => {
    const group = brgyLayerRef.current;
    if (!group) return;
    group.clearLayers();
    barangays.forEach((brgy) => {
      L.circleMarker([brgy.lat, brgy.lng], {
        radius: 5.5,
        color: '#ffffff',
        weight: 1.5,
        fillColor: '#0284C7',
        fillOpacity: 0.8,
      })
        .bindTooltip(brgy.name, { direction: 'top', offset: [0, -4] })
        .addTo(group);
    });
  }, [barangays]);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    marker.setLatLng([pinnedLat, pinnedLng]);
    marker.setIcon(
      createPinDivIcon(insideDingalan ? '#0284C7' : '#DC2626', '●')
    );
    map.panTo([pinnedLat, pinnedLng], { animate: true });
  }, [pinnedLat, pinnedLng, insideDingalan]);

  const applyLocation = (lat: number, lng: number, brgyOverrideName?: string) => {
    const inside = DingalanGeo.isInsideDingalan(lat, lng);
    const nearest = DingalanGeo.nearestBarangay(lat, lng, barangays);
    onPinChanged(lat, lng, brgyOverrideName || nearest.name, inside);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      applyLocation(DingalanGeo.CENTER_LAT, DingalanGeo.CENTER_LNG);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => applyLocation(pos.coords.latitude, pos.coords.longitude),
      () => applyLocation(DingalanGeo.CENTER_LAT, DingalanGeo.CENTER_LNG),
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#0F2438]">
            Pin Exact Location in Dingalan, Aurora
          </p>
          <p className="text-xs text-[#4B6882]">
            Tap anywhere on the map or drag the pin to mark your exact{' '}
            {pinLabel.toLowerCase()}.
          </p>
        </div>
        <button
          type="button"
          onClick={handleUseGps}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#BDDDF4] bg-white text-xs font-semibold text-[#0284C7] hover:bg-[#E0F2FE] shrink-0 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" />
          My GPS
        </button>
      </div>

      <div className="relative isolate w-full h-[265px] rounded-[18px] overflow-hidden border border-[#BDDDF4] bg-[#E6F3FD]">
        <div ref={mapContainerRef} className="w-full h-full" />

        <div className="pointer-events-none absolute top-2.5 left-12 z-[1000] bg-[#0A2540]/85 text-white text-[11px] font-medium px-2.5 py-1 rounded-lg flex items-center gap-1">
          <MapPin className="w-3 h-3 text-[#7DD3FC]" />
          {pinnedLat.toFixed(5)}, {pinnedLng.toFixed(5)}
        </div>

        <div className="pointer-events-none absolute bottom-6 right-2.5 z-[1000] bg-white/90 text-[#0A2540] text-[11px] font-semibold px-2.5 py-1 rounded-lg shadow-xs">
          Tap or drag pin
        </div>
      </div>

      <div
        className={`rounded-xl p-2.5 flex items-center gap-2 text-xs font-semibold ${
          insideDingalan
            ? 'bg-[#D9EEFC] text-[#0C3654]'
            : 'bg-red-100 text-red-800'
        }`}
      >
        {insideDingalan ? (
          <CheckCircle2 className="w-4 h-4 text-[#0EA5E9] shrink-0" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
        )}
        <span>
          {insideDingalan
            ? `Verified inside Dingalan, Aurora • Near ${nearestBarangay.name}`
            : 'Outside Dingalan! Service is strictly within Dingalan, Aurora only.'}
        </span>
      </div>

      {/* Quick-jump Dingalan barangays (Admin-managed pins) */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {barangays.map((brgy) => {
          const selected = nearestBarangay.name === brgy.name && insideDingalan;
          return (
            <button
              key={brgy.name}
              type="button"
              onClick={() => {
                applyLocation(brgy.lat, brgy.lng, brgy.name);
                mapRef.current?.setView([brgy.lat, brgy.lng], 15, {
                  animate: true,
                });
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                selected
                  ? 'bg-[#0284C7] text-white border-[#0284C7]'
                  : 'bg-white text-[#4B6882] border-[#BDDDF4] hover:bg-[#E0F2FE]'
              }`}
            >
              {brgy.name.replace(/^Brgy\.\s*/, '')}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LiveTrackingMapCard({
  order,
  embedded = false,
}: {
  order: Order;
  embedded?: boolean;
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const status = order.status;
  const progress =
    status === OrderStatus.DELIVERED
      ? 1.0
      : status === OrderStatus.PLACED || status === OrderStatus.ACCEPTED_CALL_PENDING
      ? 0.05
      : status === OrderStatus.PREPARING
      ? 0.12
      : status === OrderStatus.READY_FOR_PICKUP
      ? 0.2
      : Math.min(0.98, Math.max(0.15, order.riderProgress));

  const distanceKm =
    order.distanceKm ??
    Number(
      DingalanGeo.haversineKm(
        order.storeLat,
        order.storeLng,
        order.customerLat,
        order.customerLng
      ).toFixed(2)
    );

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [order.storeLat, order.storeLng],
      zoom: 15,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const storeLatLng: [number, number] = [order.storeLat, order.storeLng];
    const custLatLng: [number, number] = [order.customerLat, order.customerLng];
    const riderLatLng: [number, number] = [
      order.riderLat || order.storeLat,
      order.riderLng || order.storeLng,
    ];

    L.polyline([storeLatLng, custLatLng], {
      color: '#94A3B8',
      weight: 3,
      dashArray: '6 6',
      opacity: 0.75,
    }).addTo(group);

    if (status !== OrderStatus.CANCELLED) {
      L.polyline([storeLatLng, riderLatLng], {
        color: '#0EA5E9',
        weight: 4.5,
        opacity: 0.95,
      }).addTo(group);
    }

    L.marker(storeLatLng, {
      icon: createPinDivIcon('#0284C7', 'S'),
    })
      .bindPopup(
        `<strong>Merchant: ${order.storeName}</strong><br/>${order.storeLat.toFixed(5)}, ${order.storeLng.toFixed(5)}`
      )
      .addTo(group);

    L.marker(custLatLng, {
      icon: createPinDivIcon('#2563EB', 'C'),
    })
      .bindPopup(
        `<strong>Customer: ${order.customerName}</strong><br/>${order.deliveryAddress}<br/>${order.customerLat.toFixed(5)}, ${order.customerLng.toFixed(5)}`
      )
      .addTo(group);

    if (status !== OrderStatus.CANCELLED && order.riderId) {
      const plateHtml = order.riderPlateNumber
        ? `<br/>Plate No.: <strong>${order.riderPlateNumber}</strong>`
        : '';
      L.marker(riderLatLng, {
        icon: createPinDivIcon('#0EA5E9', 'R', status !== OrderStatus.DELIVERED),
      })
        .bindPopup(
          `<strong>Rider: ${order.riderName || 'Assigned Rider'}</strong>${plateHtml}<br/>${order.riderLat.toFixed(5)}, ${order.riderLng.toFixed(5)}`
        )
        .addTo(group);
    }

    const boundsPts =
      status !== OrderStatus.CANCELLED && order.riderId
        ? [storeLatLng, custLatLng, riderLatLng]
        : [storeLatLng, custLatLng];
    map.fitBounds(boundsPts, { padding: [38, 38], maxZoom: 16 });
  }, [
    order.storeLat,
    order.storeLng,
    order.customerLat,
    order.customerLng,
    order.riderLat,
    order.riderLng,
    order.storeName,
    order.customerName,
    order.deliveryAddress,
    order.riderId,
    order.riderName,
    order.riderPlateNumber,
    status,
  ]);

  const timelineSteps: Array<{ status: OrderStatus; shortName: string }> = [
    { status: OrderStatus.PLACED, shortName: 'Placed' },
    { status: OrderStatus.PREPARING, shortName: 'Kitchen' },
    { status: OrderStatus.READY_FOR_PICKUP, shortName: 'Ready' },
    { status: OrderStatus.PICKED_UP, shortName: 'Picked' },
    { status: OrderStatus.ON_THE_WAY, shortName: 'OTW' },
    { status: OrderStatus.DELIVERED, shortName: 'Arrived' },
  ];

  const currentStepIdx = ORDER_STATUS_META[status].stepIndex;
  const methodLabel =
    DELIVERY_METHOD_META[order.deliveryMethod || 'PADALA'].title;

  const wrapperClass = embedded
    ? 'space-y-3'
    : 'bg-white rounded-[22px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-3';

  return (
    <div className={wrapperClass}>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-base font-bold text-[#0F2438] min-w-0">
            Live Dingalan Delivery Map
          </h4>
          <StatusBadge status={status} />
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] text-[#0284C7] text-[11px] font-bold whitespace-nowrap">
            {methodLabel} • {distanceKm.toFixed(1)} km
          </span>
          <p className="text-xs text-[#4B6882] leading-snug">
            {order.trackingNote || ORDER_STATUS_META[status].label}
          </p>
        </div>
      </div>

      <div className="relative isolate w-full h-[225px] rounded-[18px] overflow-hidden border border-[#BDDDF4]/70 bg-[#E6F3FD]">
        <div ref={mapContainerRef} className="w-full h-full" />

        <div className="pointer-events-none absolute top-2.5 right-2.5 z-[1000] bg-white/95 px-2.5 py-1 rounded-lg flex items-center gap-1.5 text-[11px] font-semibold text-[#0F2438] shadow-xs">
          <Home className="w-3.5 h-3.5 text-[#2563EB]" />
          {Math.round(progress * 100)}% route
        </div>

        <div className="pointer-events-none absolute bottom-6 left-2.5 z-[1000] bg-[#0A2540]/85 text-white px-2.5 py-1 rounded-lg flex items-center gap-2 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7] inline-block" /> Store (S)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] inline-block" /> Customer (C)
          </span>
          {order.riderId && (
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9] inline-block" /> Rider (R)
            </span>
          )}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
        <div className="bg-[#F3F9FF] rounded-xl p-2 border border-[#BDDDF4]/60 flex items-start gap-2">
          <StoreIcon className="w-3.5 h-3.5 text-[#0284C7] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-bold text-[#0F2438] truncate">
              Merchant Pin: {order.storeName}
            </p>
            <p className="text-[#4B6882]">
              {order.storeLat.toFixed(5)}, {order.storeLng.toFixed(5)}
            </p>
          </div>
        </div>
        <div className="bg-[#F3F9FF] rounded-xl p-2 border border-[#BDDDF4]/60 flex items-start gap-2">
          <Home className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-bold text-[#0F2438] truncate">
              Customer Pin: {order.customerName}
            </p>
            <p className="text-[#4B6882] truncate">
              {order.customerLat.toFixed(5)}, {order.customerLng.toFixed(5)} •{' '}
              {order.deliveryAddress}
            </p>
          </div>
        </div>
      </div>

      {status !== OrderStatus.CANCELLED && (
        <div className="grid grid-cols-6 gap-1 pt-1">
          {timelineSteps.map((step) => {
            const active = currentStepIdx >= ORDER_STATUS_META[step.status].stepIndex;
            return (
              <div key={step.status} className="flex flex-col items-center text-center">
                <div
                  className={`w-3 h-3 rounded-full ${
                    active ? 'bg-[#0EA5E9]' : 'bg-[#BDDDF4]/60'
                  }`}
                />
                <span
                  className={`text-[10px] mt-1 ${
                    active ? 'font-bold text-[#0F2438]' : 'text-[#4B6882]'
                  }`}
                >
                  {step.shortName}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {order.riderName && (
        <div className="bg-[#D9EEFC] rounded-xl p-2.5 flex items-center gap-2.5 text-[#0C3654]">
          <Bike className="w-5 h-5 text-[#0EA5E9] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold">
              Rider: {order.riderName} ({order.riderVehicle})
              {order.riderPlateNumber ? ` • Plate No.: ${order.riderPlateNumber}` : ''}
            </p>
            <p className="text-[11px] opacity-90 truncate">
              Drop-off: {order.deliveryAddress}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminAllOrdersLiveMap({
  orders,
  riders = [],
}: {
  orders: Order[];
  riders?: RiderProfile[];
}) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const hasFittedInitialRef = useRef(false);
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);

  const ongoingOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== OrderStatus.DELIVERED &&
          o.status !== OrderStatus.CANCELLED
      ),
    [orders]
  );

  const visibleOrders = useMemo(() => {
    if (!focusedOrderId) return ongoingOrders;
    const match = ongoingOrders.filter((o) => o.id === focusedOrderId);
    return match.length > 0 ? match : ongoingOrders;
  }, [ongoingOrders, focusedOrderId]);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [DingalanGeo.CENTER_LAT, DingalanGeo.CENTER_LNG],
      zoom: 13,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const boundaryLatLngs = DingalanGeo.MUNICIPAL_BOUNDARY.map(
      (pt) => [pt.lat, pt.lng] as [number, number]
    );
    L.polygon(boundaryLatLngs, {
      color: '#0284C7',
      weight: 1.5,
      dashArray: '5 5',
      fillColor: '#0284C7',
      fillOpacity: 0.05,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPts: Array<[number, number]> = [];

    // Online riders without an active order shown as subtle green idle pins
    const assignedRiderIds = new Set(
      ongoingOrders.map((o) => o.riderId).filter(Boolean)
    );
    riders
      .filter((r) => r.online && !assignedRiderIds.has(r.userId))
      .forEach((r) => {
        const lat = r.currentLat || r.baseLat || DingalanGeo.CENTER_LAT;
        const lng = r.currentLng || r.baseLng || DingalanGeo.CENTER_LNG;
        const pt: [number, number] = [lat, lng];
        boundsPts.push(pt);
        L.circleMarker(pt, {
          radius: 6,
          color: '#ffffff',
          weight: 2,
          fillColor: '#10B981',
          fillOpacity: 0.9,
        })
          .bindPopup(
            `<strong>Online Rider (Standby): ${r.riderName}</strong><br/>${r.vehicleType} • ${r.barangay}`
          )
          .addTo(group);
      });

    visibleOrders.forEach((order) => {
      const storePt: [number, number] = [order.storeLat, order.storeLng];
      const custPt: [number, number] = [order.customerLat, order.customerLng];
      const riderPt: [number, number] = [
        order.riderLat || order.storeLat,
        order.riderLng || order.storeLng,
      ];
      boundsPts.push(storePt, custPt);

      const method = order.deliveryMethod || 'PADALA';
      const routeColor =
        method === 'PASABAY'
          ? '#059669'
          : method === 'PASUYO'
          ? '#7C3AED'
          : '#0284C7';
      const statusLabel = ORDER_STATUS_META[order.status].label;

      L.polyline([storePt, custPt], {
        color: '#94A3B8',
        weight: 2,
        dashArray: '5 5',
        opacity: 0.7,
      }).addTo(group);

      if (order.riderId) {
        boundsPts.push(riderPt);
        L.polyline([storePt, riderPt], {
          color: routeColor,
          weight: 4,
          opacity: 0.9,
        }).addTo(group);
      }

      L.marker(storePt, {
        icon: createPinDivIcon('#0284C7', 'S'),
      })
        .bindPopup(
          `<strong>Store: ${order.storeName}</strong><br/>Order: #${order.id.slice(-6)} (${method})<br/>Status: ${statusLabel}`
        )
        .addTo(group);

      L.marker(custPt, {
        icon: createPinDivIcon('#2563EB', 'C'),
      })
        .bindPopup(
          `<strong>Customer: ${order.customerName}</strong><br/>${order.deliveryAddress}<br/>Order: #${order.id.slice(-6)} • ${statusLabel}`
        )
        .addTo(group);

      if (order.riderId) {
        L.marker(riderPt, {
          icon: createPinDivIcon(routeColor, 'R', true),
        })
          .bindPopup(
            `<strong>Rider: ${order.riderName || 'Assigned Rider'}</strong>${
              order.riderPlateNumber ? `<br/>Plate: ${order.riderPlateNumber}` : ''
            }<br/>Order #${order.id.slice(-6)} (${method})<br/>Status: ${statusLabel} (${Math.round(
              (order.riderProgress || 0) * 100
            )}%)`
          )
          .addTo(group);
      }
    });

    if (boundsPts.length > 0 && (!hasFittedInitialRef.current || focusedOrderId)) {
      map.fitBounds(boundsPts, { padding: [36, 36], maxZoom: 15 });
      hasFittedInitialRef.current = true;
    }
  }, [ongoingOrders, visibleOrders, riders, focusedOrderId]);

  return (
    <div className="bg-white rounded-2xl p-4 border border-[#BDDDF4]/70 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-[#0F2438] flex items-center gap-1.5">
            <Radio className="w-4 h-4 text-emerald-600 animate-pulse" />
            Live Ongoing Orders Fleet Map (Real-Time)
          </h3>
          <p className="text-[11px] text-[#4B6882]">
            {ongoingOrders.length} active {ongoingOrders.length === 1 ? 'order' : 'orders'} being tracked live across Dingalan
          </p>
        </div>
        {focusedOrderId && (
          <button
            type="button"
            onClick={() => setFocusedOrderId(null)}
            className="px-2.5 py-1 rounded-xl bg-[#E0F2FE] text-[#0284C7] text-[11px] font-bold cursor-pointer"
          >
            Show All ({ongoingOrders.length})
          </button>
        )}
      </div>

      {ongoingOrders.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setFocusedOrderId(null)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
              !focusedOrderId
                ? 'bg-[#0284C7] text-white border-[#0284C7]'
                : 'bg-[#F3F9FF] text-[#4B6882] border-[#BDDDF4]'
            }`}
          >
            All Active ({ongoingOrders.length})
          </button>
          {ongoingOrders.map((o) => {
            const active = focusedOrderId === o.id;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => setFocusedOrderId(active ? null : o.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border cursor-pointer ${
                  active
                    ? 'bg-[#0F2438] text-white border-[#0F2438]'
                    : 'bg-white text-[#0F2438] border-[#BDDDF4] hover:bg-[#E0F2FE]'
                }`}
              >
                #{o.id.slice(-5)} • {o.storeName} ({o.deliveryMethod || 'PADALA'})
              </button>
            );
          })}
        </div>
      )}

      <div className="relative isolate w-full h-[270px] rounded-[18px] overflow-hidden border border-[#BDDDF4]/70 bg-[#E6F3FD]">
        <div ref={mapContainerRef} className="w-full h-full" />

        <div className="pointer-events-none absolute bottom-5 left-2.5 z-[1000] bg-[#0A2540]/85 text-white px-2.5 py-1 rounded-lg flex flex-wrap items-center gap-2 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7] inline-block" /> Store (S)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] inline-block" /> Customer (C)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#059669] inline-block" /> Pasabay / Standby Rider
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7C3AED] inline-block" /> Pasuyo Rider
          </span>
        </div>
      </div>

      {ongoingOrders.length === 0 && (
        <p className="text-xs text-[#4B6882] text-center">
          No ongoing orders right now. Map updates automatically as soon as customers place orders.
        </p>
      )}
    </div>
  );
}
