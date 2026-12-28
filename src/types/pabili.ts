export enum DashboardRole {
  CUSTOMER = 'CUSTOMER',
  MERCHANT = 'MERCHANT',
  RIDER = 'RIDER',
  ADMIN = 'ADMIN',
}

export type BannerTargetKey = DashboardRole | 'LANDING_HERO';

export const DASHBOARD_ROLE_META: Record<
  DashboardRole,
  { label: string; tagalogHint: string }
> = {
  [DashboardRole.CUSTOMER]: { label: 'Customer', tagalogHint: 'Order Food' },
  [DashboardRole.MERCHANT]: { label: 'Merchant', tagalogHint: 'Store & Menu' },
  [DashboardRole.RIDER]: { label: 'Rider', tagalogHint: 'Sideline Delivery' },
  [DashboardRole.ADMIN]: { label: 'Admin', tagalogHint: 'Town Admin' },
};

export enum ApprovalStatus {
  UNREGISTERED = 'UNREGISTERED',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  BANNED = 'BANNED',
}

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  [ApprovalStatus.UNREGISTERED]: 'Unregistered',
  [ApprovalStatus.PENDING]: 'Pending Admin Approval',
  [ApprovalStatus.APPROVED]: 'Approved',
  [ApprovalStatus.REJECTED]: 'Declined',
  [ApprovalStatus.BANNED]: 'Banned',
};

export enum ReportStatus {
  PENDING = 'PENDING',
  APPROVED_BANNED = 'APPROVED_BANNED',
  DISMISSED = 'DISMISSED',
}

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  [ReportStatus.PENDING]: 'Pending Review',
  [ReportStatus.APPROVED_BANNED]: 'Banned (Email & Phone)',
  [ReportStatus.DISMISSED]: 'Dismissed',
};

export enum OrderStatus {
  PLACED = 'PLACED',
  ACCEPTED_CALL_PENDING = 'ACCEPTED_CALL_PENDING',
  PREPARING = 'PREPARING',
  READY_FOR_PICKUP = 'READY_FOR_PICKUP',
  PICKED_UP = 'PICKED_UP',
  ON_THE_WAY = 'ON_THE_WAY',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; stepIndex: number }
> = {
  [OrderStatus.PLACED]: { label: 'Order Placed', stepIndex: 0 },
  [OrderStatus.ACCEPTED_CALL_PENDING]: {
    label: 'Call Verification',
    stepIndex: 0,
  },
  [OrderStatus.PREPARING]: { label: 'Kitchen Preparing', stepIndex: 1 },
  [OrderStatus.READY_FOR_PICKUP]: { label: 'Ready for Pickup', stepIndex: 2 },
  [OrderStatus.PICKED_UP]: { label: 'Rider Picked Up', stepIndex: 3 },
  [OrderStatus.ON_THE_WAY]: { label: 'On the Way', stepIndex: 4 },
  [OrderStatus.DELIVERED]: { label: 'Delivered', stepIndex: 5 },
  [OrderStatus.CANCELLED]: { label: 'Cancelled', stepIndex: -1 },
};

export enum TicketStatus {
  OPEN = 'OPEN',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
}

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  [TicketStatus.OPEN]: 'Open',
  [TicketStatus.IN_PROGRESS]: 'In Progress',
  [TicketStatus.RESOLVED]: 'Resolved',
};

export type DeliveryMethod = 'PADALA' | 'PASABAY' | 'PASUYO';

export const DELIVERY_METHOD_META: Record<
  DeliveryMethod,
  {
    title: string;
    shortTag: string;
    description: string;
    tradeoff: string;
  }
> = {
  PADALA: {
    title: 'Padala (Standard)',
    shortTag: '0–2.5 km base',
    description:
      'Regular solo food delivery sa loob ng 0–2.5 km gamit ang standard rate ni Admin. May automatic surcharge bawat sobrang kilometro.',
    tradeoff: 'Balanced speed at standard fare para sa customer at rider.',
  },
  PASABAY: {
    title: 'Pasabay (Batch Route)',
    shortTag: 'Discounted • Shared route',
    description:
      'Batch delivery kung saan pwedeng isabay ng rider ang magkakaparehong ruta sa iisang barangay o direksyon para mas mura ang delivery fee.',
    tradeoff:
      'Mas makakatipid sa fee, pero maaaring maghintay ng mas matagal habang tinitipon ang mga sabay na order.',
  },
  PASUYO: {
    title: 'Pasuyo (Dedicated Express)',
    shortTag: '0–3 km full fare',
    description:
      'Dedicated remote rider request — kinocompute ang distansya mula Rider Base → Merchant → Customer. Exclusive para sa iyong order.',
    tradeoff: 'Mas mataas ang exclusive fare pero solo ang rider para sa iyo.',
  },
};

export type CategoryDeliveryPromo = 'NONE' | 'FREE' | 'HALF';

export type CallVerificationStatus =
  | 'PENDING_CALL'
  | 'CONTACTED'
  | 'NOT_CONTACTED';

