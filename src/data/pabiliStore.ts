import { DingalanGeo } from '../geo/dingalanGeo';
import {
  ApprovalStatus,
  BanRecord,
  CartEntry,
  DashboardRole,
  DeliveryMethod,
  Order,
  OrderStatus,
  PendingRegistrationDraft,
  Review,
  RiderProfile,
  Store,
  UserProfile,
} from '../types/pabili';

export const BOOTSTRAP_ADMIN_EMAIL = 'racocoon23@gmail.com';
export const BOOTSTRAP_ADMIN_EMAILS = [
  'racocoon23@gmail.com',
  'ikoyalpuerto0@gmail.com',
  'alpuertotek@gmail.com',
];

export const RIDER_OFFER_TIMEOUT_MS = 60000;

export function isBootstrapAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = DingalanGeo.normalizeEmail(email);
  return BOOTSTRAP_ADMIN_EMAILS.some(
    (adminEmail) => DingalanGeo.normalizeEmail(adminEmail) === normalized
  );
}

function now(): number {
  return Date.now();
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function generateBaseReferralCode(displayName: string): string {
  const firstWord =
    displayName
      .trim()
      .split(/\s+/)[0]
      ?.replace(/[^a-zA-Z0-9]/g, '') ?? '';
  const cleanFirst =
    firstWord.length > 0
      ? firstWord.charAt(0).toUpperCase() + firstWord.slice(1, 14)
      : 'KaBayan';
  return `${cleanFirst}Pabili`;
}

export function createUniqueReferralCode(
  displayName: string,
  userId: string,
  forceSuffix = false
): string {
  const base = generateBaseReferralCode(displayName);
  if (!forceSuffix) return base;
  const suffix = userId
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-3)
    .toUpperCase() || String(Math.floor(10 + Math.random() * 89));
  return `${base}${suffix}`;
}

export function findBanForContact(
  bans: BanRecord[],
  email: string,
  phone: string
): BanRecord | null {
  const cleanEmail = DingalanGeo.normalizeEmail(email);
  const normalizedPhone = DingalanGeo.normalizePhoneNumber(phone);
  return (
    bans.find(
      (b) =>
        (b.banType === 'EMAIL' &&
          cleanEmail.includes('@') &&
          b.normalizedValue === cleanEmail) ||
        (b.banType === 'PHONE' &&
          normalizedPhone.length >= 7 &&
          b.normalizedValue === normalizedPhone)
    ) ?? null
  );
}

export function buildRegistrationProfile(
  userId: string,
  draft: PendingRegistrationDraft,
  referralCode: string,
  referredByCode = '',
  referredByUserId = ''
): UserProfile {
  const isMapRole =
    draft.role === DashboardRole.CUSTOMER ||
    draft.role === DashboardRole.MERCHANT ||
    draft.role === DashboardRole.RIDER;
  const insideDingalan = isMapRole
    ? DingalanGeo.isInsideDingalan(draft.pinLat, draft.pinLng)
    : false;
  const t = now();
  // Customers are automatically approved; only Merchants & Riders need Admin approval
  const initialStatus =
    draft.role === DashboardRole.CUSTOMER
      ? ApprovalStatus.APPROVED
      : ApprovalStatus.PENDING;

  return {
    userId,
    displayName: draft.name.trim(),
    email: draft.email.trim(),
    phone: DingalanGeo.normalizePhoneNumber(draft.phone),
    fullAddress: isMapRole ? draft.fullAddress.trim() : '',
    barangay: isMapRole
      ? draft.barangay.trim() || 'Brgy. Poblacion (Town Proper)'
      : 'Dingalan, Aurora',
    registeredRole: draft.role,
    approvalStatus: initialStatus,
    storeName: draft.role === DashboardRole.MERCHANT ? draft.storeName.trim() : '',
    storeCategory:
      draft.role === DashboardRole.MERCHANT
        ? draft.storeCategory.trim() || 'Carinderia'
        : 'Carinderia',
    businessPermitNumber:
      draft.role === DashboardRole.MERCHANT
        ? draft.businessPermitNumber.trim()
        : '',
    referralCode,
    referredByCode,
    referredByUserId,
    points: 0,
    referralPoints: 0,
    referralCount: 0,
    lastAwardedOrderId: '',
    pinLat: isMapRole ? draft.pinLat : 0,
    pinLng: isMapRole ? draft.pinLng : 0,
    insideDingalan,
    rejectionOrBanReason: '',
    activeDashboard: draft.role,
    createdAt: t,
    updatedAt: t,
  };
}

