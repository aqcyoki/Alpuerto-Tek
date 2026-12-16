import {
  CategoryDeliveryPromo,
  DEFAULT_DELIVERY_PRICING,
  DeliveryMethod,
  DeliveryPricingConfig,
} from '../types/pabili';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface DingalanBarangay {
  name: string;
  lat: number;
  lng: number;
}

export interface DeliveryFeeQuote {
  method: DeliveryMethod;
  storeToCustomerKm: number;
  riderToStoreKm: number;
  effectiveKm: number;
  baseRiderFee: number;
  distanceSurcharge: number;
  grossDeliveryFee: number;
  pasabayDiscount: number;
  promoType: CategoryDeliveryPromo;
  merchantSubsidy: number;
  voucherDiscount: number;
  customerDeliveryFee: number;
  riderTotalFee: number;
}

export const DingalanGeo = {
  CENTER_LAT: 15.3885,
  CENTER_LNG: 121.3925,

  MIN_LAT: 15.18,
  MAX_LAT: 15.58,
  MIN_LNG: 121.24,
  MAX_LNG: 121.54,

  MUNICIPAL_BOUNDARY: [
    { lat: 15.205, lng: 121.340 }, // South Umiray ridge
    { lat: 15.220, lng: 121.415 }, // South Umiray coast
    { lat: 15.285, lng: 121.405 }, // Matawe coast
    { lat: 15.335, lng: 121.395 }, // Ibona / Tanawan coast
    { lat: 15.388, lng: 121.425 }, // Poblacion / Aplaya peninsula
    { lat: 15.415, lng: 121.438 }, // Paltic coast
    { lat: 15.472, lng: 121.465 }, // Cabog / Butas na Bato coast
    { lat: 15.545, lng: 121.478 }, // Northern Dikapanikian tip
    { lat: 15.525, lng: 121.345 }, // Northern Sierra Madre ridge
    { lat: 15.425, lng: 121.305 }, // Central mountain ridge
    { lat: 15.315, lng: 121.285 }, // Western upland ridge
  ] as LatLngPoint[],

  // 11 Barangays of Dingalan, Aurora (customizable by Admin in Barangay Pins)
  BARANGAYS: [
    { name: 'Brgy. Poblacion (Town Proper)', lat: 15.3885, lng: 121.3925 },
    { name: 'Brgy. Aplaya', lat: 15.3945, lng: 121.3982 },
    { name: 'Brgy. Paltic', lat: 15.4058, lng: 121.4105 },
    { name: 'Brgy. Butas na Bato', lat: 15.432, lng: 121.4245 },
    { name: 'Brgy. Cabog', lat: 15.468, lng: 121.4395 },
    { name: 'Brgy. Dikapanikian', lat: 15.512, lng: 121.4525 },
    { name: 'Brgy. Caragsacan', lat: 15.374, lng: 121.3845 },
    { name: 'Brgy. Davildavilan', lat: 15.358, lng: 121.379 },
    { name: 'Brgy. Tanawan', lat: 15.341, lng: 121.3755 },
    { name: 'Brgy. Ibona', lat: 15.3185, lng: 121.374 },
    { name: 'Brgy. Matawe', lat: 15.2895, lng: 121.3735 },
    { name: 'Brgy. Umiray', lat: 15.2395, lng: 121.3785 },
  ] as DingalanBarangay[],

  isInsideDingalan(lat: number, lng: number): boolean {
    if (
      lat < this.MIN_LAT ||
      lat > this.MAX_LAT ||
      lng < this.MIN_LNG ||
      lng > this.MAX_LNG
    ) {
      return false;
    }
    return isPointInPolygon(lat, lng, this.MUNICIPAL_BOUNDARY);
  },

  nearestBarangay(
    lat: number,
    lng: number,
    barangays?: DingalanBarangay[]
  ): DingalanBarangay {
    const list =
      barangays && barangays.length > 0 ? barangays : DingalanGeo.BARANGAYS;
    let best = list[0];
    let bestDist = Infinity;
    for (const b of list) {
      const d = haversineKm(lat, lng, b.lat, b.lng);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  },

  haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    return haversineKm(lat1, lng1, lat2, lng2);
  },

  calculateDeliveryQuote(params: {
    method: DeliveryMethod;
    storeLat: number;
    storeLng: number;
    customerLat: number;
    customerLng: number;
    riderBaseLat?: number;
    riderBaseLng?: number;
    storeBasePadalaFee?: number;
    pricing?: DeliveryPricingConfig;
    promoType?: CategoryDeliveryPromo;
    hasFreeDeliveryVoucher?: boolean;
  }): DeliveryFeeQuote {
    const pricing = params.pricing ?? DEFAULT_DELIVERY_PRICING;
    const sLat = Number.isFinite(params.storeLat)
      ? params.storeLat
      : this.CENTER_LAT;
    const sLng = Number.isFinite(params.storeLng)
      ? params.storeLng
      : this.CENTER_LNG;
    const cLat = Number.isFinite(params.customerLat)
      ? params.customerLat
      : sLat + 0.008;
    const cLng = Number.isFinite(params.customerLng)
      ? params.customerLng
      : sLng + 0.008;
    const storeToCustomerKm = Math.max(
      0.1,
      Number(haversineKm(sLat, sLng, cLat, cLng).toFixed(2))
    );
    const riderLat = Number.isFinite(params.riderBaseLat)
      ? (params.riderBaseLat as number)
      : this.CENTER_LAT;
    const riderLng = Number.isFinite(params.riderBaseLng)
      ? (params.riderBaseLng as number)
      : this.CENTER_LNG;
    const riderToStoreKm = Number(
      haversineKm(riderLat, riderLng, sLat, sLng).toFixed(2)
    );

    const rawPadalaBase = Number.isFinite(params.storeBasePadalaFee)
      ? (params.storeBasePadalaFee as number)
      : pricing.defaultDeliveryFee;
    const padalaBase = Math.max(
      0,
      Number.isFinite(rawPadalaBase) ? rawPadalaBase : 35
    );
    const padalaExtraPct =
      Math.max(
        0,
        Number.isFinite(pricing.padalaExtraPercentPerKm)
          ? pricing.padalaExtraPercentPerKm
          : 20
      ) / 100;
    const pasabayDiscountPct =
      Math.min(
        80,
        Math.max(
          0,
          Number.isFinite(pricing.pasabayDiscountPercent)
            ? pricing.pasabayDiscountPercent
            : 25
        )
      ) / 100;
    const pasuyoBase = Math.max(
      0,
      Number.isFinite(pricing.pasuyoBaseFee) ? pricing.pasuyoBaseFee : 60
    );
    const pasuyoExtraPct =
      Math.max(
        0,
        Number.isFinite(pricing.pasuyoExtraPercentPerKm)
          ? pricing.pasuyoExtraPercentPerKm
          : 25
      ) / 100;

    let effectiveKm = storeToCustomerKm;
    let baseRiderFee = padalaBase;
    let distanceSurcharge = 0;
    let pasabayDiscount = 0;

    if (params.method === 'PADALA') {
      effectiveKm = storeToCustomerKm;
      baseRiderFee = padalaBase;
      if (effectiveKm > 2.5) {
        const extraKm = effectiveKm - 2.5;
        distanceSurcharge = Math.round(extraKm * padalaBase * padalaExtraPct);
      }
    } else if (params.method === 'PASABAY') {
      effectiveKm = storeToCustomerKm;
      baseRiderFee = padalaBase;
      if (effectiveKm > 2.5) {
        const extraKm = effectiveKm - 2.5;
        distanceSurcharge = Math.round(extraKm * padalaBase * padalaExtraPct);
      }
      const standardTotal = baseRiderFee + distanceSurcharge;
      pasabayDiscount = Math.round(standardTotal * pasabayDiscountPct);
    } else {
      // PASUYO: Rider Base -> Merchant -> Customer (0 - 3.0 km full fare + extra km surcharge)
      effectiveKm = Number((riderToStoreKm + storeToCustomerKm).toFixed(2));
      baseRiderFee = pasuyoBase;
      if (effectiveKm > 3.0) {
        const extraKm = effectiveKm - 3.0;
        distanceSurcharge = Math.round(extraKm * pasuyoBase * pasuyoExtraPct);
      }
    }

    const grossDeliveryFee = Math.max(
      0,
      baseRiderFee + distanceSurcharge - pasabayDiscount
    );

    const promoType = params.promoType ?? 'NONE';
    let merchantSubsidy = 0;
    if (promoType === 'FREE') {
      merchantSubsidy = grossDeliveryFee;
    } else if (promoType === 'HALF') {
      merchantSubsidy = Math.round(grossDeliveryFee * 0.5);
    }

    const afterMerchantPromo = Math.max(0, grossDeliveryFee - merchantSubsidy);
    const voucherDiscount = params.hasFreeDeliveryVoucher ? afterMerchantPromo : 0;
    const customerDeliveryFee = Math.max(0, afterMerchantPromo - voucherDiscount);

    // Rider still receives fair compensation from customer + merchant subsidy
    const riderTotalFee = grossDeliveryFee;

    return {
      method: params.method,
      storeToCustomerKm,
      riderToStoreKm,
      effectiveKm,
      baseRiderFee,
      distanceSurcharge,
      grossDeliveryFee,
      pasabayDiscount,
      promoType,
      merchantSubsidy,
      voucherDiscount,
      customerDeliveryFee,
      riderTotalFee,
    };
  },

  normalizePhoneNumber(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('63') && digits.length >= 12) {
      return `0${digits.slice(2)}`;
    }
    if (digits.startsWith('9') && digits.length === 10) {
      return `0${digits}`;
    }
    return digits;
  },

  normalizeEmail(raw: string): string {
    return raw.trim().toLowerCase();
  },

  banKeyForPhone(rawPhone: string): string {
    return `phone_${this.normalizePhoneNumber(rawPhone)}`;
  },

  banKeyForEmail(rawEmail: string): string {
    return `email_${this.normalizeEmail(rawEmail)}`;
  },
};

function isPointInPolygon(lat: number, lng: number, poly: LatLngPoint[]): boolean {
  let inside = false;
  let j = poly.length - 1;
  for (let i = 0; i < poly.length; i++) {
    const xi = poly[i].lat;
    const yi = poly[i].lng;
    const xj = poly[j].lat;
    const yj = poly[j].lng;
    const denom = yj - yi !== 0 ? yj - yi : 1e-9;
    const intersect =
      yi > lng !== yj > lng && lat < ((xj - xi) * (lng - yi)) / denom + xi;
    if (intersect) inside = !inside;
    j = i;
  }
  return inside;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const r = 6371.0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