export interface DeliveryPricingConfig {
  defaultDeliveryFee: number; // Padala base (0 - 2.5km)
  padalaExtraPercentPerKm: number; // % of Padala base per km > 2.5km
  pasabayDiscountPercent: number; // % discount off Padala rate
  pasuyoBaseFee: number; // Pasuyo full fare (0 - 3.0km)
  pasuyoExtraPercentPerKm: number; // % of Pasuyo base per km > 3.0km
  pasabayEnabled?: boolean; // Admin ON/OFF toggle for Pasabay
  pasuyoEnabled?: boolean; // Admin ON/OFF toggle for Pasuyo
}

export const DEFAULT_DELIVERY_PRICING: DeliveryPricingConfig = {
  defaultDeliveryFee: 35,
  padalaExtraPercentPerKm: 30,
  pasabayDiscountPercent: 25,
  pasuyoBaseFee: 80,
  pasuyoExtraPercentPerKm: 25,
  pasabayEnabled: true,
  pasuyoEnabled: true,
};

export const DEFAULT_STORE_CATEGORIES: string[] = [
  'Carinderia',
  'Grill',
  'Silog & Rice',
  'Milk Tea & Snacks',
  'Bakery & Kakanin',
];

export interface UserProfile {
  userId: string;
  displayName: string;
  email: string;
  phone: string;
  fullAddress: string;
  barangay: string;
  registeredRole: DashboardRole | 'UNASSIGNED';
  approvalStatus: ApprovalStatus;
  storeName: string;
  storeCategory: string;
  businessPermitNumber?: string;
  referralCode?: string;
  referredByCode?: string;
  referredByUserId?: string;
  points?: number;
  referralPoints?: number;
  referralCount?: number;
  lastAwardedOrderId?: string;
  pinLat: number;
  pinLng: number;
  insideDingalan: boolean;
  rejectionOrBanReason: string;
  activeDashboard: DashboardRole;
  createdAt: number;
  updatedAt: number;
}

export interface VoucherOffer {
  id: string;
  title: string;
  category: string; // 'All' or specific menu category
  pointsCost: number;
  description: string;
  imageData?: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface UserVoucher {
  id: string;
  userId: string;
  offerId: string;
  title: string;
  category: string;
  pointsCost: number;
  imageData?: string;
  used: boolean;
  usedOrderId: string;
  createdAt: number;
  updatedAt: number;
}

export interface BanRecord {
  id: string;
  banType: 'EMAIL' | 'PHONE';
  normalizedValue: string;
  originalValue: string;
  targetUserId: string;
  targetName: string;
  targetRole: string;
  reason: string;
  reportId: string;
  bannedBy: string;
  createdAt: number;
}

export interface ConductReport {
  id: string;
  reporterId: string;
  reporterName: string;
  reporterRole: DashboardRole;
  targetUserId: string;
  targetName: string;
  targetEmail: string;
  targetPhone: string;
  targetRole: DashboardRole;
  orderId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  adminNote: string;
  createdAt: number;
  updatedAt: number;
}

export interface Store {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  businessPermitNumber?: string;
  menuCategories?: string[];
  categoryPromos?: Record<string, CategoryDeliveryPromo>;
  description: string;
  barangay: string;
  prepTimeMins: number;
  deliveryFee: number;
  serviceFeePerOrder?: number;
  serviceFeeRemittedAt?: number;
  storeLat: number;
  storeLng: number;
  openStatus: boolean;
  approved: boolean;
  ratingAvg: number;
  ratingCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface Product {
  id: string;
  storeId: string;
  ownerId: string;
  storeName: string;
  name: string;
  description: string;
  category: string;
  price: number;
  imageData: string;
  sauceOptions?: string[];
  available: boolean;
  popular: boolean;
  sortOrder?: number;
  isPackagePromo?: boolean;
  packageItems?: string[];
  originalPrice?: number;
  createdAt: number;
  updatedAt: number;
}

export function sortProductsForDisplay(items: Product[]): Product[] {
  return [...items].sort((a, b) => {
    const orderA =
      typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder)
        ? a.sortOrder
        : Number.MAX_SAFE_INTEGER;
    const orderB =
      typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder)
        ? b.sortOrder
        : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });
}