/**
 * Newly approved Merchant starts with a Store shell and EMPTY menu (no default products),
 * because the merchant creates their own categories and menu items.
 */
export function buildApprovedMerchantStore(
  user: UserProfile,
  defaultDeliveryFee = 35
): Store {
  const t = now();
  const storeLat = DingalanGeo.isInsideDingalan(user.pinLat, user.pinLng)
    ? user.pinLat
    : DingalanGeo.CENTER_LAT;
  const storeLng = DingalanGeo.isInsideDingalan(user.pinLat, user.pinLng)
    ? user.pinLng
    : DingalanGeo.CENTER_LNG;
  const storeName = user.storeName.trim() || `${user.displayName} Store`;
  const category = user.storeCategory.trim() || 'Carinderia';
  const barangay = user.barangay.trim() || 'Brgy. Poblacion (Town Proper)';
  const storeId = `store_${user.userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}`;

  return {
    id: storeId,
    ownerId: user.userId,
    name: storeName,
    category,
    businessPermitNumber: user.businessPermitNumber?.trim() || '',
    menuCategories: [],
    categoryPromos: {},
    description: `Verified Pabili Po local business in ${barangay}, Dingalan.`,
    barangay,
    prepTimeMins: 18,
    deliveryFee: defaultDeliveryFee,
    storeLat,
    storeLng,
    openStatus: true,
    approved: true,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: t,
    updatedAt: t,
  };
}

export function buildBatchGroupKey(
  storeId: string,
  barangayName: string
): string {
  const slug = barangayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);
  return `batch_${storeId}_${slug || 'dingalan'}`;
}

export const MAX_BATCH_ORDERS = 5;

/**
 * Strips a trailing numeric overflow suffix (e.g. "Ibona 2" -> "Ibona")
 * so all overflow baskets for the same route share a base route name.
 */
export function getBaseRouteName(routeName: string): string {
  const trimmed = routeName.trim() || 'Dingalan Route';
  const match = trimmed.match(/^(.*?)\s+([2-9]\d*)$/);
  return match ? match[1].trim() : trimmed;
}

/**
 * Returns 0-based bucket index from a route name (e.g. "Ibona" -> 0, "Ibona 2" -> 1).
 */
export function getRouteBucketIndex(routeName: string): number {
  const trimmed = routeName.trim();
  const match = trimmed.match(/^(.*?)\s+([2-9]\d*)$/);
  if (!match) return 0;
  const num = Number(match[2]);
  return Number.isFinite(num) && num >= 2 ? num - 1 : 0;
}

export function formatBatchRouteName(
  baseRoute: string,
  bucketIndex: number
): string {
  const clean = getBaseRouteName(baseRoute);
  return bucketIndex <= 0 ? clean : `${clean} ${bucketIndex + 1}`;
}

function isActiveStagedPasabayOrder(o: Order, storeId: string): boolean {
  return (
    o.storeId === storeId &&
    o.deliveryMethod === 'PASABAY' &&
    Boolean(o.pasabayBatchStaged) &&
    o.status !== OrderStatus.DELIVERED &&
    o.status !== OrderStatus.CANCELLED
  );
}

/**
 * Picks the first route basket with fewer than MAX_BATCH_ORDERS (5) active orders.
 * Example: 5 orders in "Ibona" -> 6th order goes into "Ibona 2".
 */
export function pickNextBatchRouteAndKey(
  storeId: string,
  requestedRouteName: string,
  allOrders: Order[]
): { batchRouteName: string; batchGroupKey: string; bucketIndex: number } {
  const baseRoute = getBaseRouteName(requestedRouteName);
  const baseLower = baseRoute.toLowerCase();

  const bucketCounts = new Map<number, number>();
  for (const ord of allOrders) {
    if (!isActiveStagedPasabayOrder(ord, storeId)) continue;
    const ordRoute = ord.batchRouteName?.trim() || '';
    if (!ordRoute) continue;
    if (getBaseRouteName(ordRoute).toLowerCase() !== baseLower) continue;
    const bIdx = getRouteBucketIndex(ordRoute);
    bucketCounts.set(bIdx, (bucketCounts.get(bIdx) ?? 0) + 1);
  }

  let chosenIndex = 0;
  while ((bucketCounts.get(chosenIndex) ?? 0) >= MAX_BATCH_ORDERS) {
    chosenIndex += 1;
  }

  const batchRouteName = formatBatchRouteName(baseRoute, chosenIndex).slice(0, 120);
  const batchGroupKey = buildBatchGroupKey(storeId, batchRouteName);
  return { batchRouteName, batchGroupKey, bucketIndex: chosenIndex };
}