export interface RiderProfile {
  id: string;
  userId: string;
  riderName: string;
  phone?: string;
  vehicleType: string;
  plateOrTag: string;
  barangay: string;
  baseLat?: number;
  baseLng?: number;
  online: boolean;
  currentLat: number;
  currentLng: number;
  completedDeliveries: number;
  totalEarnings: number;
  createdAt: number;
  updatedAt: number;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  qty: number;
  price: number;
  category?: string;
  selectedSauce?: string;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  deliveryAddress: string;
  deliveryNotes: string;
  storeId: string;
  storeOwnerId: string;
  storeName: string;
  riderId: string;
  riderName: string;
  riderVehicle: string;
  riderPlateNumber?: string;
  itemsSummary: string;
  items: OrderLineItem[];
  subtotal: number;
  deliveryFee: number; // What customer pays for delivery
  merchantDeliverySubsidy?: number; // What merchant pays rider (free/50% promo)
  voucherId?: string;
  voucherDiscount?: number;
  deliveryMethod?: DeliveryMethod;
  distanceKm?: number;
  riderToStoreKm?: number;
  batchGroupKey?: string;
  pasabayBatchStaged?: boolean;
  batchRouteName?: string;
  totalAmount: number; // subtotal + deliveryFee (customer cash/total due)
  paymentMethod: 'COD' | 'GCASH_CASH';
  status: OrderStatus;
  callVerificationStatus?: CallVerificationStatus;
  storeLat: number;
  storeLng: number;
  customerLat: number;
  customerLng: number;
  riderLat: number;
  riderLng: number;
  riderProgress: number;
  trackingNote: string;
  deliveryProofImage?: string;
  offeredRiderId?: string;
  offerExpiresAt?: number;
  dispatchQueue?: string[];
  declinedRiderIds?: string[];
  customerFollowUpAt?: number;
  customerFollowUpTarget?: 'MERCHANT' | 'RIDER';
  customerFollowUpNote?: string;
  merchantFollowUpAt?: number;
  merchantFollowUpNote?: string;
  reviewed: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Review {
  id: string;
  orderId: string;
  storeId: string;
  storeName: string;
  riderId: string;
  customerId: string;
  customerName: string;
  foodRating: number;
  riderRating: number;
  comment: string;
  merchantReply: string;
  categories?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userRole: DashboardRole;
  category: string;
  subject: string;
  status: TicketStatus;
  lastMessage: string;
  createdAt: number;
  updatedAt: number;
}

export interface SupportMessage {
  id: string;
  ticketOwnerId: string;
  senderId: string;
  senderName: string;
  senderRole: DashboardRole;
  text: string;
  createdAt: number;
}

export interface CartEntry {
  product: Product;
  quantity: number;
  selectedSauce?: string;
  sauceSelections?: Record<string, number>;
}

export function formatSauceSelections(
  selections?: Record<string, number>
): string {
  if (!selections) return '';
  return Object.entries(selections)
    .filter(([, count]) => count > 0)
    .map(([sauce, count]) => (count > 1 ? `${count}x ${sauce}` : sauce))
    .join(', ')
    .slice(0, 80);
}

export interface PendingRegistrationDraft {
  role: DashboardRole;
  name: string;
  email: string;
  phone: string;
  fullAddress: string;
  barangay: string;
  pinLat: number;
  pinLng: number;
  storeName: string;
  storeCategory: string;
  businessPermitNumber: string;
  referralCode?: string;
  consentAccepted: boolean;
}

export interface LiveAppStats {
  openStoresCount: number;
  activeRidersCount: number;
  totalOrdersCount: number;
  adminOnline: boolean;
  adminLastSeenMs: number;
}

export const DEFAULT_LIVE_APP_STATS: LiveAppStats = {
  openStoresCount: 0,
  activeRidersCount: 0,
  totalOrdersCount: 0,
  adminOnline: false,
  adminLastSeenMs: 0,
};

export function formatPeso(amount: number): string {
  return `₱${amount.toFixed(2)}`;
}

export interface StoreServiceFeeSummary {
  rate: number;
  unremittedOrderCount: number;
  unremittedAmount: number;
  lastRemittedAt: number;
  totalDeliveredCount: number;
}

/**
 * Calculates a store's current unremitted Service Fee owed to Admin.
 * Only DELIVERED orders completed after the store's last remittance timestamp count.
 */
export function calculateStoreServiceFee(
  store: Pick<Store, 'id' | 'serviceFeePerOrder' | 'serviceFeeRemittedAt'> | null | undefined,
  orders: Order[]
): StoreServiceFeeSummary {
  const rate =
    store && typeof store.serviceFeePerOrder === 'number' && Number.isFinite(store.serviceFeePerOrder)
      ? Math.max(0, store.serviceFeePerOrder)
      : 0;
  const lastRemittedAt =
    store && typeof store.serviceFeeRemittedAt === 'number' && Number.isFinite(store.serviceFeeRemittedAt)
      ? Math.max(0, store.serviceFeeRemittedAt)
      : 0;

  if (!store) {
    return {
      rate: 0,
      unremittedOrderCount: 0,
      unremittedAmount: 0,
      lastRemittedAt: 0,
      totalDeliveredCount: 0,
    };
  }

  const deliveredForStore = orders.filter(
    (o) => o.storeId === store.id && o.status === OrderStatus.DELIVERED
  );
  const unremittedCount = deliveredForStore.filter((o) => {
    const completedMs = o.updatedAt || o.createdAt || 0;
    return completedMs > lastRemittedAt;
  }).length;

  return {
    rate,
    unremittedOrderCount: unremittedCount,
    unremittedAmount: unremittedCount * rate,
    lastRemittedAt,
    totalDeliveredCount: deliveredForStore.length,
  };
}

export interface AdminAuditLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  target: string;
  details: string;
  createdAt: number;
}

export function exportCsvFile(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const escapeCell = (raw: string | number | boolean | null | undefined): string => {
    const str = String(raw ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