export interface BatchRebalanceUpdate {
  orderId: string;
  batchRouteName: string;
  batchGroupKey: string;
}

/**
 * Computes FIFO backfill updates across all active staged Pasabay baskets for a store.
 * When a slot opens in "Ibona" (< 5 orders), the earliest (createdAt ascending)
 * order from "Ibona 2" moves up into "Ibona" (cascading from "Ibona 3" -> "Ibona 2", etc.).
 */
export function computeFifoBatchRebalance(
  storeId: string,
  allOrders: Order[],
  onlyBaseRoute?: string
): BatchRebalanceUpdate[] {
  const targetBaseLower = onlyBaseRoute
    ? getBaseRouteName(onlyBaseRoute).toLowerCase()
    : null;

  const byBaseRoute = new Map<string, { displayBase: string; orders: Order[] }>();
  for (const ord of allOrders) {
    if (!isActiveStagedPasabayOrder(ord, storeId)) continue;
    const rawRoute = ord.batchRouteName?.trim() || '';
    if (!rawRoute) continue;
    const displayBase = getBaseRouteName(rawRoute);
    const key = displayBase.toLowerCase();
    if (targetBaseLower && key !== targetBaseLower) continue;
    const group = byBaseRoute.get(key) ?? { displayBase, orders: [] };
    group.orders.push(ord);
    byBaseRoute.set(key, group);
  }

  const updates: BatchRebalanceUpdate[] = [];
  for (const { displayBase, orders: groupOrders } of byBaseRoute.values()) {
    // Only need to rebalance if there is an overflow bucket or gaps
    if (groupOrders.length === 0) continue;

    // Sort FIFO: earliest createdAt first (tie-break by order id for determinism)
    const sorted = [...groupOrders].sort((a, b) => {
      const diff = (a.createdAt || 0) - (b.createdAt || 0);
      if (diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });

    // Keep rider-assigned orders pinned in their current bucket first so we don't disrupt
    // active trips, then fill remaining slots in bucket 0, 1, 2... FIFO from unassigned orders.
    const bucketBuckets: Order[][] = [];
    const unassigned: Order[] = [];

    for (const ord of sorted) {
      if (ord.riderId) {
        const idx = getRouteBucketIndex(ord.batchRouteName || displayBase);
        while (bucketBuckets.length <= idx) bucketBuckets.push([]);
        bucketBuckets[idx].push(ord);
      } else {
        unassigned.push(ord);
      }
    }

    let cursor = 0;
    for (const ord of unassigned) {
      while ((bucketBuckets[cursor]?.length ?? 0) >= MAX_BATCH_ORDERS) {
        cursor += 1;
      }
      while (bucketBuckets.length <= cursor) bucketBuckets.push([]);
      bucketBuckets[cursor].push(ord);
    }

    bucketBuckets.forEach((bucketOrders, bucketIdx) => {
      const expectedRoute = formatBatchRouteName(displayBase, bucketIdx).slice(0, 120);
      const expectedKey = buildBatchGroupKey(storeId, expectedRoute);
      for (const ord of bucketOrders) {
        // Never move an already rider-claimed order
        if (ord.riderId) continue;
        if (
          (ord.batchRouteName || '').trim() !== expectedRoute ||
          (ord.batchGroupKey || '').trim() !== expectedKey
        ) {
          updates.push({
            orderId: ord.id,
            batchRouteName: expectedRoute,
            batchGroupKey: expectedKey,
          });
        }
      }
    });
  }

  return updates;
}

export function createOrderObject(params: {
  customer: UserProfile;
  store: Store;
  cart: CartEntry[];
  deliveryAddress: string;
  deliveryNotes: string;
  paymentMethod: 'COD' | 'GCASH_CASH';
  deliveryMethod: DeliveryMethod;
  customerDeliveryFee: number;
  merchantDeliverySubsidy: number;
  distanceKm: number;
  riderToStoreKm: number;
  voucherId?: string;
  voucherDiscount?: number;
  customerBarangay?: string;
}): Order {
  const {
    customer,
    store,
    cart,
    deliveryAddress,
    deliveryNotes,
    paymentMethod,
    deliveryMethod,
    customerDeliveryFee,
    merchantDeliverySubsidy,
    distanceKm,
    riderToStoreKm,
    voucherId = '',
    voucherDiscount = 0,
    customerBarangay = customer.barangay || 'Dingalan',
  } = params;
  const t = now();
  const safeStoreLat = Number.isFinite(store.storeLat)
    ? store.storeLat
    : DingalanGeo.CENTER_LAT;
  const safeStoreLng = Number.isFinite(store.storeLng)
    ? store.storeLng
    : DingalanGeo.CENTER_LNG;
  const destLat =
    Number.isFinite(customer.pinLat) &&
    Number.isFinite(customer.pinLng) &&
    DingalanGeo.isInsideDingalan(customer.pinLat, customer.pinLng)
      ? customer.pinLat
      : safeStoreLat + 0.01;
  const destLng =
    Number.isFinite(customer.pinLat) &&
    Number.isFinite(customer.pinLng) &&
    DingalanGeo.isInsideDingalan(customer.pinLat, customer.pinLng)
      ? customer.pinLng
      : safeStoreLng + 0.01;
  const safeNonNeg = (val: number | undefined): number =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(0, val) : 0;

  const limitedCart = cart.slice(0, 30);
  const subtotal = safeNonNeg(
    limitedCart.reduce(
      (acc, item) =>
        acc + safeNonNeg(item.product.price) * Math.max(1, item.quantity),
      0
    )
  );
  const safeDeliveryFee = safeNonNeg(customerDeliveryFee);
  const safeSubsidy = safeNonNeg(merchantDeliverySubsidy);
  const safeVoucherDiscount = safeNonNeg(voucherDiscount);
  const safeDistanceKm = safeNonNeg(distanceKm);
  const safeRiderToStoreKm = safeNonNeg(riderToStoreKm);
  const totalAmount = safeNonNeg(subtotal + safeDeliveryFee);
  const itemsSummary =
    limitedCart
      .map(
        (c) =>
          `${c.quantity}x ${c.product.name}${
            c.selectedSauce ? ` (${c.selectedSauce})` : ''
          }`
      )
      .join(', ')
      .slice(0, 550) || 'Pabili Po Order';

  const safeStoreName = (store.name || '').trim().slice(0, 140) || 'Local Store';
  const safeCustomerName =
    (customer.displayName || '').trim().slice(0, 120) || 'Ka-Pabili';
  const safeCustomerPhone = (customer.phone || '').trim().slice(0, 20);
  const safeAddress =
    deliveryAddress.trim().slice(0, 300) ||
    customer.barangay?.trim().slice(0, 300) ||
    'Dingalan, Aurora';
  const safeNotes = deliveryNotes.trim().slice(0, 300);
  const safeBatchKey =
    deliveryMethod === 'PASABAY'
      ? buildBatchGroupKey(store.id, customerBarangay).slice(0, 120)
      : '';

  return {
    id: uid('ord'),
    customerId: customer.userId,
    customerName: safeCustomerName,
    customerPhone: safeCustomerPhone,
    deliveryAddress: safeAddress,
    deliveryNotes: safeNotes,
    storeId: store.id,
    storeOwnerId: store.ownerId,
    storeName: safeStoreName,
    riderId: '',
    riderName: '',
    riderVehicle: '',
    riderPlateNumber: '',
    itemsSummary,
    items: limitedCart.map((c) => ({
      productId: c.product.id,
      name: String(c.product.name || 'Item').slice(0, 120),
      qty: Math.max(1, Math.round(c.quantity || 1)),
      price: safeNonNeg(c.product.price),
      category: String(c.product.category || 'Menu').slice(0, 80),
      selectedSauce: String(c.selectedSauce || '').slice(0, 80),
    })),
    subtotal,
    deliveryFee: safeDeliveryFee,
    merchantDeliverySubsidy: safeSubsidy,
    voucherId: String(voucherId || '').slice(0, 128),
    voucherDiscount: safeVoucherDiscount,
    deliveryMethod,
    distanceKm: safeDistanceKm,
    riderToStoreKm: safeRiderToStoreKm,
    batchGroupKey: safeBatchKey,
    pasabayBatchStaged: false,
    batchRouteName: deliveryMethod === 'PASABAY' ? customerBarangay.slice(0, 120) : '',
    totalAmount,
    paymentMethod,
    status: OrderStatus.PLACED,
    callVerificationStatus: 'PENDING_CALL',
    storeLat: safeStoreLat,
    storeLng: safeStoreLng,
    customerLat: destLat,
    customerLng: destLng,
    riderLat: safeStoreLat,
    riderLng: safeStoreLng,
    riderProgress: 0,
    trackingNote: `Order sent to ${safeStoreName} (${deliveryMethod})`.slice(
      0,
      400
    ),
    offeredRiderId: '',
    offerExpiresAt: 0,
    dispatchQueue: [],
    declinedRiderIds: [],
    reviewed: false,
    createdAt: t,
    updatedAt: t,
  };
}

/**
 * Ranks available online riders sequentially by proximity to pick-up point & rider rating
 * so offers are presented one rider at a time (no grabbing / agawan).
 */
export function rankDispatchRiders(params: {
  order: Order;
  riders: RiderProfile[];
  reviews: Review[];
  activeOrders: Order[];
  excludedRiderIds?: string[];
}): Array<{
  riderId: string;
  riderName: string;
  distanceKm: number;
  ratingAvg: number;
  score: number;
}> {
  const { order, riders, reviews, activeOrders, excludedRiderIds = [] } = params;
  const excluded = new Set([
    ...(order.declinedRiderIds ?? []),
    ...excludedRiderIds,
  ]);

  // If Pasabay, check if any rider already holds a sibling active order in the same batchGroupKey
  const siblingBatchRiderId =
    order.deliveryMethod === 'PASABAY' && order.batchGroupKey
      ? activeOrders.find(
          (o) =>
            o.id !== order.id &&
            o.batchGroupKey === order.batchGroupKey &&
            o.riderId &&
            o.status !== OrderStatus.DELIVERED &&
            o.status !== OrderStatus.CANCELLED
        )?.riderId ?? ''
      : '';

  const ranked = riders
    .filter((r) => {
      if (!r.online) return false;
      if (excluded.has(r.userId)) return false;
      // Check if rider is busy on a non-matching order
      const busyOrders = activeOrders.filter(
        (o) =>
          o.riderId === r.userId &&
          o.status !== OrderStatus.DELIVERED &&
          o.status !== OrderStatus.CANCELLED
      );
      if (busyOrders.length > 0) {
        // Allow same Pasabay batch rider to accept matching route stops
        if (
          order.deliveryMethod === 'PASABAY' &&
          order.batchGroupKey &&
          busyOrders.every((bo) => bo.batchGroupKey === order.batchGroupKey)
        ) {
          return true;
        }
        return false;
      }
      return true;
    })
    .map((r) => {
      const rLat =
        r.baseLat && r.baseLat !== 0
          ? r.baseLat
          : r.currentLat || DingalanGeo.CENTER_LAT;
      const rLng =
        r.baseLng && r.baseLng !== 0
          ? r.baseLng
          : r.currentLng || DingalanGeo.CENTER_LNG;
      const distanceKm = DingalanGeo.haversineKm(
        rLat,
        rLng,
        order.storeLat,
        order.storeLng
      );
      const rReviews = reviews.filter((rev) => rev.riderId === r.userId);
      const ratingAvg =
        rReviews.length > 0
          ? rReviews.reduce((acc, rev) => acc + rev.riderRating, 0) /
            rReviews.length
          : 4.5; // fair neutral starter rating

      const batchBonus = siblingBatchRiderId === r.userId ? -5 : 0;
      const score = distanceKm - (ratingAvg - 3) * 0.45 + batchBonus;

      return {
        riderId: r.userId,
        riderName: r.riderName,
        distanceKm,
        ratingAvg,
        score,
      };
    })
    .sort((a, b) => a.score - b.score);

  return ranked.slice(0, 30);
}

export async function encodeImageFileToDataUrl(
  file: File,
  maxDimension = 420,
  quality = 0.78
): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(null);
      img.src = String(reader.result);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export async function encodeSquareImageFileToDataUrl(
  file: File,
  squareSize = 360,
  quality = 0.8
): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const minSide = Math.max(1, Math.min(img.width, img.height));
        const sx = Math.floor((img.width - minSide) / 2);
        const sy = Math.floor((img.height - minSide) / 2);
        const canvas = document.createElement('canvas');
        canvas.width = squareSize;
        canvas.height = squareSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(
          img,
          sx,
          sy,
          minSide,
          minSide,
          0,
          0,
          squareSize,
          squareSize
        );
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(null);
      img.src = String(reader.result);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}
