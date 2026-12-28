import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Bell, Loader2, LogOut, MapPin } from 'lucide-react';
import { DingalanMapPinPicker } from './components/DingalanMapComponents';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  buildApprovedMerchantStore,
  buildRegistrationProfile,
  computeFifoBatchRebalance,
  createOrderObject,
  getBaseRouteName,
  pickNextBatchRouteAndKey,
  createUniqueReferralCode,
  findBanForContact,
  generateBaseReferralCode,
  isBootstrapAdminEmail,
  rankDispatchRiders,
  RIDER_OFFER_TIMEOUT_MS,
  uid,
} from './data/pabiliStore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGooglePopup,
  tsToMs,
} from './firebase';
import { DingalanBarangay, DingalanGeo } from './geo/dingalanGeo';
import { AdminDashboard } from './screens/AdminDashboard';
import { AuthScreen } from './screens/AuthScreen';
import { CustomerDashboard } from './screens/CustomerDashboard';
import { MerchantDashboard } from './screens/MerchantDashboard';
import {
  ApprovalGateStatusScreen,
  UnregisteredAccountNoticeScreen,
} from './screens/RegistrationLandingScreen';
import { RiderDashboard } from './screens/RiderDashboard';
import { purgeOrderDeliveryChat } from './components/OrderDeliveryChat';
import { TicketChatboxOverlay } from './screens/SupportChatScreen';
import {
  AdminAuditLog,
  ApprovalStatus,
  BanRecord,
  BannerTargetKey,
  CartEntry,
  CategoryDeliveryPromo,
  ConductReport,
  DashboardRole,
  DEFAULT_DELIVERY_PRICING,
  DEFAULT_LIVE_APP_STATS,
  DEFAULT_STORE_CATEGORIES,
  DeliveryMethod,
  DeliveryPricingConfig,
  formatSauceSelections,
  LiveAppStats,
  Order,
  ORDER_STATUS_META,
  OrderStatus,
  PendingRegistrationDraft,
  Product,
  ReportStatus,
  Review,
  RiderProfile,
  Store,
  SupportMessage,
  SupportTicket,
  TICKET_STATUS_LABELS,
  TicketStatus,
  UserProfile,
  UserVoucher,
  VoucherOffer,
} from './types/pabili';
import {
  getNotificationPermission,
  initDeviceNotifications,
  requestDeviceNotificationPermission,
  sendDeviceNotification,
} from './utils/notifications';

function mapUserDoc(raw: Record<string, unknown>, id: string): UserProfile {
  return {
    userId: String(raw.userId || id),
    displayName: String(raw.displayName || ''),
    email: String(raw.email || ''),
    phone: String(raw.phone || ''),
    fullAddress: String(raw.fullAddress || ''),
    barangay: String(raw.barangay || 'Brgy. Poblacion (Town Proper)'),
    registeredRole:
      (raw.registeredRole as UserProfile['registeredRole']) ||
      DashboardRole.CUSTOMER,
    approvalStatus:
      (raw.approvalStatus as ApprovalStatus) || ApprovalStatus.PENDING,
    storeName: String(raw.storeName || ''),
    storeCategory: String(raw.storeCategory || 'Carinderia'),
    businessPermitNumber: raw.businessPermitNumber
      ? String(raw.businessPermitNumber)
      : '',
    referralCode: raw.referralCode ? String(raw.referralCode) : '',
    referredByCode: raw.referredByCode ? String(raw.referredByCode) : '',
    referredByUserId: raw.referredByUserId ? String(raw.referredByUserId) : '',
    points: typeof raw.points === 'number' ? raw.points : Number(raw.points || 0),
    referralPoints:
      typeof raw.referralPoints === 'number'
        ? raw.referralPoints
        : Number(raw.referralPoints || 0),
    referralCount:
      typeof raw.referralCount === 'number'
        ? raw.referralCount
        : Number(raw.referralCount || 0),
    lastAwardedOrderId: raw.lastAwardedOrderId
      ? String(raw.lastAwardedOrderId)
      : '',
    pinLat: Number(raw.pinLat || 0),
    pinLng: Number(raw.pinLng || 0),
    insideDingalan: Boolean(raw.insideDingalan),
    rejectionOrBanReason: String(raw.rejectionOrBanReason || ''),
    activeDashboard:
      (raw.activeDashboard as DashboardRole) || DashboardRole.CUSTOMER,
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function mapStoreDoc(raw: Record<string, unknown>, id: string): Store {
  const promos: Record<string, CategoryDeliveryPromo> = {};
  if (raw.categoryPromos && typeof raw.categoryPromos === 'object') {
    for (const [k, v] of Object.entries(
      raw.categoryPromos as Record<string, unknown>
    )) {
      if (v === 'FREE' || v === 'HALF' || v === 'NONE') {
        promos[k] = v;
      }
    }
  }
  return {
    id,
    ownerId: String(raw.ownerId || ''),
    name: String(raw.name || ''),
    category: String(raw.category || 'Carinderia'),
    businessPermitNumber: raw.businessPermitNumber
      ? String(raw.businessPermitNumber)
      : '',
    menuCategories: Array.isArray(raw.menuCategories)
      ? raw.menuCategories.map((c) => String(c))
      : [],
    categoryPromos: promos,
    description: String(raw.description || ''),
    barangay: String(raw.barangay || ''),
    prepTimeMins: Number.isFinite(Number(raw.prepTimeMins))
      ? Number(raw.prepTimeMins)
      : 18,
    deliveryFee: Number.isFinite(Number(raw.deliveryFee))
      ? Number(raw.deliveryFee)
      : DEFAULT_DELIVERY_PRICING.defaultDeliveryFee,
    serviceFeePerOrder: Number.isFinite(Number(raw.serviceFeePerOrder))
      ? Math.max(0, Number(raw.serviceFeePerOrder))
      : 0,
    serviceFeeRemittedAt: Number.isFinite(Number(raw.serviceFeeRemittedAt))
      ? Math.max(0, Number(raw.serviceFeeRemittedAt))
      : 0,
    storeLat: Number.isFinite(Number(raw.storeLat)) && Number(raw.storeLat) !== 0
      ? Number(raw.storeLat)
      : DingalanGeo.CENTER_LAT,
    storeLng: Number.isFinite(Number(raw.storeLng)) && Number(raw.storeLng) !== 0
      ? Number(raw.storeLng)
      : DingalanGeo.CENTER_LNG,
    openStatus: Boolean(raw.openStatus),
    approved: Boolean(raw.approved),
    ratingAvg: Number(raw.ratingAvg || 0),
    ratingCount: Number(raw.ratingCount || 0),
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function mapProductDoc(raw: Record<string, unknown>, id: string): Product {
  return {
    id,
    storeId: String(raw.storeId || ''),
    ownerId: String(raw.ownerId || ''),
    storeName: String(raw.storeName || ''),
    name: String(raw.name || ''),
    description: String(raw.description || ''),
    category: String(raw.category || ''),
    price: Number.isFinite(Number(raw.price)) ? Number(raw.price) : 0,
    imageData: String(raw.imageData || ''),
    sauceOptions: Array.isArray(raw.sauceOptions)
      ? raw.sauceOptions.map((s) => String(s))
      : [],
    available: Boolean(raw.available),
    popular: Boolean(raw.popular),
    sortOrder:
      typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder)
        ? raw.sortOrder
        : undefined,
    isPackagePromo: Boolean(raw.isPackagePromo),
    packageItems: Array.isArray(raw.packageItems)
      ? raw.packageItems.map((s) => String(s)).filter(Boolean)
      : [],
    originalPrice:
      typeof raw.originalPrice === 'number' &&
      Number.isFinite(raw.originalPrice)
        ? raw.originalPrice
        : undefined,
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function mapRiderDoc(raw: Record<string, unknown>, id: string): RiderProfile {
  const rawCurLat = Number(raw.currentLat);
  const rawCurLng = Number(raw.currentLng);
  const curLat =
    Number.isFinite(rawCurLat) && rawCurLat !== 0
      ? rawCurLat
      : DingalanGeo.CENTER_LAT;
  const curLng =
    Number.isFinite(rawCurLng) && rawCurLng !== 0
      ? rawCurLng
      : DingalanGeo.CENTER_LNG;
  const rawBaseLat = Number(raw.baseLat);
  const rawBaseLng = Number(raw.baseLng);
  return {
    id: String(raw.id || id),
    userId: String(raw.userId || id),
    riderName: String(raw.riderName || ''),
    vehicleType: String(raw.vehicleType || 'Motorcycle'),
    plateOrTag: String(raw.plateOrTag || ''),
    barangay: String(raw.barangay || ''),
    baseLat:
      Number.isFinite(rawBaseLat) && rawBaseLat !== 0 ? rawBaseLat : curLat,
    baseLng:
      Number.isFinite(rawBaseLng) && rawBaseLng !== 0 ? rawBaseLng : curLng,
    online: Boolean(raw.online),
    currentLat: curLat,
    currentLng: curLng,
    completedDeliveries: Number(raw.completedDeliveries || 0),
    totalEarnings: Number(raw.totalEarnings || 0),
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function mapOrderDoc(raw: Record<string, unknown>, id: string): Order {
  return {
    id: String(raw.id || id),
    customerId: String(raw.customerId || ''),
    customerName: String(raw.customerName || ''),
    customerPhone: raw.customerPhone ? String(raw.customerPhone) : '',
    deliveryAddress: String(raw.deliveryAddress || ''),
    deliveryNotes: String(raw.deliveryNotes || ''),
    storeId: String(raw.storeId || ''),
    storeOwnerId: String(raw.storeOwnerId || ''),
    storeName: String(raw.storeName || ''),
    riderId: String(raw.riderId || ''),
    riderName: String(raw.riderName || ''),
    riderVehicle: String(raw.riderVehicle || ''),
    riderPlateNumber: raw.riderPlateNumber ? String(raw.riderPlateNumber) : '',
    itemsSummary: String(raw.itemsSummary || ''),
    items: Array.isArray(raw.items) ? (raw.items as Order['items']) : [],
    subtotal: Number(raw.subtotal || 0),
    deliveryFee: Number(raw.deliveryFee || 0),
    merchantDeliverySubsidy: Number(raw.merchantDeliverySubsidy || 0),
    voucherId: raw.voucherId ? String(raw.voucherId) : '',
    voucherDiscount: Number(raw.voucherDiscount || 0),
    deliveryMethod: (raw.deliveryMethod as DeliveryMethod) || 'PADALA',
    distanceKm:
      typeof raw.distanceKm === 'number' ? raw.distanceKm : undefined,
    riderToStoreKm:
      typeof raw.riderToStoreKm === 'number' ? raw.riderToStoreKm : undefined,
    batchGroupKey: raw.batchGroupKey ? String(raw.batchGroupKey) : '',
    pasabayBatchStaged: Boolean(raw.pasabayBatchStaged),
    batchRouteName: raw.batchRouteName ? String(raw.batchRouteName) : '',
    totalAmount: Number(raw.totalAmount || 0),
    paymentMethod: (raw.paymentMethod as Order['paymentMethod']) || 'COD',
    status: (raw.status as OrderStatus) || OrderStatus.PLACED,
    callVerificationStatus:
      (raw.callVerificationStatus as Order['callVerificationStatus']) ||
      'PENDING_CALL',
    storeLat: Number(raw.storeLat || DingalanGeo.CENTER_LAT),
    storeLng: Number(raw.storeLng || DingalanGeo.CENTER_LNG),
    customerLat: Number(raw.customerLat || DingalanGeo.CENTER_LAT),
    customerLng: Number(raw.customerLng || DingalanGeo.CENTER_LNG),
    riderLat: Number(raw.riderLat || DingalanGeo.CENTER_LAT),
    riderLng: Number(raw.riderLng || DingalanGeo.CENTER_LNG),
    riderProgress: Number(raw.riderProgress || 0),
    trackingNote: String(raw.trackingNote || ''),
    deliveryProofImage: raw.deliveryProofImage
      ? String(raw.deliveryProofImage)
      : undefined,
    offeredRiderId: raw.offeredRiderId ? String(raw.offeredRiderId) : '',
    offerExpiresAt: Number(raw.offerExpiresAt || 0),
    dispatchQueue: Array.isArray(raw.dispatchQueue)
      ? raw.dispatchQueue.map((r) => String(r))
      : [],
    declinedRiderIds: Array.isArray(raw.declinedRiderIds)
      ? raw.declinedRiderIds.map((r) => String(r))
      : [],
    customerFollowUpAt: raw.customerFollowUpAt
      ? tsToMs(raw.customerFollowUpAt)
      : undefined,
    customerFollowUpTarget:
      raw.customerFollowUpTarget as Order['customerFollowUpTarget'],
    customerFollowUpNote: raw.customerFollowUpNote
      ? String(raw.customerFollowUpNote)
      : undefined,
    merchantFollowUpAt: raw.merchantFollowUpAt
      ? tsToMs(raw.merchantFollowUpAt)
      : undefined,
    merchantFollowUpNote: raw.merchantFollowUpNote
      ? String(raw.merchantFollowUpNote)
      : undefined,
    reviewed: Boolean(raw.reviewed),
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function mapReviewDoc(raw: Record<string, unknown>, id: string): Review {
  return {
    id: String(raw.id || id),
    orderId: String(raw.orderId || ''),
    storeId: String(raw.storeId || ''),
    storeName: String(raw.storeName || ''),
    riderId: String(raw.riderId || ''),
    customerId: String(raw.customerId || ''),
    customerName: String(raw.customerName || ''),
    foodRating: Number(raw.foodRating || 5),
    riderRating: Number(raw.riderRating || 5),
    comment: String(raw.comment || ''),
    merchantReply: String(raw.merchantReply || ''),
    categories: Array.isArray(raw.categories)
      ? raw.categories.map((c) => String(c))
      : undefined,
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function mapReportDoc(raw: Record<string, unknown>, id: string): ConductReport {
  return {
    id: String(raw.id || id),
    reporterId: String(raw.reporterId || ''),
    reporterName: String(raw.reporterName || ''),
    reporterRole: (raw.reporterRole as DashboardRole) || DashboardRole.CUSTOMER,
    targetUserId: String(raw.targetUserId || ''),
    targetName: String(raw.targetName || ''),
    targetEmail: String(raw.targetEmail || ''),
    targetPhone: String(raw.targetPhone || ''),
    targetRole: (raw.targetRole as DashboardRole) || DashboardRole.CUSTOMER,
    orderId: String(raw.orderId || ''),
    reason: String(raw.reason || ''),
    details: String(raw.details || ''),
    status: (raw.status as ReportStatus) || ReportStatus.PENDING,
    adminNote: String(raw.adminNote || ''),
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function mapBanDoc(raw: Record<string, unknown>, id: string): BanRecord {
  return {
    id: String(raw.id || id),
    banType: (raw.banType as BanRecord['banType']) || 'EMAIL',
    normalizedValue: String(raw.normalizedValue || ''),
    originalValue: String(raw.originalValue || ''),
    targetUserId: String(raw.targetUserId || ''),
    targetName: String(raw.targetName || ''),
    targetRole: String(raw.targetRole || ''),
    reason: String(raw.reason || ''),
    reportId: String(raw.reportId || ''),
    bannedBy: String(raw.bannedBy || ''),
    createdAt: tsToMs(raw.createdAt),
  };
}

function mapAdminLogDoc(
  raw: Record<string, unknown>,
  id: string
): AdminAuditLog {
  return {
    id: String(raw.id || id),
    adminUid: String(raw.adminUid || ''),
    adminEmail: String(raw.adminEmail || ''),
    action: String(raw.action || ''),
    target: String(raw.target || ''),
    details: String(raw.details || ''),
    createdAt: tsToMs(raw.createdAt),
  };
}

function mapTicketDoc(raw: Record<string, unknown>, id: string): SupportTicket {
  return {
    id: String(raw.id || id),
    userId: String(raw.userId || ''),
    userName: String(raw.userName || ''),
    userRole: (raw.userRole as DashboardRole) || DashboardRole.CUSTOMER,
    category: String(raw.category || ''),
    subject: String(raw.subject || ''),
    status: (raw.status as TicketStatus) || TicketStatus.OPEN,
    lastMessage: String(raw.lastMessage || ''),
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function mapTicketMessageDoc(
  raw: Record<string, unknown>,
  id: string
): SupportMessage {
  return {
    id: String(raw.id || id),
    ticketOwnerId: String(raw.ticketOwnerId || ''),
    senderId: String(raw.senderId || ''),
    senderName: String(raw.senderName || ''),
    senderRole: (raw.senderRole as DashboardRole) || DashboardRole.CUSTOMER,
    text: String(raw.text || ''),
    createdAt: tsToMs(raw.createdAt),
  };
}

function mapVoucherOfferDoc(
  raw: Record<string, unknown>,
  id: string
): VoucherOffer {
  return {
    id: String(raw.id || id),
    title: String(raw.title || ''),
    category: String(raw.category || 'All'),
    pointsCost: Number(raw.pointsCost || 1),
    description: String(raw.description || ''),
    imageData: raw.imageData ? String(raw.imageData) : '',
    active: Boolean(raw.active),
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function mapUserVoucherDoc(
  raw: Record<string, unknown>,
  id: string
): UserVoucher {
  return {
    id: String(raw.id || id),
    userId: String(raw.userId || ''),
    offerId: String(raw.offerId || ''),
    title: String(raw.title || ''),
    category: String(raw.category || 'All'),
    pointsCost: Number(raw.pointsCost || 1),
    imageData: raw.imageData ? String(raw.imageData) : '',
    used: Boolean(raw.used),
    usedOrderId: String(raw.usedOrderId || ''),
    createdAt: tsToMs(raw.createdAt),
    updatedAt: tsToMs(raw.updatedAt),
  };
}

function parseAppConfigDoc(raw: Record<string, unknown>): {
  pricing: DeliveryPricingConfig;
  barangays: DingalanBarangay[];
  storeCategories: string[];
} {
  const defFee = Number(raw.defaultDeliveryFee);
  const padalaExtra = Number(raw.padalaExtraPercentPerKm);
  const pasabayDisc = Number(raw.pasabayDiscountPercent);
  const pasuyoBase = Number(raw.pasuyoBaseFee);
  const pasuyoExtra = Number(raw.pasuyoExtraPercentPerKm);

  const pricing: DeliveryPricingConfig = {
    defaultDeliveryFee:
      Number.isFinite(defFee) && defFee >= 0
        ? defFee
        : DEFAULT_DELIVERY_PRICING.defaultDeliveryFee,
    padalaExtraPercentPerKm:
      Number.isFinite(padalaExtra) && padalaExtra >= 0
        ? padalaExtra
        : DEFAULT_DELIVERY_PRICING.padalaExtraPercentPerKm,
    pasabayDiscountPercent:
      Number.isFinite(pasabayDisc) && pasabayDisc >= 0
        ? pasabayDisc
        : DEFAULT_DELIVERY_PRICING.pasabayDiscountPercent,
    pasuyoBaseFee:
      Number.isFinite(pasuyoBase) && pasuyoBase >= 0
        ? pasuyoBase
        : DEFAULT_DELIVERY_PRICING.pasuyoBaseFee,
    pasuyoExtraPercentPerKm:
      Number.isFinite(pasuyoExtra) && pasuyoExtra >= 0
        ? pasuyoExtra
        : DEFAULT_DELIVERY_PRICING.pasuyoExtraPercentPerKm,
    pasabayEnabled: raw.pasabayEnabled !== false,
    pasuyoEnabled: raw.pasuyoEnabled !== false,
  };

  let barangays = DingalanGeo.BARANGAYS;
  if (Array.isArray(raw.barangayPins) && raw.barangayPins.length > 0) {
    const parsed = raw.barangayPins
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const obj = item as Record<string, unknown>;
        const name = String(obj.name || '').trim();
        const lat = Number(obj.lat);
        const lng = Number(obj.lng);
        if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return { name, lat, lng };
      })
      .filter((x): x is DingalanBarangay => x !== null);
    if (parsed.length > 0) {
      barangays = parsed;
    }
  }

  const rawCats = Array.isArray(raw.storeCategories)
    ? raw.storeCategories.map((c) => String(c).trim()).filter(Boolean)
    : [];
  const storeCategories =
    rawCats.length > 0 ? Array.from(new Set(rawCats)) : DEFAULT_STORE_CATEGORIES;

  return { pricing, barangays, storeCategories };
}

export function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [unregisteredEmail, setUnregisteredEmail] = useState<string | null>(null);
  const [emailBanRecord, setEmailBanRecord] = useState<BanRecord | null>(null);

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [riders, setRiders] = useState<RiderProfile[]>([]);
  const [assignedRiderOrders, setAssignedRiderOrders] = useState<Order[]>([]);
  const [offeredRiderOrders, setOfferedRiderOrders] = useState<Order[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [voucherOffers, setVoucherOffers] = useState<VoucherOffer[]>([]);
  const [userVouchers, setUserVouchers] = useState<UserVoucher[]>([]);
  const [reports, setReports] = useState<ConductReport[]>([]);
  const [bans, setBans] = useState<BanRecord[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminAuditLog[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [activeTicketMessages, setActiveTicketMessages] = useState<
    SupportMessage[]
  >([]);
  const [dashboardBanners, setDashboardBanners] = useState<
    Partial<Record<BannerTargetKey, string>>
  >({});
  const [pricingConfig, setPricingConfig] = useState<DeliveryPricingConfig>(
    DEFAULT_DELIVERY_PRICING
  );
  const [barangayPins, setBarangayPins] = useState<DingalanBarangay[]>(
    DingalanGeo.BARANGAYS
  );
  const [storeCategories, setStoreCategories] = useState<string[]>(
    DEFAULT_STORE_CATEGORIES
  );
  const [liveStats, setLiveStats] = useState<LiveAppStats>(
    DEFAULT_LIVE_APP_STATS
  );
  const [claimedReferralCode, setClaimedReferralCode] = useState('');

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(
    () => getNotificationPermission()
  );
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const prevOrdersMapRef = useRef<
    Map<string, { status: OrderStatus; offeredRiderId: string }>
  >(new Map());
  const notifPrimedForUidRef = useRef<string | null>(null);
  const lastUnassignedDispatchRef = useRef<Map<string, number>>(new Map());
  const prevOnlineRiderCountRef = useRef<number>(0);
  const riderHealCheckedRef = useRef<string | null>(null);
  const referralBackfillCheckedRef = useRef<string | null>(null);
  const batchRebalanceInFlightRef = useRef<boolean>(false);

  if (fatalError) {
    throw fatalError;
  }

  const captureSnapshotError = (
    error: unknown,
    op: OperationType,
    path: string
  ) => {
    try {
      handleFirestoreError(error, op, path);
    } catch (wrapped) {
      setFatalError(wrapped as Error);
    }
  };

  useEffect(() => {
    void initDeviceNotifications();
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);

  // 1. Pre-auth public fetch & real-time stats: Landing hero banner, pricing config, barangay pins & live counters
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [bannerSnap, cfgSnap] = await Promise.all([
          getDoc(doc(db, 'banners', 'LANDING_HERO')),
          getDoc(doc(db, 'config', 'app')),
        ]);
        if (!active) return;
        if (bannerSnap.exists()) {
          const data = bannerSnap.data();
          if (typeof data.imageData === 'string') {
            setDashboardBanners((prev) => ({
              ...prev,
              LANDING_HERO: data.imageData,
            }));
          }
        }
        if (cfgSnap.exists()) {
          const parsed = parseAppConfigDoc(cfgSnap.data());
          setPricingConfig(parsed.pricing);
          setBarangayPins(parsed.barangays);
          setStoreCategories(parsed.storeCategories);
        }
      } catch {
        // Non-fatal pre-auth fetch
      }
    })();

    const unsubStats = onSnapshot(
      doc(db, 'stats', 'live'),
      (snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data();
        setLiveStats({
          openStoresCount: Math.max(0, Number(data.openStoresCount || 0)),
          activeRidersCount: Math.max(0, Number(data.activeRidersCount || 0)),
          totalOrdersCount: Math.max(0, Number(data.totalOrdersCount || 0)),
          adminOnline: Boolean(data.adminOnline),
          adminLastSeenMs: Number(data.adminLastSeenMs || 0),
        });
      },
      () => {
        // Non-fatal pre-auth stats listener
      }
    );

    return () => {
      active = false;
      unsubStats();
    };
  }, []);

  // 2. Firebase Auth State Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setCurrentUser(null);
        setProfileLoading(false);
        setUnregisteredEmail(null);
        setEmailBanRecord(null);
        setAllUsers([]);
        setStores([]);
        setProducts([]);
        setRiders([]);
        setOrders([]);
        setAssignedRiderOrders([]);
        setOfferedRiderOrders([]);
        setReviews([]);
        setVoucherOffers([]);
        setUserVouchers([]);
        setReports([]);
        setBans([]);
        setAdminLogs([]);
        setTickets([]);
        setActiveTicketMessages([]);
        setClaimedReferralCode('');
        setCart([]);
        setActiveTicketId(null);
        prevOrdersMapRef.current.clear();
        notifPrimedForUidRef.current = null;
        lastUnassignedDispatchRef.current.clear();
        riderHealCheckedRef.current = null;
        referralBackfillCheckedRef.current = null;
      }
    });
    return unsub;
  }, []);

  // 3. Subscribe to Current User Profile & Email Ban status
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uidVal = firebaseUser.uid;
    const emailVal = firebaseUser.email || '';
    setProfileLoading(true);

    if (emailVal.includes('@')) {
      const banId = DingalanGeo.banKeyForEmail(emailVal);
      getDoc(doc(db, 'bans', banId))
        .then((snap) => {
          if (snap.exists()) {
            setEmailBanRecord(mapBanDoc(snap.data(), snap.id));
          } else {
            setEmailBanRecord(null);
          }
        })
        .catch(() => {
          // ignore if unavailable
        });
    }

    const userPath = `users/${uidVal}`;
    const unsub = onSnapshot(
      doc(db, 'users', uidVal),
      (snap) => {
        if (snap.exists()) {
          setCurrentUser(mapUserDoc(snap.data(), snap.id));
          setUnregisteredEmail(null);
        } else {
          setCurrentUser(null);
        }
        setProfileLoading(false);
      },
      (err) => {
        setProfileLoading(false);
        captureSnapshotError(err, OperationType.GET, userPath);
      }
    );

    return unsub;
  }, [authReady, firebaseUser]);

  const isAdmin = Boolean(
    currentUser &&
      (currentUser.registeredRole === DashboardRole.ADMIN ||
        isBootstrapAdminEmail(currentUser.email))
  );

  // 4. Role-Scoped Real-Time Firestore Listeners
  const currentUid = currentUser?.userId ?? null;
  const currentRole = currentUser?.registeredRole ?? null;
  const currentApproval = currentUser?.approvalStatus ?? null;

  useEffect(() => {
    if (!authReady || !firebaseUser || !currentUid || !currentRole) return;
    const unsubs: (() => void)[] = [];

    const bannerKeys: BannerTargetKey[] = isAdmin
      ? [
          'LANDING_HERO',
          DashboardRole.CUSTOMER,
          DashboardRole.MERCHANT,
          DashboardRole.RIDER,
          DashboardRole.ADMIN,
        ]
      : [currentRole as BannerTargetKey];
    bannerKeys.forEach((bKey) => {
      unsubs.push(
        onSnapshot(
          doc(db, 'banners', bKey),
          (snap) => {
            setDashboardBanners((prev) => {
              const next = { ...prev };
              if (snap.exists() && typeof snap.data().imageData === 'string') {
                next[bKey] = snap.data().imageData;
              } else {
                delete next[bKey];
              }
              return next;
            });
          },
          (err) =>
            captureSnapshotError(err, OperationType.GET, `banners/${bKey}`)
        )
      );
    });

    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'app'),
        (snap) => {
          if (snap.exists()) {
            const parsed = parseAppConfigDoc(snap.data());
            setPricingConfig(parsed.pricing);
            setBarangayPins(parsed.barangays);
            setStoreCategories(parsed.storeCategories);
          }
        },
        (err) => captureSnapshotError(err, OperationType.GET, 'config/app')
      )
    );

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) =>
            setAllUsers(snap.docs.map((d) => mapUserDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'users')
        ),
        onSnapshot(
          query(collection(db, 'stores'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) =>
            setStores(snap.docs.map((d) => mapStoreDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'stores')
        ),
        onSnapshot(
          query(
            collection(db, 'products'),
            orderBy('createdAt', 'desc'),
            limit(400)
          ),
          (snap) =>
            setProducts(snap.docs.map((d) => mapProductDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'products')
        ),
        onSnapshot(
          query(collection(db, 'riders'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) =>
            setRiders(snap.docs.map((d) => mapRiderDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'riders')
        ),
        onSnapshot(
          query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) =>
            setOrders(snap.docs.map((d) => mapOrderDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'orders')
        ),
        onSnapshot(
          query(
            collection(db, 'reviews'),
            orderBy('createdAt', 'desc'),
            limit(200)
          ),
          (snap) =>
            setReviews(snap.docs.map((d) => mapReviewDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'reviews')
        ),
        onSnapshot(
          query(
            collection(db, 'voucherOffers'),
            orderBy('createdAt', 'desc'),
            limit(50)
          ),
          (snap) =>
            setVoucherOffers(
              snap.docs.map((d) => mapVoucherOfferDoc(d.data(), d.id))
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'voucherOffers')
        ),
        onSnapshot(
          query(
            collection(db, 'reports'),
            orderBy('createdAt', 'desc'),
            limit(200)
          ),
          (snap) =>
            setReports(snap.docs.map((d) => mapReportDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'reports')
        ),
        onSnapshot(
          query(collection(db, 'bans'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => setBans(snap.docs.map((d) => mapBanDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'bans')
        ),
        onSnapshot(
          query(
            collection(db, 'tickets'),
            orderBy('updatedAt', 'desc'),
            limit(150)
          ),
          (snap) =>
            setTickets(snap.docs.map((d) => mapTicketDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'tickets')
        ),
        onSnapshot(
          query(
            collection(db, 'adminLogs'),
            orderBy('createdAt', 'desc'),
            limit(100)
          ),
          (snap) =>
            setAdminLogs(snap.docs.map((d) => mapAdminLogDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'adminLogs')
        )
      );
    } else if (currentRole === DashboardRole.CUSTOMER) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'stores'), where('approved', '==', true), limit(100)),
          (snap) =>
            setStores(
              snap.docs
                .map((d) => mapStoreDoc(d.data(), d.id))
                .sort((a, b) => b.createdAt - a.createdAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'stores')
        ),
        onSnapshot(
          query(
            collection(db, 'products'),
            where('price', '>=', 0),
            limit(300)
          ),
          (snap) =>
            setProducts(
              snap.docs
                .map((d) => mapProductDoc(d.data(), d.id))
                .sort((a, b) => b.createdAt - a.createdAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'products')
        ),
        onSnapshot(
          query(
            collection(db, 'riders'),
            where('online', '==', true),
            limit(100)
          ),
          (snap) =>
            setRiders(snap.docs.map((d) => mapRiderDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'riders')
        ),
        onSnapshot(
          query(
            collection(db, 'orders'),
            where('customerId', '==', currentUid),
            limit(100)
          ),
          (snap) =>
            setOrders(
              snap.docs
                .map((d) => mapOrderDoc(d.data(), d.id))
                .sort((a, b) => b.createdAt - a.createdAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'orders')
        ),
        onSnapshot(
          query(
            collection(db, 'reviews'),
            where('foodRating', '>=', 1),
            limit(200)
          ),
          (snap) =>
            setReviews(
              snap.docs
                .map((d) => mapReviewDoc(d.data(), d.id))
                .sort((a, b) => b.createdAt - a.createdAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'reviews')
        ),
        onSnapshot(
          query(
            collection(db, 'voucherOffers'),
            where('pointsCost', '>', 0),
            limit(50)
          ),
          (snap) =>
            setVoucherOffers(
              snap.docs
                .map((d) => mapVoucherOfferDoc(d.data(), d.id))
                .sort((a, b) => a.pointsCost - b.pointsCost)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'voucherOffers')
        ),
        onSnapshot(
          query(
            collection(db, 'userVouchers'),
            where('userId', '==', currentUid),
            limit(50)
          ),
          (snap) =>
            setUserVouchers(
              snap.docs
                .map((d) => mapUserVoucherDoc(d.data(), d.id))
                .sort((a, b) => b.createdAt - a.createdAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'userVouchers')
        ),
        onSnapshot(
          query(
            collection(db, 'tickets'),
            where('userId', '==', currentUid),
            limit(50)
          ),
          (snap) =>
            setTickets(
              snap.docs
                .map((d) => mapTicketDoc(d.data(), d.id))
                .sort((a, b) => b.updatedAt - a.updatedAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'tickets')
        )
      );
    } else if (currentRole === DashboardRole.MERCHANT) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'stores'),
            where('ownerId', '==', currentUid),
            limit(10)
          ),
          (snap) =>
            setStores(snap.docs.map((d) => mapStoreDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'stores')
        ),
        onSnapshot(
          query(
            collection(db, 'products'),
            where('ownerId', '==', currentUid),
            limit(200)
          ),
          (snap) =>
            setProducts(
              snap.docs
                .map((d) => mapProductDoc(d.data(), d.id))
                .sort((a, b) => b.createdAt - a.createdAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'products')
        ),
        onSnapshot(
          query(
            collection(db, 'riders'),
            where('online', '==', true),
            limit(100)
          ),
          (snap) =>
            setRiders(snap.docs.map((d) => mapRiderDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'riders')
        ),
        onSnapshot(
          query(
            collection(db, 'orders'),
            where('storeOwnerId', '==', currentUid),
            limit(100)
          ),
          (snap) =>
            setOrders(
              snap.docs
                .map((d) => mapOrderDoc(d.data(), d.id))
                .sort((a, b) => b.createdAt - a.createdAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'orders')
        ),
        onSnapshot(
          query(
            collection(db, 'reviews'),
            where('foodRating', '>=', 1),
            limit(200)
          ),
          (snap) =>
            setReviews(
              snap.docs
                .map((d) => mapReviewDoc(d.data(), d.id))
                .sort((a, b) => b.createdAt - a.createdAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'reviews')
        ),
        onSnapshot(
          query(
            collection(db, 'tickets'),
            where('userId', '==', currentUid),
            limit(50)
          ),
          (snap) =>
            setTickets(
              snap.docs
                .map((d) => mapTicketDoc(d.data(), d.id))
                .sort((a, b) => b.updatedAt - a.updatedAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'tickets')
        )
      );
    } else if (currentRole === DashboardRole.RIDER) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'riders'),
            where('userId', '==', currentUid),
            limit(5)
          ),
          (snap) =>
            setRiders(snap.docs.map((d) => mapRiderDoc(d.data(), d.id))),
          (err) => captureSnapshotError(err, OperationType.LIST, 'riders')
        ),
        onSnapshot(
          query(
            collection(db, 'orders'),
            where('riderId', '==', currentUid),
            limit(100)
          ),
          (snap) =>
            setAssignedRiderOrders(
              snap.docs
                .map((d) => mapOrderDoc(d.data(), d.id))
                .sort((a, b) => b.createdAt - a.createdAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'orders')
        ),
        onSnapshot(
          query(
            collection(db, 'tickets'),
            where('userId', '==', currentUid),
            limit(50)
          ),
          (snap) =>
            setTickets(
              snap.docs
                .map((d) => mapTicketDoc(d.data(), d.id))
                .sort((a, b) => b.updatedAt - a.updatedAt)
            ),
          (err) => captureSnapshotError(err, OperationType.LIST, 'tickets')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser, currentUid, currentRole, isAdmin]);

  // Approved Rider listener for sequentially offered jobs (no grabbing / agawan)
  const riderProfileExists = riders.some((r) => r.userId === currentUid);
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !currentUid ||
      currentRole !== DashboardRole.RIDER ||
      currentApproval !== ApprovalStatus.APPROVED ||
      !riderProfileExists
    ) {
      setOfferedRiderOrders([]);
      return;
    }

    const unsub = onSnapshot(
      query(
        collection(db, 'orders'),
        where('offeredRiderId', '==', currentUid),
        limit(30)
      ),
      (snap) => {
        setOfferedRiderOrders(
          snap.docs
            .map((d) => mapOrderDoc(d.data(), d.id))
            .filter(
              (o) =>
                !o.riderId &&
                (o.status === OrderStatus.PREPARING ||
                  o.status === OrderStatus.READY_FOR_PICKUP ||
                  (o.deliveryMethod === 'PASABAY' &&
                    Boolean(o.pasabayBatchStaged) &&
                    (o.status === OrderStatus.PLACED ||
                      o.status === OrderStatus.ACCEPTED_CALL_PENDING)))
            )
            .sort((a, b) => b.createdAt - a.createdAt)
        );
      },
      (err) => captureSnapshotError(err, OperationType.LIST, 'orders')
    );

    return unsub;
  }, [
    authReady,
    firebaseUser,
    currentUid,
    currentRole,
    currentApproval,
    riderProfileExists,
  ]);

  // Active Ticket Messages Subcollection Listener
  useEffect(() => {
    if (!authReady || !firebaseUser || !activeTicketId) {
      setActiveTicketMessages([]);
      return;
    }
    const msgPath = `tickets/${activeTicketId}/messages`;
    const unsub = onSnapshot(
      query(collection(db, msgPath), orderBy('createdAt', 'asc'), limit(100)),
      (snap) => {
        setActiveTicketMessages(
          snap.docs.map((d) => mapTicketMessageDoc(d.data(), d.id))
        );
      },
      (err) => captureSnapshotError(err, OperationType.LIST, msgPath)
    );
    return unsub;
  }, [authReady, firebaseUser, activeTicketId]);

  // Approved Rider Self-Heal: create missing riders/{uid} profile if approved Rider lacks one
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !currentUser ||
      currentUser.registeredRole !== DashboardRole.RIDER ||
      currentUser.approvalStatus !== ApprovalStatus.APPROVED
    ) {
      return;
    }
    if (riderHealCheckedRef.current === currentUser.userId) return;
    riderHealCheckedRef.current = currentUser.userId;

    (async () => {
      try {
        const riderRef = doc(db, 'riders', currentUser.userId);
        const snap = await getDoc(riderRef);
        if (!snap.exists()) {
          const hasPin = DingalanGeo.isInsideDingalan(
            currentUser.pinLat,
            currentUser.pinLng
          );
          const bLat = hasPin ? currentUser.pinLat : DingalanGeo.CENTER_LAT;
          const bLng = hasPin ? currentUser.pinLng : DingalanGeo.CENTER_LNG;
          await setDoc(riderRef, {
            id: currentUser.userId,
            userId: currentUser.userId,
            riderName: currentUser.displayName || 'Ka-Rider',
            vehicleType: 'Motorcycle',
            plateOrTag: 'Dingalan Rider',
            barangay: currentUser.barangay || 'Brgy. Poblacion (Town Proper)',
            baseLat: bLat,
            baseLng: bLng,
            online: true,
            currentLat: bLat,
            currentLng: bLng,
            completedDeliveries: 0,
            totalEarnings: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn('Rider profile self-heal skipped:', err);
      }
    })();
  }, [authReady, firebaseUser, currentUser]);

  // Customer Referral Backfill + One-Time Referral Claim Hydration
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !currentUser ||
      currentUser.registeredRole !== DashboardRole.CUSTOMER
    ) {
      return;
    }
    if (referralBackfillCheckedRef.current === currentUser.userId) return;
    referralBackfillCheckedRef.current = currentUser.userId;

    (async () => {
      try {
        const claimSnap = await getDoc(
          doc(db, 'referralClaims', currentUser.userId)
        );
        if (claimSnap.exists()) {
          setClaimedReferralCode(String(claimSnap.data().referralCode || ''));
        } else {
          setClaimedReferralCode(currentUser.referredByCode || '');
        }
      } catch {
        setClaimedReferralCode(currentUser.referredByCode || '');
      }

      if (!currentUser.referralCode) {
        try {
          let code = generateBaseReferralCode(
            currentUser.displayName || 'KaPabili'
          );
          const check = await getDoc(doc(db, 'referrals', code.toLowerCase()));
          if (check.exists()) {
            code = createUniqueReferralCode(
              currentUser.displayName || 'KaPabili',
              currentUser.userId,
              true
            );
          }
          const batch = writeBatch(db);
          batch.update(doc(db, 'users', currentUser.userId), {
            referralCode: code,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'referrals', code.toLowerCase()), {
            code,
            ownerId: currentUser.userId,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          console.warn('Customer referral backfill skipped:', err);
        }
      }
    })();
  }, [authReady, firebaseUser, currentUser]);

  // Admin Real-Time Aggregate Sync + Online Presence Heartbeat -> stats/live
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin) return;
    const syncLiveStats = async () => {
      try {
        const openStoresCount = stores.filter(
          (s) => s.approved && s.openStatus
        ).length;
        const activeRidersCount = riders.filter((r) => r.online).length;
        const totalOrdersCount = orders.length;
        await setDoc(doc(db, 'stats', 'live'), {
          openStoresCount,
          activeRidersCount,
          totalOrdersCount,
          adminOnline: true,
          adminLastSeenMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal stats sync
      }
    };

    const syncTimer = window.setTimeout(() => {
      void syncLiveStats();
    }, 350);
    const heartbeat = window.setInterval(() => {
      void syncLiveStats();
    }, 45000);

    return () => {
      window.clearTimeout(syncTimer);
      window.clearInterval(heartbeat);
    };
  }, [authReady, firebaseUser, isAdmin, stores, riders, orders]);

  const bumpLiveStatDelta = useCallback(
    async (
      field: 'openStoresCount' | 'activeRidersCount' | 'totalOrdersCount',
      delta: 1 | -1
    ) => {
      try {
        const statsRef = doc(db, 'stats', 'live');
        const snap = await getDoc(statsRef);
        if (!snap.exists()) {
          await setDoc(statsRef, {
            openStoresCount: field === 'openStoresCount' && delta > 0 ? 1 : 0,
            activeRidersCount:
              field === 'activeRidersCount' && delta > 0 ? 1 : 0,
            totalOrdersCount: field === 'totalOrdersCount' && delta > 0 ? 1 : 0,
            adminOnline: false,
            adminLastSeenMs: 0,
            updatedAt: serverTimestamp(),
          });
          return;
        }
        const currentVal = Number(snap.data()?.[field] ?? 0);
        if (delta < 0 && currentVal <= 0) return;
        await updateDoc(statsRef, {
          [field]: increment(delta),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal aggregate update
      }
    },
    []
  );

  // Sequential Rider Dispatch Helper (Single-order for Padala/Pasuyo, 1-Rider Atomic Batch for Pasabay)
  const offerOrderToNextRider = useCallback(
    async (
      order: Order,
      extraExcludedIds: string[] = [],
      resetCycleIfEmpty = true
    ): Promise<boolean> => {
      const store = stores.find((s) => s.id === order.storeId);
      if (store && !store.approved) return false;

      const isPasabayBatch =
        order.deliveryMethod === 'PASABAY' && Boolean(order.batchGroupKey);
      const batchTargets = isPasabayBatch
        ? orders.filter(
            (o) =>
              o.storeOwnerId === order.storeOwnerId &&
              o.deliveryMethod === 'PASABAY' &&
              o.batchGroupKey === order.batchGroupKey &&
              !o.riderId &&
              (o.pasabayBatchStaged
                ? o.status !== OrderStatus.DELIVERED &&
                  o.status !== OrderStatus.CANCELLED
                : o.status === OrderStatus.PREPARING ||
                  o.status === OrderStatus.READY_FOR_PICKUP)
          )
        : [];
      const targetOrders =
        batchTargets.length > 0
          ? batchTargets.some((o) => o.id === order.id)
            ? batchTargets
            : [order, ...batchTargets]
          : [order];

      const excluded = Array.from(
        new Set([
          ...targetOrders.flatMap((o) => o.declinedRiderIds ?? []),
          ...extraExcludedIds,
        ])
      ).slice(-40);

      let ranked = rankDispatchRiders({
        order,
        riders,
        reviews,
        activeOrders: orders,
        excludedRiderIds: excluded,
      });
      let nextExcluded = excluded;

      if (ranked.length === 0 && resetCycleIfEmpty) {
        ranked = rankDispatchRiders({
          order: { ...order, declinedRiderIds: [] },
          riders,
          reviews,
          activeOrders: orders,
          excludedRiderIds: [],
        });
        if (ranked.length > 0) {
          nextExcluded = [];
        }
      }

      if (ranked.length === 0) {
        const toClear = targetOrders.filter((o) => Boolean(o.offeredRiderId));
        if (toClear.length > 0) {
          try {
            const batch = writeBatch(db);
            toClear.forEach((o) => {
              batch.update(doc(db, 'orders', o.id), {
                offeredRiderId: '',
                offerExpiresAt: 0,
                declinedRiderIds: nextExcluded,
                trackingNote: 'Searching for available rider in Dingalan...',
                updatedAt: serverTimestamp(),
              });
            });
            await batch.commit();
          } catch (err) {
            console.warn('Dispatch clear failed:', err);
            showToast('Could not clear expired rider offer. Check connection.');
          }
        }
        return false;
      }

      const nextRider = ranked[0];
      const expiresAt = Date.now() + RIDER_OFFER_TIMEOUT_MS;
      const queueIds = ranked.map((r) => r.riderId);
      const noteText =
        isPasabayBatch && targetOrders.length > 1
          ? `Pasabay Batch (${targetOrders.length} orders) offered to 1 rider: ${nextRider.riderName} (${nextRider.distanceKm.toFixed(1)} km away)...`
          : `Offering pickup to ${nextRider.riderName} (${nextRider.distanceKm.toFixed(1)} km away)...`;

      try {
        const batch = writeBatch(db);
        targetOrders.forEach((o) => {
          batch.update(doc(db, 'orders', o.id), {
            offeredRiderId: nextRider.riderId,
            offerExpiresAt: expiresAt,
            dispatchQueue: queueIds,
            declinedRiderIds: nextExcluded,
            trackingNote: noteText,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        return true;
      } catch (err) {
        console.warn('Dispatch update failed:', err);
        const msg = err instanceof Error ? err.message : String(err);
        showToast(
          `Could not offer order to rider (${msg.includes('permission') ? 'permission denied' : 'network error'}).`
        );
        return false;
      }
    },
    [stores, riders, reviews, orders, showToast]
  );

  // Auto-rotate expired/offline rider offers & retry unassigned orders while Merchant dashboard is open
  useEffect(() => {
    if (
      !currentUid ||
      currentRole !== DashboardRole.MERCHANT ||
      currentApproval !== ApprovalStatus.APPROVED
    ) {
      return;
    }

    const onlineCount = riders.filter((r) => r.online).length;
    if (onlineCount > prevOnlineRiderCountRef.current) {
      lastUnassignedDispatchRef.current.clear();
    }
    prevOnlineRiderCountRef.current = onlineCount;

    const runDispatchScan = () => {
      const nowMs = Date.now();
      const handledBatchKeys = new Set<string>();
      const onlineRiderIds = new Set(
        riders.filter((r) => r.online).map((r) => r.userId)
      );

      const isDispatchableOrder = (o: Order) =>
        !o.riderId &&
        (o.status === OrderStatus.PREPARING ||
          o.status === OrderStatus.READY_FOR_PICKUP ||
          (o.deliveryMethod === 'PASABAY' &&
            Boolean(o.pasabayBatchStaged) &&
            (o.status === OrderStatus.PLACED ||
              o.status === OrderStatus.ACCEPTED_CALL_PENDING)));

      const needsRotation = orders.filter((o) => {
        if (o.storeOwnerId !== currentUid || !isDispatchableOrder(o)) {
          return false;
        }
        if (!o.offeredRiderId) return false;
        const expired = Boolean(o.offerExpiresAt && o.offerExpiresAt <= nowMs);
        const offeredWentOffline =
          onlineRiderIds.size > 0 && !onlineRiderIds.has(o.offeredRiderId);
        return expired || offeredWentOffline;
      });
      for (const ord of needsRotation) {
        const dedupeKey =
          ord.deliveryMethod === 'PASABAY' && ord.batchGroupKey
            ? `batch:${ord.batchGroupKey}`
            : ord.id;
        if (handledBatchKeys.has(dedupeKey)) continue;
        handledBatchKeys.add(dedupeKey);
        void offerOrderToNextRider(ord, [ord.offeredRiderId!], true);
      }

      if (onlineRiderIds.size > 0) {
        const unassigned = orders.filter(
          (o) =>
            o.storeOwnerId === currentUid &&
            isDispatchableOrder(o) &&
            !o.offeredRiderId
        );
        for (const ord of unassigned) {
          const dedupeKey =
            ord.deliveryMethod === 'PASABAY' && ord.batchGroupKey
              ? `batch:${ord.batchGroupKey}`
              : ord.id;
          if (handledBatchKeys.has(dedupeKey)) continue;
          const lastTry = lastUnassignedDispatchRef.current.get(dedupeKey) ?? 0;
          if (nowMs - lastTry >= 3000) {
            handledBatchKeys.add(dedupeKey);
            lastUnassignedDispatchRef.current.set(dedupeKey, nowMs);
            void offerOrderToNextRider(ord, [], true);
          }
        }
      }
    };

    runDispatchScan();
    const timer = window.setInterval(runDispatchScan, 4000);
    return () => window.clearInterval(timer);
  }, [
    currentUid,
    currentRole,
    currentApproval,
    orders,
    riders,
    offerOrderToNextRider,
  ]);

  // Automatic FIFO Batch Order Backfill for Merchant:
  // If any order in "Ibona" is cancelled (even by customer), move the earliest
  // waiting order from "Ibona 2" up into "Ibona" (max 5 per basket).
  useEffect(() => {
    if (
      !currentUid ||
      currentRole !== DashboardRole.MERCHANT ||
      currentApproval !== ApprovalStatus.APPROVED ||
      batchRebalanceInFlightRef.current
    ) {
      return;
    }
    const ownedStoreIds = Array.from(
      new Set(
        stores
          .filter((s) => s.ownerId === currentUid && s.approved)
          .map((s) => s.id)
      )
    );
    if (ownedStoreIds.length === 0) return;

    const allUpdates = ownedStoreIds.flatMap((storeId) =>
      computeFifoBatchRebalance(storeId, orders)
    );
    if (allUpdates.length === 0) return;

    batchRebalanceInFlightRef.current = true;
    const batch = writeBatch(db);
    for (const upd of allUpdates) {
      batch.update(doc(db, 'orders', upd.orderId), {
        batchRouteName: upd.batchRouteName,
        batchGroupKey: upd.batchGroupKey,
        trackingNote: `Moved up (FIFO) to Pasabay Batch Order (${upd.batchRouteName}).`,
        updatedAt: serverTimestamp(),
      });
    }
    batch
      .commit()
      .then(() => {
        showToast(
          `Batch updated (FIFO): ${allUpdates.length} order moved up to fill an open slot.`
        );
      })
      .catch((err) => {
        console.warn('Batch FIFO backfill skipped:', err);
      })
      .finally(() => {
        batchRebalanceInFlightRef.current = false;
      });
  }, [currentUid, currentRole, currentApproval, stores, orders]);

  // Real-Time Mobile/Device Notification Watcher
  // Rules:
  // - Customer places order -> Notify Merchant
  // - Merchant accepts or declines -> Notify Customer
  // - Waiting for rider (READY_FOR_PICKUP) / Rider offer -> Notify Customer & Rider
  // - ON_THE_WAY -> Notify Customer
  // - PICKED_UP -> NO notification
  // - DELIVERED -> NO notification
  useEffect(() => {
    if (!currentUid || !currentRole) return;
    const watchedList =
      currentRole === DashboardRole.RIDER
        ? [...assignedRiderOrders, ...offeredRiderOrders]
        : orders;

    if (notifPrimedForUidRef.current !== currentUid) {
      const initialMap = new Map<
        string,
        { status: OrderStatus; offeredRiderId: string }
      >();
      watchedList.forEach((o) =>
        initialMap.set(o.id, {
          status: o.status,
          offeredRiderId: o.offeredRiderId || '',
        })
      );
      prevOrdersMapRef.current = initialMap;
      notifPrimedForUidRef.current = currentUid;
      return;
    }

    const prevMap = prevOrdersMapRef.current;
    const nextMap = new Map<
      string,
      { status: OrderStatus; offeredRiderId: string }
    >();

    for (const order of watchedList) {
      const currOffered = order.offeredRiderId || '';
      nextMap.set(order.id, {
        status: order.status,
        offeredRiderId: currOffered,
      });
      const prev = prevMap.get(order.id);

      // 1. MERCHANT notifications
      if (currentRole === DashboardRole.MERCHANT && !prev) {
        if (order.status === OrderStatus.PLACED) {
          void sendDeviceNotification({
            title: 'Bagong Order sa Pabili Po!',
            body: `${order.customerName} ordered ${order.itemsSummary} (${order.deliveryMethod || 'PADALA'}).`,
            tag: `merch_new_${order.id}`,
            onFallbackToast: showToast,
          });
        }
      }

      // 2. CUSTOMER notifications (NEVER on PICKED_UP or DELIVERED)
      if (currentRole === DashboardRole.CUSTOMER && prev) {
        if (prev.status !== order.status) {
          if (order.status === OrderStatus.ACCEPTED_CALL_PENDING) {
            void sendDeviceNotification({
              title: `${order.storeName} Accepted Your Order!`,
              body: 'Pakisagot ang tawag ng tindahan para ma-confirm ang iyong order.',
              tag: `cust_accept_${order.id}`,
              onFallbackToast: showToast,
            });
          } else if (order.status === OrderStatus.CANCELLED) {
            void sendDeviceNotification({
              title: `Order Declined / Cancelled (${order.storeName})`,
              body:
                order.trackingNote ||
                'Your order was declined by the merchant.',
              tag: `cust_cancel_${order.id}`,
              onFallbackToast: showToast,
            });
          } else if (order.status === OrderStatus.READY_FOR_PICKUP) {
            void sendDeviceNotification({
              title: 'Waiting for Rider Pickup',
              body: `Handa na ang order mo sa ${order.storeName} at naghahanap/naghihintay ng rider.`,
              tag: `cust_ready_${order.id}`,
              onFallbackToast: showToast,
            });
          } else if (order.status === OrderStatus.ON_THE_WAY) {
            void sendDeviceNotification({
              title: 'On The Way na ang Rider!',
              body: `${order.riderName || 'Your rider'} is heading to your Dingalan address.`,
              tag: `cust_otw_${order.id}`,
              onFallbackToast: showToast,
            });
          }
          // Explicitly NO notification for PICKED_UP and DELIVERED
        }
      }

      // 3. RIDER notifications (offers & ready for pickup; NO notification on PICKED_UP or DELIVERED)
      if (currentRole === DashboardRole.RIDER) {
        const newlyOfferedToMe =
          currOffered === currentUid &&
          (!prev || prev.offeredRiderId !== currentUid);
        const becameReadyForAssigned =
          order.riderId === currentUid &&
          prev &&
          prev.status !== OrderStatus.READY_FOR_PICKUP &&
          order.status === OrderStatus.READY_FOR_PICKUP;

        if (newlyOfferedToMe) {
          const totalFee =
            order.deliveryFee + (order.merchantDeliverySubsidy ?? 0);
          void sendDeviceNotification({
            title: `Delivery Offer: ${order.storeName}`,
            body: `${order.deliveryMethod || 'PADALA'} to ${order.deliveryAddress} • Fee ₱${totalFee.toFixed(0)}`,
            tag: `rider_offer_${order.id}`,
            onFallbackToast: showToast,
          });
        } else if (becameReadyForAssigned) {
          void sendDeviceNotification({
            title: `Ready for Pickup at ${order.storeName}`,
            body: `Order ni ${order.customerName} ay handa na para i-pick up.`,
            tag: `rider_ready_${order.id}`,
            onFallbackToast: showToast,
          });
        }
      }
    }

    prevOrdersMapRef.current = nextMap;
  }, [
    currentUid,
    currentRole,
    orders,
    assignedRiderOrders,
    offeredRiderOrders,
    showToast,
  ]);

  // Compute live store ratings from reviews
  const storesWithLiveRatings = useMemo(() => {
    return stores.map((store) => {
      const storeReviews = reviews.filter((r) => r.storeId === store.id);
      if (storeReviews.length === 0) {
        return { ...store, ratingAvg: 0, ratingCount: 0 };
      }
      const total = storeReviews.reduce((acc, r) => acc + r.foodRating, 0);
      return {
        ...store,
        ratingAvg: total / storeReviews.length,
        ratingCount: storeReviews.length,
      };
    });
  }, [stores, reviews]);

  const activeBan = useMemo(() => {
    if (emailBanRecord) return emailBanRecord;
    if (!currentUser) return null;
    return findBanForContact(bans, currentUser.email, currentUser.phone);
  }, [emailBanRecord, currentUser, bans]);

  const requireApprovedForAction = (): boolean => {
    if (isAdmin) return true;
    if (!currentUser) return false;
    if (currentUser.approvalStatus === ApprovalStatus.APPROVED) return true;
    const msg =
      currentUser.approvalStatus === ApprovalStatus.REJECTED
        ? 'Your registration was declined by Admin. Processes are locked.'
        : currentUser.approvalStatus === ApprovalStatus.BANNED
        ? 'Your account is banned.'
        : 'Waiting for Admin approval before you can perform this process.';
    showToast(msg);
    return false;
  };

  const formatGoogleAuthError = (err: unknown, context: 'register' | 'login'): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    const msg = err instanceof Error ? err.message : String(err || '');
    const combined = `${code} ${msg}`;
    if (
      combined.includes('popup-closed-by-user') ||
      combined.includes('popup-interrupted') ||
      combined.includes('cancelled-popup-request')
    ) {
      return context === 'register'
        ? 'Sarado o na-interrupt ang Google Sign-In window. Paki-ulitin para ma-verify ang account.'
        : 'Sarado o na-interrupt ang Google Sign-In window. Pakisubukan muli.';
    }
    if (combined.includes('unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return `Hindi pa naka-authorize ang app domain (${host}) sa Firebase Authentication Authorized Domains. Kailangang idagdag ito sa Firebase Console ng project owner.`;
    }
    if (combined.includes('popup-blocked')) {
      return 'Na-block ng browser ang Google Sign-In popup. I-allow ang popups para sa site na ito at subukan muli.';
    }
    if (combined.includes('operation-not-allowed')) {
      return 'Hindi naka-enable ang Google Sign-In sa Firebase Authentication ng project.';
    }
    if (combined.includes('network-request-failed')) {
      return 'Nagkaproblema sa koneksyon papunta sa Google/Firebase. Pakisubukan muli.';
    }
    return context === 'register'
      ? `Hindi natapos ang Google Sign-In (${code || msg || 'unknown error'}). Pakisubukan muli.`
      : `Hindi nakapag-sign in gamit ang Google (${code || msg || 'unknown error'}). Pakisubukan muli.`;
  };

  // --- Auth & Registration (with unique <FirstName>Pabili code & +0.25 Referral Bonus) ---
  const handleSubmitRegistration = async (
    draft: PendingRegistrationDraft
  ): Promise<string | null> => {
    let fbUser = auth.currentUser;
    if (!fbUser) {
      try {
        const cred = await signInWithGooglePopup();
        fbUser = cred.user;
      } catch (err) {
        return formatGoogleAuthError(err, 'register');
      }
    }

    const verifiedEmail = fbUser.email || draft.email.trim();
    const cleanEmail = DingalanGeo.normalizeEmail(verifiedEmail);

    const banId = DingalanGeo.banKeyForEmail(cleanEmail);
    try {
      const banSnap = await getDoc(doc(db, 'bans', banId));
      if (banSnap.exists()) {
        const banData = mapBanDoc(banSnap.data(), banSnap.id);
        setEmailBanRecord(banData);
        return `Banned contact (${banData.banType}): ${banData.reason}`;
      }
    } catch {
      // proceed
    }

    const userPath = `users/${fbUser.uid}`;
    let existingSnap;
    try {
      existingSnap = await getDoc(doc(db, 'users', fbUser.uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }

    if (existingSnap && existingSnap.exists()) {
      const existingProfile = mapUserDoc(existingSnap.data(), existingSnap.id);
      if (existingProfile.approvalStatus === ApprovalStatus.BANNED) {
        return `This account is banned: ${existingProfile.rejectionOrBanReason}`;
      }
      setCurrentUser(existingProfile);
      setUnregisteredEmail(null);
      return null;
    }

    // Generate unique "<FirstName>Pabili" referral code
    let myReferralCode = generateBaseReferralCode(draft.name);
    const baseCodeKey = myReferralCode.toLowerCase();
    try {
      const refSnap = await getDoc(doc(db, 'referrals', baseCodeKey));
      if (refSnap.exists()) {
        myReferralCode = createUniqueReferralCode(draft.name, fbUser.uid, true);
      }
    } catch {
      myReferralCode = createUniqueReferralCode(draft.name, fbUser.uid, true);
    }
    const myReferralKey = myReferralCode.toLowerCase();

    // Optional referral code validation (case-insensitive)
    let referredByCode = '';
    let referredByUserId = '';
    const rawRefInput = (draft.referralCode || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '');
    if (rawRefInput.length >= 4) {
      try {
        const refLookup = await getDoc(
          doc(db, 'referrals', rawRefInput.toLowerCase())
        );
        if (refLookup.exists()) {
          const rData = refLookup.data();
          const ownerId = String(rData.ownerId || '');
          if (ownerId && ownerId !== fbUser.uid) {
            referredByCode = String(rData.code || rawRefInput);
            referredByUserId = ownerId;
          }
        }
      } catch {
        // Proceed without failing registration if referral code doesn't match
      }
    }

    const profile = buildRegistrationProfile(
      fbUser.uid,
      { ...draft, email: verifiedEmail },
      myReferralCode,
      referredByCode,
      referredByUserId
    );

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', fbUser.uid), {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'referrals', myReferralKey), {
        code: myReferralCode,
        ownerId: fbUser.uid,
        createdAt: serverTimestamp(),
      });
      if (referredByUserId) {
        batch.set(doc(db, 'referralClaims', fbUser.uid), {
          claimantId: fbUser.uid,
          referrerId: referredByUserId,
          referralCode: referredByCode,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', referredByUserId), {
          referralPoints: increment(0.25),
          referralCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      if (referredByUserId) {
        try {
          const fallbackProfile = {
            ...profile,
            referredByCode: '',
            referredByUserId: '',
          };
          const fallbackBatch = writeBatch(db);
          fallbackBatch.set(doc(db, 'users', fbUser.uid), {
            ...fallbackProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          fallbackBatch.set(doc(db, 'referrals', myReferralKey), {
            code: myReferralCode,
            ownerId: fbUser.uid,
            createdAt: serverTimestamp(),
          });
          await fallbackBatch.commit();
          referredByUserId = '';
        } catch (fallbackErr) {
          handleFirestoreError(fallbackErr, OperationType.CREATE, userPath);
        }
      } else {
        handleFirestoreError(err, OperationType.CREATE, userPath);
      }
    }

    setUnregisteredEmail(null);
    setCart([]);
    showToast(
      draft.role === DashboardRole.CUSTOMER
        ? referredByUserId
          ? `Welcome to Pabili Po! +0.25 Referral Points awarded to ${referredByCode}.`
          : 'Welcome to Pabili Po! Your Customer account is active.'
        : 'Registration submitted for Admin approval. Processes unlock once approved.'
    );
    return null;
  };

  const handleGoogleSignIn = async (): Promise<string | null> => {
    let fbUser: FirebaseUser;
    try {
      const cred = await signInWithGooglePopup();
      fbUser = cred.user;
    } catch (err) {
      return formatGoogleAuthError(err, 'login');
    }

    const emailVal = fbUser.email || '';
    const cleanEmail = DingalanGeo.normalizeEmail(emailVal);

    if (cleanEmail.includes('@')) {
      try {
        const banSnap = await getDoc(
          doc(db, 'bans', DingalanGeo.banKeyForEmail(cleanEmail))
        );
        if (banSnap.exists()) {
          const banData = mapBanDoc(banSnap.data(), banSnap.id);
          setEmailBanRecord(banData);
          return `Banned contact (${banData.banType}): ${banData.reason}`;
        }
      } catch {
        // continue
      }
    }

    const userPath = `users/${fbUser.uid}`;
    let snap;
    try {
      snap = await getDoc(doc(db, 'users', fbUser.uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }

    if (snap && snap.exists()) {
      setCurrentUser(mapUserDoc(snap.data(), snap.id));
      setUnregisteredEmail(null);
      setCart([]);
      return null;
    }

    if (isBootstrapAdminEmail(emailVal)) {
      const adminProfile: UserProfile = {
        userId: fbUser.uid,
        displayName: fbUser.displayName || 'Town Admin',
        email: emailVal || BOOTSTRAP_ADMIN_EMAIL,
        phone: '',
        fullAddress: 'Dingalan, Aurora',
        barangay: 'Brgy. Poblacion (Town Proper)',
        registeredRole: DashboardRole.ADMIN,
        approvalStatus: ApprovalStatus.APPROVED,
        storeName: '',
        storeCategory: 'Carinderia',
        businessPermitNumber: '',
        referralCode: '',
        referredByCode: '',
        referredByUserId: '',
        points: 0,
        referralPoints: 0,
        referralCount: 0,
        lastAwardedOrderId: '',
        pinLat: DingalanGeo.CENTER_LAT,
        pinLng: DingalanGeo.CENTER_LNG,
        insideDingalan: true,
        rejectionOrBanReason: '',
        activeDashboard: DashboardRole.ADMIN,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'admins', fbUser.uid), {
          email: emailVal,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', fbUser.uid), {
          ...adminProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setCurrentUser(adminProfile);
        setUnregisteredEmail(null);
        return null;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }
    }

    setUnregisteredEmail(emailVal || fbUser.displayName || 'Google Account');
    return null;
  };

  const handleSignOut = async () => {
    try {
      if (isAdmin) {
        try {
          await updateDoc(doc(db, 'stats', 'live'), {
            adminOnline: false,
            adminLastSeenMs: Date.now(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore if stats doc doesn't exist yet
        }
      }
      await signOut(auth);
    } finally {
      setCurrentUser(null);
      setUnregisteredEmail(null);
      setActiveTicketId(null);
      setCart([]);
      setShowProfileModal(false);
      setShowLogoutConfirm(false);
    }
  };

  // --- Cart, Vouchers & Orders (Customer) ---
  const handleAddToCart = (product: Product) => {
    if (!requireApprovedForAction()) return;
    setCart((prev) => {
      const currentStoreId = prev[0]?.product.storeId;
      let list = prev;
      if (currentStoreId && currentStoreId !== product.storeId) {
        showToast(`Switched cart to ${product.storeName}`);
        list = [];
      }
      const idx = list.findIndex((c) => c.product.id === product.id);
      if (idx >= 0) {
        return list.map((c, i) =>
          i === idx ? { ...c, quantity: Math.min(20, c.quantity + 1) } : c
        );
      }
      return [
        ...list,
        { product, quantity: 1, selectedSauce: '', sauceSelections: {} },
      ];
    });
  };

  const handleDecrementCart = (productId: string) => {
    if (!requireApprovedForAction()) return;
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.product.id !== productId) return c;
          const nextQty = c.quantity - 1;
          if (nextQty <= 0) {
            return { ...c, quantity: 0 };
          }
          const rawSelections = c.sauceSelections ?? {};
          let totalSelected = Object.values(rawSelections).reduce(
            (sum, n) => sum + (n > 0 ? n : 0),
            0
          );
          if (totalSelected <= nextQty) {
            return { ...c, quantity: nextQty };
          }
          const trimmed: Record<string, number> = {};
          const entries = Object.entries(rawSelections);
          for (const [sauceName, count] of entries) {
            if (count > 0) trimmed[sauceName] = count;
          }
          for (let i = entries.length - 1; i >= 0 && totalSelected > nextQty; i--) {
            const key = entries[i][0];
            const cur = trimmed[key] ?? 0;
            if (cur <= 0) continue;
            const take = Math.min(cur, totalSelected - nextQty);
            const left = cur - take;
            if (left > 0) {
              trimmed[key] = left;
            } else {
              delete trimmed[key];
            }
            totalSelected -= take;
          }
          return {
            ...c,
            quantity: nextQty,
            sauceSelections: trimmed,
            selectedSauce: formatSauceSelections(trimmed),
          };
        })
        .filter((c) => c.quantity > 0)
    );
  };

  const handleUpdateCartSauce = (
    productId: string,
    sauce: string,
    delta: 1 | -1
  ) => {
    if (!requireApprovedForAction()) return;
    const cleanSauce = sauce.trim();
    if (!cleanSauce) return;
    setCart((prev) =>
      prev.map((c) => {
        if (c.product.id !== productId) return c;
        const nextSelections: Record<string, number> = {
          ...(c.sauceSelections ?? {}),
        };
        const currentTotal = Object.values(nextSelections).reduce(
          (sum, n) => sum + (n > 0 ? n : 0),
          0
        );
        const currentCount = nextSelections[cleanSauce] ?? 0;
        if (delta > 0) {
          if (currentTotal >= c.quantity) return c;
          nextSelections[cleanSauce] = currentCount + 1;
        } else {
          if (currentCount <= 0) return c;
          const nextCount = currentCount - 1;
          if (nextCount > 0) {
            nextSelections[cleanSauce] = nextCount;
          } else {
            delete nextSelections[cleanSauce];
          }
        }
        return {
          ...c,
          sauceSelections: nextSelections,
          selectedSauce: formatSauceSelections(nextSelections),
        };
      })
    );
  };

  const handleBuyVoucher = async (offer: VoucherOffer) => {
    if (!requireApprovedForAction() || !currentUser) return;
    const myPoints = currentUser.points ?? 0;
    if (myPoints < offer.pointsCost) {
      showToast('Kulang ang points mo para sa voucher na ito.');
      return;
    }
    const uvId = uid('uv');
    const nextPoints = Number(Math.max(0, myPoints - offer.pointsCost).toFixed(2));
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', currentUser.userId), {
        points: nextPoints,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'userVouchers', uvId), {
        id: uvId,
        userId: currentUser.userId,
        offerId: offer.id,
        title: offer.title,
        category: offer.category,
        pointsCost: offer.pointsCost,
        imageData: offer.imageData || '',
        used: false,
        usedOrderId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(`Na-claim ang "${offer.title}" voucher!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `userVouchers/${uvId}`);
    }
  };

  const handlePlaceOrder = async (params: {
    store: Store;
    address: string;
    notes: string;
    payment: 'COD' | 'GCASH_CASH';
    deliveryMethod: DeliveryMethod;
    customerDeliveryFee: number;
    merchantDeliverySubsidy: number;
    distanceKm: number;
    riderToStoreKm: number;
    voucherId?: string;
    voucherDiscount?: number;
  }) => {
    if (!requireApprovedForAction() || !currentUser) return;
    if (cart.length === 0) {
      showToast('Your basket is empty.');
      return;
    }
    const liveStore =
      stores.find((s) => s.id === params.store.id) ?? params.store;
    if (!liveStore.approved || !liveStore.openStatus) {
      showToast(`${liveStore.name} is currently closed or unavailable.`);
      return;
    }
    const validVoucher = params.voucherId
      ? userVouchers.find(
          (v) =>
            v.id === params.voucherId &&
            v.userId === currentUser.userId &&
            !v.used
        )
      : undefined;
    const newOrder = createOrderObject({
      customer: currentUser,
      store: liveStore,
      cart,
      deliveryAddress: params.address,
      deliveryNotes: params.notes,
      paymentMethod: params.payment,
      deliveryMethod: params.deliveryMethod,
      customerDeliveryFee: params.customerDeliveryFee,
      merchantDeliverySubsidy: params.merchantDeliverySubsidy,
      distanceKm: params.distanceKm,
      riderToStoreKm: params.riderToStoreKm,
      voucherId: validVoucher?.id,
      voucherDiscount: validVoucher ? params.voucherDiscount : 0,
      customerBarangay: currentUser.barangay,
    });
    const orderPath = `orders/${newOrder.id}`;
    try {
      if (validVoucher) {
        const batch = writeBatch(db);
        batch.set(doc(db, 'orders', newOrder.id), {
          ...newOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'userVouchers', validVoucher.id), {
          used: true,
          usedOrderId: newOrder.id,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await setDoc(doc(db, 'orders', newOrder.id), {
          ...newOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setCart([]);
      void bumpLiveStatDelta('totalOrdersCount', 1);
      showToast(
        `Order placed (${params.deliveryMethod})! Waiting for store call verification.`
      );
    } catch (err) {
      let diag = '';
      try {
        const [uSnap, sSnap] = await Promise.all([
          getDoc(doc(db, 'users', currentUser.userId)),
          getDoc(doc(db, 'stores', liveStore.id)),
        ]);
        const uStatus = uSnap.exists() ? String(uSnap.data().approvalStatus) : 'MISSING';
        const sData = sSnap.exists() ? sSnap.data() : null;
        diag = ` [diag: user=${uStatus}, storeExists=${sSnap.exists()}, storeApproved=${String(sData?.approved)}, storeOpen=${String(sData?.openStatus)}, ownerMatch=${sData?.ownerId === newOrder.storeOwnerId}, voucher=${validVoucher?.id || 'none'}]`;
      } catch {
        // ignore diagnostic lookup error
      }
      const msg = err instanceof Error ? `${err.message}${diag}` : `${String(err)}${diag}`;
      handleFirestoreError(new Error(msg), OperationType.CREATE, orderPath);
    }
  };

  const handleReorderCancelledOrder = (order: Order): boolean => {
    if (!requireApprovedForAction()) return false;
    const store = storesWithLiveRatings.find((s) => s.id === order.storeId);
    if (!store || !store.approved) {
      showToast(`${order.storeName} is currently unavailable.`);
      return false;
    }
    if (!store.openStatus) {
      showToast(`${store.name} is currently CLOSED.`);
      return false;
    }
    const rebuiltCart: CartEntry[] = [];
    let skippedCount = 0;
    for (const item of order.items) {
      const product =
        products.find(
          (p) =>
            p.id === item.productId &&
            p.storeId === order.storeId &&
            p.available
        ) ??
        products.find(
          (p) =>
            p.storeId === order.storeId &&
            p.name.toLowerCase() === item.name.toLowerCase() &&
            p.available
        );
      if (!product) {
        skippedCount += 1;
        continue;
      }
      const qty = Math.max(1, Math.min(20, item.qty));
      const existingIdx = rebuiltCart.findIndex(
        (c) => c.product.id === product.id
      );
      if (existingIdx >= 0) {
        rebuiltCart[existingIdx] = {
          ...rebuiltCart[existingIdx],
          quantity: Math.min(20, rebuiltCart[existingIdx].quantity + qty),
        };
      } else {
        rebuiltCart.push({
          product,
          quantity: qty,
          selectedSauce: '',
          sauceSelections: {},
        });
      }
    }
    if (rebuiltCart.length === 0) {
      showToast('Items from this cancelled order are no longer available.');
      return false;
    }
    setCart(rebuiltCart);
    if (skippedCount > 0) {
      showToast(
        `Loaded available items from ${store.name} (${skippedCount} unavailable item skipped).`
      );
    } else {
      showToast(`Loaded items from ${store.name} for reorder!`);
    }
    return true;
  };

  const isMerchantStoreSuspended = (storeId?: string): boolean => {
    const store = storeId
      ? stores.find((s) => s.id === storeId)
      : stores.find((s) => s.ownerId === currentUser?.userId);
    if (store && !store.approved) {
      showToast(
        'Your shop was deactivated by Admin. Please chat with Admin in Support.'
      );
      return true;
    }
    return false;
  };

  // Merchant: Step 1 Accept -> Move to ACCEPTED_CALL_PENDING (Call Verification)
  const handleAcceptOrderForCall = async (orderId: string) => {
    if (!requireApprovedForAction()) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (isMerchantStoreSuspended(targetOrder?.storeId)) return;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: OrderStatus.ACCEPTED_CALL_PENDING,
        callVerificationStatus: 'PENDING_CALL',
        trackingNote:
          'Merchant accepted order and is calling your number to confirm.',
        updatedAt: serverTimestamp(),
      });
      showToast('Order accepted! Please call the customer to confirm.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  // Merchant: Step 2 Call Result -> Contacted (PREPARING + start rider search) or Not Contacted
  const handleConfirmOrderCallResult = async (
    orderId: string,
    contacted: boolean
  ) => {
    if (!requireApprovedForAction()) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder || isMerchantStoreSuspended(targetOrder.storeId)) return;

    try {
      if (contacted) {
        if (targetOrder.deliveryMethod === 'PASABAY' && !targetOrder.riderId) {
          await updateDoc(doc(db, 'orders', orderId), {
            callVerificationStatus: 'CONTACTED',
            trackingNote: targetOrder.pasabayBatchStaged
              ? 'Customer confirmed by phone. Waiting in Batch Order for Rider acceptance before kitchen preparation.'
              : 'Customer confirmed by phone. Ready to be placed in Batch Order so a Rider can accept first.',
            updatedAt: serverTimestamp(),
          });
          showToast(
            targetOrder.pasabayBatchStaged
              ? 'Confirmed! Waiting for a Rider to accept this Batch Order before kitchen prep.'
              : 'Confirmed! Ilagay sa Batch Order tab/route para ma-accept ng Rider bago ihanda.'
          );
          return;
        }
        await updateDoc(doc(db, 'orders', orderId), {
          status: OrderStatus.PREPARING,
          callVerificationStatus: 'CONTACTED',
          trackingNote:
            'Customer confirmed by phone. Kitchen started preparing your order.',
          updatedAt: serverTimestamp(),
        });
        if (targetOrder.riderId) {
          showToast(
            'Customer confirmed! Kitchen started preparing for your assigned rider.'
          );
        } else {
          const offered = await offerOrderToNextRider({
            ...targetOrder,
            status: OrderStatus.PREPARING,
          });
          showToast(
            offered
              ? "Customer confirmed! Offer sent to rider's Jobs tab."
              : 'Customer confirmed! Waiting for an available online rider.'
          );
        }
      } else {
        await updateDoc(doc(db, 'orders', orderId), {
          callVerificationStatus: 'NOT_CONTACTED',
          trackingNote:
            'Store could not reach customer by phone. Order remains pending confirmation.',
          updatedAt: serverTimestamp(),
        });
        showToast('Marked Not Contacted. Order stays pending confirmation.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleDeclineOrder = async (orderId: string, reason = 'Cancelled by store') => {
    if (!requireApprovedForAction()) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (isMerchantStoreSuspended(targetOrder?.storeId)) return;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', orderId), {
        status: OrderStatus.CANCELLED,
        trackingNote: reason.trim() || 'Cancelled by store',
        updatedAt: serverTimestamp(),
      });

      let promotedCount = 0;
      if (
        targetOrder &&
        targetOrder.deliveryMethod === 'PASABAY' &&
        targetOrder.pasabayBatchStaged &&
        targetOrder.batchRouteName
      ) {
        const remainingOrders = orders.map((o) =>
          o.id === orderId ? { ...o, status: OrderStatus.CANCELLED } : o
        );
        const promotions = computeFifoBatchRebalance(
          targetOrder.storeId,
          remainingOrders,
          getBaseRouteName(targetOrder.batchRouteName)
        );
        promotedCount = promotions.length;
        for (const upd of promotions) {
          batch.update(doc(db, 'orders', upd.orderId), {
            batchRouteName: upd.batchRouteName,
            batchGroupKey: upd.batchGroupKey,
            trackingNote: `Moved up (FIFO) to Pasabay Batch Order (${upd.batchRouteName}) after a cancellation.`,
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      showToast(
        promotedCount > 0
          ? `Order declined. ${promotedCount} order moved up (FIFO) into the open batch slot.`
          : 'Order declined.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    note: string
  ) => {
    if (!requireApprovedForAction()) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (currentUser?.registeredRole === DashboardRole.MERCHANT) {
      if (isMerchantStoreSuspended(targetOrder?.storeId)) return;
      if (
        targetOrder?.deliveryMethod === 'PASABAY' &&
        targetOrder.pasabayBatchStaged &&
        (status === OrderStatus.PREPARING ||
          status === OrderStatus.READY_FOR_PICKUP) &&
        !targetOrder.riderId
      ) {
        showToast(
          'Need muna i-accept ng Rider ang Batch Order bago ihanda ng merchant.'
        );
        return;
      }
    }
    const orderPath = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status,
        trackingNote: note.trim(),
        updatedAt: serverTimestamp(),
      });
      if (
        status === OrderStatus.READY_FOR_PICKUP &&
        targetOrder &&
        !targetOrder.riderId &&
        (!targetOrder.offeredRiderId ||
          (targetOrder.offerExpiresAt &&
            targetOrder.offerExpiresAt <= Date.now()))
      ) {
        const offered = await offerOrderToNextRider(
          { ...targetOrder, status },
          [],
          true
        );
        showToast(
          offered
            ? "Order ready! Offer sent to rider's Jobs tab."
            : 'Order ready! Waiting for an available online rider.'
        );
      } else {
        showToast(`Order marked ${ORDER_STATUS_META[status].label}`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, orderPath);
    }
  };

  const handleStageOrderToBatch = async (
    orderId: string,
    routeName: string
  ) => {
    if (!requireApprovedForAction()) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder || isMerchantStoreSuspended(targetOrder.storeId)) return;
    if (targetOrder.deliveryMethod !== 'PASABAY') {
      showToast('Only Pasabay orders can be placed into Batch Order.');
      return;
    }
    const baseRoute = getBaseRouteName(routeName || 'Dingalan Route');
    const { batchRouteName: assignedRoute, batchGroupKey: nextBatchKey, bucketIndex } =
      pickNextBatchRouteAndKey(targetOrder.storeId, baseRoute, orders);
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        pasabayBatchStaged: true,
        batchRouteName: assignedRoute,
        batchGroupKey: nextBatchKey,
        trackingNote: `Placed in Pasabay Batch Order (${assignedRoute}) — waiting for Rider acceptance before kitchen preparation.`,
        updatedAt: serverTimestamp(),
      });
      const updatedOrder: Order = {
        ...targetOrder,
        pasabayBatchStaged: true,
        batchRouteName: assignedRoute,
        batchGroupKey: nextBatchKey,
      };
      const offered = await offerOrderToNextRider(updatedOrder, [], true);
      const overflowNote = bucketIndex > 0 ? ` (${baseRoute} is full at 5 orders)` : '';
      showToast(
        offered
          ? `Placed in ${assignedRoute}${overflowNote} & sent to Rider Jobs!`
          : `Placed in ${assignedRoute}${overflowNote} — waiting for online rider.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleTriggerRiderSearch = async (orderId: string) => {
    if (!requireApprovedForAction()) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder || isMerchantStoreSuspended(targetOrder.storeId)) return;
    const extraExcluded = targetOrder.offeredRiderId
      ? [targetOrder.offeredRiderId]
      : [];
    const offered = await offerOrderToNextRider(
      targetOrder,
      extraExcluded,
      true
    );
    if (offered) {
      showToast(
        targetOrder.deliveryMethod === 'PASABAY'
          ? 'Pasabay batch offer sent to 1 nearest rider!'
          : 'Offer sent to nearest high-rated rider!'
      );
    } else {
      showToast('No online available riders found right now.');
    }
  };

  const handleDispatchPasabayBatch = async (
    batchOrders: Order[],
    rotateCurrent = false
  ) => {
    if (!requireApprovedForAction()) return;
    const eligible = batchOrders.filter(
      (o) =>
        !o.riderId &&
        o.status !== OrderStatus.DELIVERED &&
        o.status !== OrderStatus.CANCELLED &&
        (Boolean(o.pasabayBatchStaged) ||
          o.status === OrderStatus.PREPARING ||
          o.status === OrderStatus.READY_FOR_PICKUP) &&
        !isMerchantStoreSuspended(o.storeId)
    );
    if (eligible.length === 0) {
      showToast('No unassigned Pasabay orders ready in this batch route.');
      return;
    }

    const preparingList = eligible.filter(
      (o) => !o.pasabayBatchStaged && o.status === OrderStatus.PREPARING
    );
    if (preparingList.length > 0) {
      try {
        const batch = writeBatch(db);
        preparingList.forEach((o) => {
          batch.update(doc(db, 'orders', o.id), {
            status: OrderStatus.READY_FOR_PICKUP,
            trackingNote: `Pasabay Batch (${eligible.length} orders) packed & ready for 1-rider pickup`,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${preparingList[0].id}`);
        return;
      }
    }

    const anchorOrder: Order = preparingList.some((o) => o.id === eligible[0].id)
      ? { ...eligible[0], status: OrderStatus.READY_FOR_PICKUP }
      : eligible[0];
    const extraExcluded =
      rotateCurrent && anchorOrder.offeredRiderId
        ? [anchorOrder.offeredRiderId]
        : [];
    const offered = await offerOrderToNextRider(anchorOrder, extraExcluded, true);
    if (offered) {
      showToast(
        `Pasabay Batch (${eligible.length} ${
          eligible.length === 1 ? 'order' : 'orders'
        }) sent to Rider Jobs!`
      );
    } else {
      showToast('Batch is queued — waiting for an available online rider.');
    }
  };

  const handleCustomerCancelOrder = async (orderId: string) => {
    if (!requireApprovedForAction()) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return;
    if (targetOrder.status !== OrderStatus.PLACED) {
      showToast(
        'Order cannot be cancelled because the merchant already accepted it.'
      );
      return;
    }
    const orderPath = `orders/${orderId}`;
    try {
      if (targetOrder.riderId) {
        await purgeOrderDeliveryChat(orderId);
      }
      await updateDoc(doc(db, 'orders', orderId), {
        status: OrderStatus.CANCELLED,
        trackingNote: 'Cancelled by customer before merchant acceptance.',
        updatedAt: serverTimestamp(),
      });
      showToast('Order cancelled.');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'permission-denied') {
        showToast(
          'Order can no longer be cancelled because the merchant already accepted it.'
        );
        return;
      }
      handleFirestoreError(err, OperationType.UPDATE, orderPath);
    }
  };

  const handleCustomerDeleteCancelledOrder = async (orderId: string) => {
    if (!currentUser) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return;
    if (
      targetOrder.customerId !== currentUser.userId ||
      targetOrder.status !== OrderStatus.CANCELLED
    ) {
      showToast('Only your cancelled orders can be deleted.');
      return;
    }
    const orderPath = `orders/${orderId}`;
    try {
      await deleteDoc(doc(db, 'orders', orderId));
      showToast('Cancelled order deleted.');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'permission-denied') {
        showToast('Unable to delete this order.');
        return;
      }
      handleFirestoreError(err, OperationType.DELETE, orderPath);
    }
  };

  const handleCustomerFollowUp = async (
    orderId: string,
    target: 'MERCHANT' | 'RIDER',
    note: string
  ) => {
    if (!requireApprovedForAction()) return;
    const cleanNote =
      note.trim() ||
      (target === 'MERCHANT'
        ? 'Customer followed up on kitchen preparation.'
        : 'Customer followed up on rider delivery.');
    const orderPath = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        customerFollowUpAt: serverTimestamp(),
        customerFollowUpTarget: target,
        customerFollowUpNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `Follow-up sent to ${target === 'MERCHANT' ? 'Merchant' : 'Rider'}!`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, orderPath);
    }
  };

  const handleSubmitReview = async (
    order: Order,
    foodStars: number,
    riderStars: number,
    comment: string
  ) => {
    if (!requireApprovedForAction() || !currentUser) return;
    const orderCategories = Array.from(
      new Set(
        order.items
          .map(
            (item) =>
              item.category ||
              products.find((p) => p.id === item.productId)?.category ||
              ''
          )
          .filter(Boolean)
      )
    );
    const revId = `rev_${order.id}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'reviews', revId), {
        id: revId,
        orderId: order.id,
        storeId: order.storeId,
        storeName: order.storeName,
        riderId: order.riderId,
        customerId: currentUser.userId,
        customerName: currentUser.displayName || 'Ka-Pabili',
        foodRating: foodStars,
        riderRating: riderStars,
        comment: comment.trim(),
        merchantReply: '',
        categories: orderCategories,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orders', order.id), {
        reviewed: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('Salamat sa iyong rating & review!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `reviews/${revId}`);
    }
  };

  const handleSkipReview = async (orderId: string) => {
    if (!requireApprovedForAction()) return;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        reviewed: true,
        updatedAt: serverTimestamp(),
      });
      showToast('Review skipped.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  // --- Merchant Actions ---
  const handleToggleStoreOpen = async (store: Store) => {
    if (!requireApprovedForAction()) return;
    if (isMerchantStoreSuspended(store.id)) return;
    const nextOpen = !store.openStatus;
    try {
      await updateDoc(doc(db, 'stores', store.id), {
        openStatus: nextOpen,
        updatedAt: serverTimestamp(),
      });
      if (store.approved) {
        void bumpLiveStatDelta('openStoresCount', nextOpen ? 1 : -1);
      }
      showToast(nextOpen ? 'Store is now OPEN' : 'Store is now CLOSED');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${store.id}`);
    }
  };

  const handleAddStoreCategory = async (
    storeId: string,
    categoryName: string
  ) => {
    if (!requireApprovedForAction()) return;
    if (isMerchantStoreSuspended(storeId)) return;
    const trimmed = categoryName.trim();
    if (!trimmed) return;
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    const existing = store.menuCategories ?? [];
    if (existing.some((c) => c.toLowerCase() === trimmed.toLowerCase())) return;
    try {
      await updateDoc(doc(db, 'stores', storeId), {
        menuCategories: [...existing, trimmed],
        updatedAt: serverTimestamp(),
      });
      showToast(`Category "${trimmed}" added!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${storeId}`);
    }
  };

  const handleDeleteStoreCategory = async (
    storeId: string,
    categoryName: string
  ) => {
    if (!requireApprovedForAction()) return;
    if (isMerchantStoreSuspended(storeId)) return;
    const targetLower = categoryName.trim().toLowerCase();
    if (!targetLower) return;
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    const nextPromos = { ...(store.categoryPromos ?? {}) };
    delete nextPromos[categoryName];
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'stores', storeId), {
        menuCategories: (store.menuCategories ?? []).filter(
          (c) => c.toLowerCase() !== targetLower
        ),
        categoryPromos: nextPromos,
        updatedAt: serverTimestamp(),
      });
      products
        .filter(
          (p) =>
            p.storeId === storeId &&
            p.category.trim().toLowerCase() === targetLower
        )
        .forEach((p) => {
          batch.delete(doc(db, 'products', p.id));
        });
      await batch.commit();
      showToast(`Category "${categoryName}" deleted.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `stores/${storeId}`);
    }
  };

  const handleSetCategoryPromo = async (
    storeId: string,
    categoryName: string,
    promo: CategoryDeliveryPromo
  ) => {
    if (!requireApprovedForAction()) return;
    if (isMerchantStoreSuspended(storeId)) return;
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    const nextPromos = { ...(store.categoryPromos ?? {}), [categoryName]: promo };
    try {
      await updateDoc(doc(db, 'stores', storeId), {
        categoryPromos: nextPromos,
        updatedAt: serverTimestamp(),
      });
      showToast(
        promo === 'FREE'
          ? `"${categoryName}" set to Free Delivery!`
          : promo === 'HALF'
          ? `"${categoryName}" set to 50% Off Delivery!`
          : `"${categoryName}" delivery promo cleared.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${storeId}`);
    }
  };

  const handleMerchantFollowUpRider = async (orderId: string, note: string) => {
    if (!requireApprovedForAction()) return;
    if (isMerchantStoreSuspended()) return;
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    if (order.status !== OrderStatus.READY_FOR_PICKUP) {
      showToast('Pickup follow-up is only available when order is Ready for Pickup.');
      return;
    }
    if (order.merchantFollowUpAt) {
      showToast('Follow-up can only be sent once per order.');
      return;
    }
    const cleanNote = note.trim() || 'Order is ready for rider pickup.';
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        merchantFollowUpAt: serverTimestamp(),
        merchantFollowUpNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
      showToast('One-time pickup follow-up sent to Rider!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleCreateProduct = async (
    store: Store,
    name: string,
    description: string,
    category: string,
    price: number,
    popular: boolean,
    imageData: string,
    sauceOptions: string[],
    packageMeta?: {
      isPackagePromo?: boolean;
      packageItems?: string[];
      originalPrice?: number;
    }
  ) => {
    if (!requireApprovedForAction() || !currentUser) return;
    if (isMerchantStoreSuspended(store.id)) return;
    const cleanCategory = category.trim();
    const prodId = uid('prod');
    const storeProds = products.filter((p) => p.storeId === store.id);
    const maxSortOrder = storeProds.reduce(
      (max, p) =>
        typeof p.sortOrder === 'number' && p.sortOrder > max
          ? p.sortOrder
          : max,
      -1
    );
    const nextSortOrder = Math.min(10000, maxSortOrder + 1);
    const existingBestSellerCount = storeProds.filter((p) => p.popular).length;
    let finalPopular = popular;
    if (popular && existingBestSellerCount >= 3) {
      finalPopular = false;
      showToast(
        'Hanggang 3 Best Sellers lang (Top 1, 2, 3) ang pwede sa isang shop.'
      );
    }
    const isPromo = Boolean(packageMeta?.isPackagePromo);
    const cleanPkgItems = (packageMeta?.packageItems ?? [])
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    const cleanOrigPrice =
      typeof packageMeta?.originalPrice === 'number' &&
      Number.isFinite(packageMeta.originalPrice) &&
      packageMeta.originalPrice >= 0
        ? Math.min(50000, packageMeta.originalPrice)
        : 0;

    try {
      const batch = writeBatch(db);
      const docPayload: Record<string, unknown> = {
        id: prodId,
        storeId: store.id,
        ownerId: currentUser.userId,
        storeName: store.name,
        name: name.trim(),
        description: description.trim(),
        category: cleanCategory,
        price,
        imageData,
        sauceOptions: sauceOptions.slice(0, 15),
        available: true,
        popular: finalPopular,
        sortOrder: nextSortOrder,
        isPackagePromo: isPromo,
        packageItems: cleanPkgItems,
        originalPrice: cleanOrigPrice,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'products', prodId), docPayload);
      const existingCats = store.menuCategories ?? [];
      if (
        cleanCategory &&
        !existingCats.some(
          (c) => c.toLowerCase() === cleanCategory.toLowerCase()
        )
      ) {
        batch.update(doc(db, 'stores', store.id), {
          menuCategories: [...existingCats, cleanCategory],
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast(
        isPromo
          ? 'Package Promo added to your shop!'
          : 'Product added to menu!'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `products/${prodId}`);
    }
  };

  const handleUpdateProduct = async (
    productId: string,
    name: string,
    description: string,
    category: string,
    price: number,
    available: boolean,
    popular: boolean,
    imageData: string,
    sauceOptions: string[],
    packageMeta?: {
      isPackagePromo?: boolean;
      packageItems?: string[];
      originalPrice?: number;
    }
  ) => {
    if (!requireApprovedForAction()) return;
    if (isMerchantStoreSuspended()) return;
    const targetProduct = products.find((p) => p.id === productId);
    let finalPopular = popular;
    if (popular && targetProduct && !targetProduct.popular) {
      const otherBestSellerCount = products.filter(
        (p) =>
          p.storeId === targetProduct.storeId &&
          p.id !== productId &&
          p.popular
      ).length;
      if (otherBestSellerCount >= 3) {
        finalPopular = false;
        showToast(
          'Hanggang 3 Best Sellers lang (Top 1, 2, 3) ang pwede sa isang shop.'
        );
      }
    }
    try {
      const updatePayload: Record<string, unknown> = {
        name: name.trim(),
        description: description.trim(),
        category: category.trim(),
        price,
        available,
        popular: finalPopular,
        imageData,
        sauceOptions: sauceOptions.slice(0, 15),
        updatedAt: serverTimestamp(),
      };
      if (packageMeta) {
        updatePayload.isPackagePromo = Boolean(packageMeta.isPackagePromo);
        updatePayload.packageItems = (packageMeta.packageItems ?? [])
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 20);
        updatePayload.originalPrice =
          typeof packageMeta.originalPrice === 'number' &&
          Number.isFinite(packageMeta.originalPrice) &&
          packageMeta.originalPrice >= 0
            ? Math.min(50000, packageMeta.originalPrice)
            : 0;
      }
      await updateDoc(doc(db, 'products', productId), updatePayload);
      showToast(
        packageMeta?.isPackagePromo
          ? 'Package Promo updated!'
          : 'Product updated'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
    }
  };

  const handleSaveProductOrder = async (
    storeId: string,
    orderedProductIds: string[],
    orderedCategories?: string[]
  ): Promise<boolean> => {
    if (!requireApprovedForAction()) return false;
    if (isMerchantStoreSuspended(storeId)) return false;
    try {
      const batch = writeBatch(db);
      orderedProductIds.forEach((pid, index) => {
        batch.update(doc(db, 'products', pid), {
          sortOrder: index,
          updatedAt: serverTimestamp(),
        });
      });
      if (orderedCategories && orderedCategories.length > 0) {
        batch.update(doc(db, 'stores', storeId), {
          menuCategories: orderedCategories.slice(0, 30),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast('Shop menu order saved!');
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${storeId}`);
      return false;
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!requireApprovedForAction()) return;
    if (isMerchantStoreSuspended()) return;
    try {
      await deleteDoc(doc(db, 'products', productId));
      showToast('Product removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  };

  const handleReplyToReview = async (reviewId: string, reply: string) => {
    if (!requireApprovedForAction()) return;
    if (isMerchantStoreSuspended()) return;
    try {
      await updateDoc(doc(db, 'reviews', reviewId), {
        merchantReply: reply.trim(),
        updatedAt: serverTimestamp(),
      });
      showToast('Reply posted!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
    }
  };

  // --- Rider Actions ---
  const handleSaveRiderProfile = async (
    riderName: string,
    vehicleType: string,
    plateOrTag: string,
    barangay: string,
    baseLat: number,
    baseLng: number
  ) => {
    if (!requireApprovedForAction() || !currentUser) return;
    const cleanName = riderName.trim();
    const cleanPlate = plateOrTag.trim();
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'riders', currentUser.userId), {
        riderName: cleanName,
        vehicleType,
        plateOrTag: cleanPlate,
        barangay: barangay.trim(),
        baseLat,
        baseLng,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', currentUser.userId), {
        barangay: barangay.trim(),
        pinLat: baseLat,
        pinLng: baseLng,
        insideDingalan: true,
        updatedAt: serverTimestamp(),
      });
      assignedRiderOrders
        .filter(
          (o) =>
            o.riderId === currentUser.userId &&
            o.status !== OrderStatus.DELIVERED &&
            o.status !== OrderStatus.CANCELLED
        )
        .forEach((o) => {
          batch.update(doc(db, 'orders', o.id), {
            riderName: cleanName,
            riderVehicle: vehicleType,
            riderPlateNumber: cleanPlate,
            updatedAt: serverTimestamp(),
          });
        });
      await batch.commit();
      showToast('Rider profile & Base Pin saved!');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `riders/${currentUser.userId}`
      );
    }
  };

  const handleToggleRiderOnline = async (online: boolean) => {
    if (!requireApprovedForAction() || !currentUser) return;
    const existingRider = riders.find((r) => r.userId === currentUser.userId);
    try {
      await updateDoc(doc(db, 'riders', currentUser.userId), {
        online,
        updatedAt: serverTimestamp(),
      });
      if (!existingRider || existingRider.online !== online) {
        void bumpLiveStatDelta('activeRidersCount', online ? 1 : -1);
      }
      showToast(online ? 'You are ONLINE for deliveries' : 'You are OFFLINE');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `riders/${currentUser.userId}`
      );
    }
  };

  const ensureRiderDocExists = async (): Promise<{
    ok: boolean;
    reason?: string;
  }> => {
    if (!currentUser) return { ok: false, reason: 'No signed-in user' };
    try {
      const riderRef = doc(db, 'riders', currentUser.userId);
      const snap = await getDoc(riderRef);
      if (snap.exists()) return { ok: true };
      const hasPin = DingalanGeo.isInsideDingalan(
        currentUser.pinLat,
        currentUser.pinLng
      );
      const bLat = hasPin ? currentUser.pinLat : DingalanGeo.CENTER_LAT;
      const bLng = hasPin ? currentUser.pinLng : DingalanGeo.CENTER_LNG;
      await setDoc(riderRef, {
        id: currentUser.userId,
        userId: currentUser.userId,
        riderName:
          (currentUser.displayName || '').trim().length >= 2
            ? currentUser.displayName.trim()
            : 'Ka-Rider',
        vehicleType: 'Motorcycle',
        plateOrTag: 'Dingalan Rider',
        barangay: currentUser.barangay || 'Brgy. Poblacion (Town Proper)',
        baseLat: bLat,
        baseLng: bLng,
        online: true,
        currentLat: bLat,
        currentLng: bLng,
        completedDeliveries: 0,
        totalEarnings: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        reason: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const handleClaimJob = async (
    order: Order,
    rider: RiderProfile
  ): Promise<boolean> => {
    if (!requireApprovedForAction() || !currentUser) return false;
    const riderReady = await ensureRiderDocExists();
    if (!riderReady.ok) {
      showToast(
        `Rider profile not ready: ${riderReady.reason || 'permission denied'}`
      );
      return false;
    }

    const isPasabayBatch =
      order.deliveryMethod === 'PASABAY' && Boolean(order.batchGroupKey);
    const matchingOffered = isPasabayBatch
      ? offeredRiderOrders.filter(
          (o) =>
            !o.riderId &&
            o.offeredRiderId === currentUser.userId &&
            o.deliveryMethod === 'PASABAY' &&
            o.batchGroupKey === order.batchGroupKey
        )
      : [];
    const targets = matchingOffered.some((o) => o.id === order.id)
      ? matchingOffered
      : [order, ...matchingOffered.filter((o) => o.id !== order.id)];

    try {
      const batch = writeBatch(db);
      const noteText =
        targets.length > 1
          ? `${rider.riderName} accepted Pasabay Batch (${targets.length} orders)!`
          : `${rider.riderName} accepted the delivery offer!`;
      targets.forEach((o) => {
        batch.update(doc(db, 'orders', o.id), {
          riderId: currentUser.userId,
          riderName: rider.riderName,
          riderVehicle: rider.vehicleType,
          riderPlateNumber: rider.plateOrTag,
          riderLat: rider.currentLat,
          riderLng: rider.currentLng,
          riderProgress: 0.1,
          offeredRiderId: '',
          offerExpiresAt: 0,
          trackingNote: noteText,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(
        targets.length > 1
          ? `Pasabay Batch (${targets.length} orders) accepted! Head to ${order.storeName}.`
          : `Offer accepted! Head to ${order.storeName}.`
      );
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'permission-denied') {
        showToast('This delivery offer has already expired or been reassigned.');
        return false;
      }
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      return false;
    }
  };

  const handleDeclineJobOffer = async (order: Order) => {
    if (!requireApprovedForAction() || !currentUser) return;
    const riderReady = await ensureRiderDocExists();
    if (!riderReady.ok) {
      showToast(
        `Rider profile not ready: ${riderReady.reason || 'permission denied'}`
      );
      return;
    }

    const isPasabayBatch =
      order.deliveryMethod === 'PASABAY' && Boolean(order.batchGroupKey);
    const matchingOffered = isPasabayBatch
      ? offeredRiderOrders.filter(
          (o) =>
            !o.riderId &&
            o.offeredRiderId === currentUser.userId &&
            o.deliveryMethod === 'PASABAY' &&
            o.batchGroupKey === order.batchGroupKey
        )
      : [];
    const targets = matchingOffered.some((o) => o.id === order.id)
      ? matchingOffered
      : [order, ...matchingOffered.filter((o) => o.id !== order.id)];

    try {
      const batch = writeBatch(db);
      targets.forEach((o) => {
        const nextDeclined = Array.from(
          new Set([...(o.declinedRiderIds ?? []), currentUser.userId])
        ).slice(-40);
        batch.update(doc(db, 'orders', o.id), {
          offeredRiderId: '',
          offerExpiresAt: 0,
          declinedRiderIds: nextDeclined,
          trackingNote:
            targets.length > 1
              ? 'Pasabay batch offer declined — rotating to next available rider...'
              : 'Offer declined — rotating to next available rider...',
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(
        targets.length > 1 ? 'Pasabay batch offer declined.' : 'Offer declined.'
      );
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'permission-denied') {
        showToast('This delivery offer has already expired or been reassigned.');
        return;
      }
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleUpdateRiderTracking = async (
    order: Order,
    newStatus: OrderStatus,
    progress: number,
    lat: number,
    lng: number,
    note: string,
    deliveryProofImage?: string
  ) => {
    if (!requireApprovedForAction() || !currentUser) return;
    if (
      order.status === OrderStatus.DELIVERED ||
      order.status === OrderStatus.CANCELLED
    ) {
      showToast('This delivery is already closed.');
      return;
    }
    if (order.riderId !== currentUser.userId) {
      showToast('This order is not currently assigned to your rider account.');
      return;
    }
    if (
      order.deliveryMethod === 'PASABAY' &&
      (order.status === OrderStatus.PLACED ||
        order.status === OrderStatus.ACCEPTED_CALL_PENDING ||
        order.status === OrderStatus.PREPARING) &&
      (newStatus === OrderStatus.PICKED_UP ||
        newStatus === OrderStatus.ON_THE_WAY ||
        newStatus === OrderStatus.DELIVERED)
    ) {
      showToast(
        `Hintayin munang i-mark ni ${order.storeName} bilang Ready for Pickup ang Pasabay batch order.`
      );
      return;
    }
    const proofToSave = deliveryProofImage || order.deliveryProofImage || '';
    if (newStatus === OrderStatus.DELIVERED && proofToSave.length <= 10) {
      showToast('Please attach a delivery proof photo first.');
      return;
    }
    if (deliveryProofImage && deliveryProofImage.length > 480000) {
      showToast('Proof photo is too large. Please retake or pick a smaller photo.');
      return;
    }
    const riderReady = await ensureRiderDocExists();
    if (!riderReady.ok) {
      handleFirestoreError(
        new Error(
          `Rider profile check failed before tracking update: ${riderReady.reason || 'unknown'}`
        ),
        OperationType.UPDATE,
        `orders/${order.id}`
      );
    }

    const safeProgress = Number.isFinite(progress)
      ? Math.min(1, Math.max(0, progress))
      : 0.5;
    const safeLat = Number.isFinite(lat) ? lat : DingalanGeo.CENTER_LAT;
    const safeLng = Number.isFinite(lng) ? lng : DingalanGeo.CENTER_LNG;
    const newlyDelivered = newStatus === OrderStatus.DELIVERED;
    const rawFee = Number(order.deliveryFee);
    const rawSubsidy = Number(order.merchantDeliverySubsidy);
    const riderDeliveryEarning = Math.max(
      0,
      (Number.isFinite(rawFee) ? rawFee : 0) +
        (Number.isFinite(rawSubsidy) ? rawSubsidy : 0)
    );

    const orderUpdate: Record<string, unknown> = {
      status: newStatus,
      riderLat: safeLat,
      riderLng: safeLng,
      riderProgress: safeProgress,
      trackingNote: note.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    };
    if (deliveryProofImage) {
      orderUpdate.deliveryProofImage = deliveryProofImage;
    }

    try {
      if (newlyDelivered) {
        await purgeOrderDeliveryChat(order.id);
      }
      await updateDoc(doc(db, 'orders', order.id), orderUpdate);
    } catch (err) {
      let diag = '';
      try {
        const [oSnap, rSnap, uSnap] = await Promise.all([
          getDoc(doc(db, 'orders', order.id)),
          getDoc(doc(db, 'riders', currentUser.userId)),
          getDoc(doc(db, 'users', currentUser.userId)),
        ]);
        const oData = oSnap.exists() ? oSnap.data() : null;
        if (
          oData &&
          (oData.status === OrderStatus.DELIVERED ||
            oData.status === OrderStatus.CANCELLED ||
            oData.riderId !== currentUser.userId)
        ) {
          showToast(
            oData.riderId !== currentUser.userId
              ? 'Order was reassigned to another rider.'
              : `Order is already ${String(oData.status)}.`
          );
          return;
        }
        const uData = uSnap.exists() ? uSnap.data() : null;
        diag = ` [diag: orderExists=${oSnap.exists()}, liveStatus=${String(oData?.status)}, liveRiderId=${String(oData?.riderId)}, newStatus=${newStatus}, riderDocExists=${rSnap.exists()}, userRole=${String(uData?.registeredRole)}, userApproval=${String(uData?.approvalStatus)}, proofLen=${deliveryProofImage?.length ?? 0}, orderKeys=${oData ? Object.keys(oData).join(',') : 'none'}]`;
      } catch (diagErr) {
        diag = ` [diagErr: ${diagErr instanceof Error ? diagErr.message : String(diagErr)}]`;
      }
      const msg =
        err instanceof Error ? `${err.message}${diag}` : `${String(err)}${diag}`;
      handleFirestoreError(new Error(msg), OperationType.UPDATE, `orders/${order.id}`);
    }

    if (newlyDelivered) {
      try {
        await updateDoc(doc(db, 'riders', currentUser.userId), {
          completedDeliveries: increment(1),
          totalEarnings: increment(riderDeliveryEarning),
          currentLat: safeLat,
          currentLng: safeLng,
          updatedAt: serverTimestamp(),
        });
      } catch (riderErr) {
        console.warn('Rider stats update skipped:', riderErr);
      }

      if (order.customerId) {
        try {
          await updateDoc(doc(db, 'users', order.customerId), {
            points: increment(0.05),
            lastAwardedOrderId: order.id,
            updatedAt: serverTimestamp(),
          });
        } catch (ptsErr) {
          console.warn('Customer loyalty points award skipped:', ptsErr);
        }
      }
    }

    showToast(`Live tracking updated: ${ORDER_STATUS_META[newStatus].label}`);
  };

  // --- Conduct Reports & Admin Moderation ---
  const handleReportUser = async (
    reporterRole: DashboardRole,
    targetUserId: string,
    targetName: string,
    targetRole: DashboardRole,
    orderId: string,
    reason: string,
    details: string
  ) => {
    if (!requireApprovedForAction() || !currentUser) return;
    const targetUser = allUsers.find((u) => u.userId === targetUserId);
    const repId = uid('rep');
    try {
      await setDoc(doc(db, 'reports', repId), {
        id: repId,
        reporterId: currentUser.userId,
        reporterName: currentUser.displayName || 'Ka-Pabili',
        reporterRole,
        targetUserId,
        targetName: targetName.trim() || 'User',
        targetEmail: targetUser?.email ?? '',
        targetPhone: targetUser?.phone ?? '',
        targetRole,
        orderId,
        reason,
        details: details.trim(),
        status: ReportStatus.PENDING,
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Report submitted to Town Admin for review.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${repId}`);
    }
  };

  const recordAdminLog = (action: string, target: string, details = '') => {
    if (!currentUser) return;
    const logId = uid('log');
    void setDoc(doc(db, 'adminLogs', logId), {
      id: logId,
      adminUid: currentUser.userId,
      adminEmail: currentUser.email,
      action: action.slice(0, 100),
      target: target.slice(0, 160),
      details: details.slice(0, 400),
      createdAt: serverTimestamp(),
    }).catch((err) => {
      console.warn('Admin audit log skipped:', err);
    });
  };

  const handleAdminApproveUser = async (user: UserProfile) => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', user.userId), {
        approvalStatus: ApprovalStatus.APPROVED,
        rejectionOrBanReason: '',
        updatedAt: serverTimestamp(),
      });
      if (
        user.registeredRole === DashboardRole.MERCHANT &&
        !stores.some((s) => s.ownerId === user.userId)
      ) {
        const newStore = buildApprovedMerchantStore(
          user,
          pricingConfig.defaultDeliveryFee
        );
        batch.set(doc(db, 'stores', newStore.id), {
          ...newStore,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (
        user.registeredRole === DashboardRole.RIDER &&
        !riders.some((r) => r.userId === user.userId)
      ) {
        const hasPin = DingalanGeo.isInsideDingalan(user.pinLat, user.pinLng);
        const bLat = hasPin ? user.pinLat : DingalanGeo.CENTER_LAT;
        const bLng = hasPin ? user.pinLng : DingalanGeo.CENTER_LNG;
        const newRider: RiderProfile = {
          id: user.userId,
          userId: user.userId,
          riderName: user.displayName || 'Ka-Rider',
          vehicleType: 'Motorcycle',
          plateOrTag: 'Dingalan Rider',
          barangay: user.barangay || 'Brgy. Poblacion (Town Proper)',
          baseLat: bLat,
          baseLng: bLng,
          online: true,
          currentLat: bLat,
          currentLng: bLng,
          completedDeliveries: 0,
          totalEarnings: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        batch.set(doc(db, 'riders', user.userId), {
          ...newRider,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      recordAdminLog(
        'APPROVE_USER',
        `${user.displayName} (${user.registeredRole})`,
        user.email
      );
      showToast(`${user.displayName} (${user.registeredRole}) approved!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.userId}`);
    }
  };

  const handleAdminRejectUser = async (user: UserProfile, reason: string) => {
    const cleanReason =
      reason.trim() ||
      'Registration details did not meet Dingalan verification.';
    try {
      await updateDoc(doc(db, 'users', user.userId), {
        approvalStatus: ApprovalStatus.REJECTED,
        rejectionOrBanReason: cleanReason,
        updatedAt: serverTimestamp(),
      });
      showToast(`${user.displayName} registration declined.`);
      recordAdminLog(
        'REJECT_USER',
        `${user.displayName} (${user.registeredRole})`,
        cleanReason
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.userId}`);
    }
  };

  const handleAdminApproveBanReport = async (
    report: ConductReport,
    targetUser: UserProfile | null,
    fallbackEmail: string,
    fallbackPhone: string,
    adminNote: string
  ) => {
    if (!currentUser) return;
    const emailToBan = (targetUser?.email || fallbackEmail).trim();
    const phoneToBan = DingalanGeo.normalizePhoneNumber(
      targetUser?.phone || fallbackPhone
    );
    const reasonText = `${report.reason}: ${adminNote.trim() || report.details}`;

    try {
      const batch = writeBatch(db);
      if (emailToBan.includes('@')) {
        const emailKey = DingalanGeo.banKeyForEmail(emailToBan);
        batch.set(doc(db, 'bans', emailKey), {
          id: emailKey,
          banType: 'EMAIL',
          normalizedValue: DingalanGeo.normalizeEmail(emailToBan),
          originalValue: emailToBan,
          targetUserId: report.targetUserId,
          targetName: report.targetName,
          targetRole: report.targetRole,
          reason: reasonText,
          reportId: report.id,
          bannedBy: currentUser.userId,
          createdAt: serverTimestamp(),
        });
      }
      if (phoneToBan.length >= 7) {
        const phoneKey = DingalanGeo.banKeyForPhone(phoneToBan);
        batch.set(doc(db, 'bans', phoneKey), {
          id: phoneKey,
          banType: 'PHONE',
          normalizedValue: phoneToBan,
          originalValue: phoneToBan,
          targetUserId: report.targetUserId,
          targetName: report.targetName,
          targetRole: report.targetRole,
          reason: reasonText,
          reportId: report.id,
          bannedBy: currentUser.userId,
          createdAt: serverTimestamp(),
        });
      }
      if (allUsers.some((u) => u.userId === report.targetUserId)) {
        batch.update(doc(db, 'users', report.targetUserId), {
          approvalStatus: ApprovalStatus.BANNED,
          rejectionOrBanReason: reasonText,
          updatedAt: serverTimestamp(),
        });
      }
      if (report.targetRole === DashboardRole.MERCHANT) {
        stores
          .filter((s) => s.ownerId === report.targetUserId)
          .forEach((s) => {
            batch.update(doc(db, 'stores', s.id), {
              approved: false,
              openStatus: false,
              updatedAt: serverTimestamp(),
            });
          });
      } else if (report.targetRole === DashboardRole.RIDER) {
        riders
          .filter((r) => r.userId === report.targetUserId)
          .forEach((r) => {
            batch.update(doc(db, 'riders', r.id), {
              online: false,
              updatedAt: serverTimestamp(),
            });
          });
      }
      batch.update(doc(db, 'reports', report.id), {
        status: ReportStatus.APPROVED_BANNED,
        targetEmail: emailToBan,
        targetPhone: phoneToBan,
        adminNote: adminNote.trim() || 'Approved ban on email & cellphone.',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      recordAdminLog(
        'BAN_USER',
        `${report.targetName} (${report.targetRole})`,
        reasonText
      );
      showToast('Approved! Email & cellphone banned in system.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `reports/${report.id}`);
    }
  };

  const handleAdminDismissReport = async (
    reportId: string,
    adminNote: string
  ) => {
    try {
      await updateDoc(doc(db, 'reports', reportId), {
        status: ReportStatus.DISMISSED,
        adminNote: adminNote.trim() || 'Dismissed by Town Admin.',
        updatedAt: serverTimestamp(),
      });
      showToast('Report dismissed.');
      recordAdminLog('DISMISS_REPORT', reportId, adminNote.trim() || 'Dismissed');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
    }
  };

  const handleAdminToggleStoreApproved = async (store: Store) => {
    const nextApproved = !store.approved;
    try {
      await updateDoc(doc(db, 'stores', store.id), {
        approved: nextApproved,
        updatedAt: serverTimestamp(),
      });
      showToast(nextApproved ? 'Store approved' : 'Store suspended');
      recordAdminLog(
        nextApproved ? 'APPROVE_STORE' : 'SUSPEND_STORE',
        store.name,
        `storeId=${store.id}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${store.id}`);
    }
  };

  const handleUpdatePricingConfig = async (
    nextPricing: DeliveryPricingConfig,
    applyPadalaBaseToAllStores: boolean
  ) => {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'config', 'app'), {
        ...nextPricing,
        barangayPins,
        storeCategories,
        updatedAt: serverTimestamp(),
      });
      if (applyPadalaBaseToAllStores) {
        stores.forEach((s) => {
          batch.update(doc(db, 'stores', s.id), {
            deliveryFee: nextPricing.defaultDeliveryFee,
            updatedAt: serverTimestamp(),
          });
        });
      }
      await batch.commit();
      showToast(
        applyPadalaBaseToAllStores
          ? `Pricing saved & all stores updated to ₱${nextPricing.defaultDeliveryFee} Padala base.`
          : 'Padala, Pasabay, and Pasuyo pricing saved!'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/app');
    }
  };

  const handleUpdateBarangayPins = async (pins: DingalanBarangay[]) => {
    try {
      await setDoc(doc(db, 'config', 'app'), {
        ...pricingConfig,
        barangayPins: pins,
        storeCategories,
        updatedAt: serverTimestamp(),
      });
      showToast(`Saved ${pins.length} accurate Dingalan barangay pins!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/app');
    }
  };

  const handleUpdateStoreCategories = async (categories: string[]) => {
    const cleanCats = Array.from(
      new Set(categories.map((c) => c.trim()).filter(Boolean))
    );
    const finalCats =
      cleanCats.length > 0 ? cleanCats : DEFAULT_STORE_CATEGORIES;
    try {
      await setDoc(doc(db, 'config', 'app'), {
        ...pricingConfig,
        barangayPins,
        storeCategories: finalCats,
        updatedAt: serverTimestamp(),
      });
      showToast(`Saved ${finalCats.length} merchant store categories!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/app');
    }
  };

  const handleCreateVoucherOffer = async (params: {
    title: string;
    category: string;
    pointsCost: number;
    description: string;
    imageData?: string;
  }) => {
    const offerId = uid('vo');
    try {
      await setDoc(doc(db, 'voucherOffers', offerId), {
        id: offerId,
        title: params.title.trim(),
        category: params.category.trim(),
        pointsCost: params.pointsCost,
        description: params.description.trim(),
        imageData: params.imageData || '',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Voucher offer "${params.title}" published!`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `voucherOffers/${offerId}`
      );
    }
  };

  const handleToggleVoucherOffer = async (offer: VoucherOffer) => {
    try {
      await updateDoc(doc(db, 'voucherOffers', offer.id), {
        active: !offer.active,
        updatedAt: serverTimestamp(),
      });
      showToast(offer.active ? 'Voucher offer paused.' : 'Voucher offer activated.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `voucherOffers/${offer.id}`
      );
    }
  };

  const handleDeleteVoucherOffer = async (offerId: string) => {
    try {
      await deleteDoc(doc(db, 'voucherOffers', offerId));
      showToast('Voucher offer deleted.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `voucherOffers/${offerId}`
      );
    }
  };

  const handleUpdateStoreDeliveryFee = async (storeId: string, fee: number) => {
    const cleanFee = Math.max(0, Math.round(fee));
    try {
      await updateDoc(doc(db, 'stores', storeId), {
        deliveryFee: cleanFee,
        updatedAt: serverTimestamp(),
      });
      showToast(`Store delivery fee updated to ₱${cleanFee}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${storeId}`);
    }
  };

  const handleUpdateStoreServiceFee = async (storeId: string, feePerOrder: number) => {
    const cleanFee = Math.max(0, Math.min(5000, Number(feePerOrder.toFixed(2))));
    try {
      await updateDoc(doc(db, 'stores', storeId), {
        serviceFeePerOrder: cleanFee,
        updatedAt: serverTimestamp(),
      });
      showToast(`Service Fee per order set to ₱${cleanFee.toFixed(2)}.`);
      const sName = stores.find((s) => s.id === storeId)?.name || storeId;
      recordAdminLog('UPDATE_SERVICE_FEE', sName, `₱${cleanFee.toFixed(2)}/order`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${storeId}`);
    }
  };

  const handleMarkStoreServiceFeeRemitted = async (storeId: string) => {
    try {
      await updateDoc(doc(db, 'stores', storeId), {
        serviceFeeRemittedAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
      const sName = stores.find((s) => s.id === storeId)?.name || storeId;
      recordAdminLog('MARK_REMITTED', sName, 'Reset unremitted balance to ₱0.00');
      showToast('Store Service Fee marked as remitted (reset to ₱0.00).');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${storeId}`);
    }
  };

  const handleToggleDeliveryMethodEnabled = async (
    method: 'PASABAY' | 'PASUYO',
    enabled: boolean
  ) => {
    const nextPricing: DeliveryPricingConfig = {
      ...pricingConfig,
      pasabayEnabled:
        method === 'PASABAY' ? enabled : pricingConfig.pasabayEnabled !== false,
      pasuyoEnabled:
        method === 'PASUYO' ? enabled : pricingConfig.pasuyoEnabled !== false,
    };
    try {
      await setDoc(doc(db, 'config', 'app'), {
        ...nextPricing,
        barangayPins,
        storeCategories,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `${method === 'PASABAY' ? 'Pasabay' : 'Pasuyo'} delivery turned ${
          enabled ? 'ON' : 'OFF'
        }.`
      );
      recordAdminLog(
        'TOGGLE_DELIVERY_METHOD',
        method,
        enabled ? 'Turned ON' : 'Turned OFF'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/app');
    }
  };

  const handleUpdateDashboardBanner = async (
    target: BannerTargetKey,
    imageData: string
  ) => {
    try {
      await setDoc(doc(db, 'banners', target), {
        imageData,
        updatedAt: serverTimestamp(),
      });
      const label = target === 'LANDING_HERO' ? 'Log In / Landing' : target;
      showToast(`${label} display picture updated!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `banners/${target}`);
    }
  };

  const handleResetDashboardBanner = async (target: BannerTargetKey) => {
    try {
      await deleteDoc(doc(db, 'banners', target));
      const label = target === 'LANDING_HERO' ? 'Log In / Landing' : target;
      showToast(`${label} display picture reset to default.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `banners/${target}`);
    }
  };

  // --- Support Tickets & Chat ---
  const handleCreateSupportTicket = async (
    category: string,
    subject: string,
    initialMessage: string
  ) => {
    if (!currentUser) return;
    const tId = uid('tkt');
    const msgId = uid('msg');
    const role =
      currentUser.registeredRole === 'UNASSIGNED'
        ? DashboardRole.CUSTOMER
        : currentUser.registeredRole;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'tickets', tId), {
        id: tId,
        userId: currentUser.userId,
        userName: currentUser.displayName || 'Ka-Pabili',
        userRole: role,
        category,
        subject: subject.trim(),
        status: TicketStatus.OPEN,
        lastMessage: initialMessage.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'tickets', tId, 'messages', msgId), {
        id: msgId,
        ticketOwnerId: currentUser.userId,
        senderId: currentUser.userId,
        senderName: currentUser.displayName || 'Ka-Pabili',
        senderRole: role,
        text: initialMessage.trim(),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('Support ticket created! Chat is live.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tickets/${tId}`);
    }
  };

  const handleSendSupportMessage = async (
    ticket: SupportTicket,
    text: string,
    asAdmin: boolean
  ) => {
    if (!currentUser) return;
    const senderRole = asAdmin
      ? DashboardRole.ADMIN
      : currentUser.registeredRole === 'UNASSIGNED'
      ? DashboardRole.CUSTOMER
      : currentUser.registeredRole;
    const senderName = asAdmin
      ? 'Pabili Po Tech Support'
      : currentUser.displayName || 'Ka-Pabili';
    const msgId = uid('msg');
    const nextStatus =
      asAdmin && ticket.status === TicketStatus.OPEN
        ? TicketStatus.IN_PROGRESS
        : ticket.status;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'tickets', ticket.id, 'messages', msgId), {
        id: msgId,
        ticketOwnerId: ticket.userId,
        senderId: currentUser.userId,
        senderName,
        senderRole,
        text: text.trim(),
        createdAt: serverTimestamp(),
      });
      const ticketPatch: Record<string, unknown> = {
        lastMessage: text.trim(),
        updatedAt: serverTimestamp(),
      };
      if (nextStatus !== ticket.status) {
        ticketPatch.status = nextStatus;
      }
      batch.update(doc(db, 'tickets', ticket.id), ticketPatch);
      await batch.commit();
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `tickets/${ticket.id}/messages/${msgId}`
      );
    }
  };

  const handleUpdateTicketStatusAdmin = async (
    ticketId: string,
    status: TicketStatus
  ) => {
    try {
      await updateDoc(doc(db, 'tickets', ticketId), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(`Ticket marked ${TICKET_STATUS_LABELS[status]}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticketId}`);
    }
  };

  const handleSaveProfilePin = async (
    name: string,
    fullAddress: string,
    barangay: string,
    phone: string,
    pinLat: number,
    pinLng: number
  ) => {
    if (!currentUser) return;
    const cleanPhone = DingalanGeo.normalizePhoneNumber(phone);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', currentUser.userId), {
        displayName: name.trim(),
        fullAddress: fullAddress.trim(),
        barangay: barangay.trim(),
        phone: cleanPhone,
        pinLat,
        pinLng,
        insideDingalan: true,
        updatedAt: serverTimestamp(),
      });
      if (currentUser.registeredRole === DashboardRole.MERCHANT) {
        stores
          .filter((s) => s.ownerId === currentUser.userId && s.approved)
          .forEach((s) => {
            batch.update(doc(db, 'stores', s.id), {
              barangay: barangay.trim(),
              storeLat: pinLat,
              storeLng: pinLng,
              updatedAt: serverTimestamp(),
            });
          });
      }
      await batch.commit();
      showToast('Dingalan profile & pin saved.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `users/${currentUser.userId}`
      );
    }
  };

  const handleEnableNotifications = async () => {
    const res = await requestDeviceNotificationPermission();
    setNotifPerm(res);
    if (res === 'granted') {
      showToast('Mobile notifications enabled!');
    } else if (res === 'denied') {
      showToast('Notifications blocked in browser settings.');
    }
  };

  // --- Loading Splash ---
  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[#F3F9FF] flex flex-col items-center justify-center p-5 gap-3">
        <img
          src="/assets/aistudio/Podkova_3ce4c640.png"
          alt="Pabili Po logo"
          className="w-20 h-20 rounded-full bg-white p-1 object-contain shadow-sm border border-[#BDDDF4]"
        />
        <Loader2 className="w-7 h-7 text-[#0284C7] animate-spin" />
        <p className="text-sm font-semibold text-[#4B6882]">
          Connecting to Pabili Po...
        </p>
      </div>
    );
  }

  // --- Screen Routing ---
  if (unregisteredEmail) {
    return (
      <div className="min-h-screen bg-[#F3F9FF] flex flex-col">
        <div className="flex-1">
          <UnregisteredAccountNoticeScreen
            displayName={firebaseUser?.displayName || 'Ka-Pabili'}
            email={unregisteredEmail}
            onBackToLandingRegister={() => setUnregisteredEmail(null)}
          />
        </div>
        <footer className="py-4 px-4 text-center text-xs text-[#4B6882] border-t border-[#BDDDF4]/60 bg-white/70">
          © 2027 Alpuerto Tek. All rights reserved.
        </footer>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#F3F9FF] flex flex-col">
        <div className="flex-1">
          <AuthScreen
            landingBannerImageData={dashboardBanners.LANDING_HERO}
            barangays={barangayPins}
            storeCategories={storeCategories}
            liveStats={liveStats}
            signedInGoogleUser={
              firebaseUser
                ? {
                    email: firebaseUser.email || '',
                    displayName: firebaseUser.displayName || '',
                  }
                : null
            }
            onSubmitRegistration={handleSubmitRegistration}
            onGoogleSignIn={handleGoogleSignIn}
          />
        </div>
        <footer className="py-4 px-4 text-center text-xs text-[#4B6882] border-t border-[#BDDDF4]/60 bg-white/70">
          © 2027 Alpuerto Tek. All rights reserved.
        </footer>
      </div>
    );
  }

  const effectiveApproval = currentUser.approvalStatus;
  const showEditPinAction =
    !isAdmin &&
    effectiveApproval === ApprovalStatus.APPROVED &&
    (currentUser.registeredRole === DashboardRole.CUSTOMER ||
      currentUser.registeredRole === DashboardRole.MERCHANT);

  const subtitle = isAdmin
    ? `Admin • ${currentUser.email}`
    : effectiveApproval === ApprovalStatus.APPROVED
    ? `${currentUser.displayName} (${currentUser.registeredRole}) • ${currentUser.barangay}`
    : `${currentUser.displayName} • ${effectiveApproval}`;

  const myTickets = tickets.filter((t) => t.userId === currentUser.userId);
  const activeTicket =
    tickets.find((t) => t.id === activeTicketId) ?? null;

  return (
    <div className="min-h-dvh flex flex-col bg-[#F3F9FF] text-[#0F2438]">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#BDDDF4] px-4 flex items-center shadow-[0_1px_8px_-4px_rgba(15,36,56,0.12)]">
        <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/Podkova_3ce4c640.png"
              alt="Pabili Po logo"
              className="w-9 h-9 rounded-full bg-white p-0.5 object-contain border border-[#BDDDF4] shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-[#0284C7] leading-tight truncate">
                Pabili Po • Dingalan
              </h1>
              <p className="text-[11px] text-[#4B6882] truncate leading-tight">
                {subtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <PWAInstallButton />
            {notifPerm === 'default' && !isAdmin && (
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                className="px-2.5 py-1.5 rounded-xl bg-[#E0F2FE] hover:bg-[#D9EEFC] text-[#0284C7] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                title="Enable Phone Alerts"
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Enable Alerts</span>
              </button>
            )}
            {showEditPinAction && (
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="p-2 rounded-xl hover:bg-[#E6F3FD] text-[#0284C7] cursor-pointer"
                title="Edit Dingalan Location & Profile"
                aria-label="Edit Dingalan Location & Profile"
              >
                <MapPin className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="p-2 rounded-xl hover:bg-[#E6F3FD] text-[#0F2438] cursor-pointer"
              title="Log Out"
              aria-label="Log Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Role Router */}
      <main className="flex-1">
        {isAdmin ? (
          <AdminDashboard
            isAdmin={true}
            userEmail={currentUser.email}
            dashboardBanners={dashboardBanners}
            pricingConfig={pricingConfig}
            barangayPins={barangayPins}
            storeCategories={storeCategories}
            voucherOffers={voucherOffers}
            allUsers={allUsers}
            allReports={reports}
            allBans={bans}
            stores={storesWithLiveRatings}
            products={products}
            allOrders={orders}
            allRiders={riders}
            reviews={reviews}
            allTickets={tickets}
            adminLogs={adminLogs}
            onApproveUser={handleAdminApproveUser}
            onRejectUser={handleAdminRejectUser}
            onApproveBanReport={handleAdminApproveBanReport}
            onDismissReport={handleAdminDismissReport}
            onToggleStoreApproved={handleAdminToggleStoreApproved}
            onUpdatePricingConfig={handleUpdatePricingConfig}
            onToggleDeliveryMethodEnabled={handleToggleDeliveryMethodEnabled}
            onUpdateStoreDeliveryFee={handleUpdateStoreDeliveryFee}
            onUpdateStoreServiceFee={handleUpdateStoreServiceFee}
            onMarkStoreServiceFeeRemitted={handleMarkStoreServiceFeeRemitted}
            onUpdateBarangayPins={handleUpdateBarangayPins}
            onUpdateStoreCategories={handleUpdateStoreCategories}
            onCreateVoucherOffer={handleCreateVoucherOffer}
            onToggleVoucherOffer={handleToggleVoucherOffer}
            onDeleteVoucherOffer={handleDeleteVoucherOffer}
            onUpdateDashboardBanner={handleUpdateDashboardBanner}
            onResetDashboardBanner={handleResetDashboardBanner}
            onOpenTicket={(t) => setActiveTicketId(t.id)}
          />
        ) : activeBan || effectiveApproval === ApprovalStatus.BANNED ? (
          <ApprovalGateStatusScreen
            profile={currentUser}
            banRecord={activeBan}
            tickets={myTickets}
            onCreateTicket={handleCreateSupportTicket}
            onOpenTicket={(t) => setActiveTicketId(t.id)}
            onSignOut={() => setShowLogoutConfirm(true)}
          />
        ) : currentUser.registeredRole === DashboardRole.MERCHANT ? (
          <MerchantDashboard
            currentUserId={currentUser.userId}
            userProfile={currentUser}
            approvalStatus={effectiveApproval}
            rejectionReason={currentUser.rejectionOrBanReason}
            bannerImageData={dashboardBanners[DashboardRole.MERCHANT]}
            barangays={barangayPins}
            stores={storesWithLiveRatings}
            products={products}
            riders={riders}
            merchantOrders={orders.filter(
              (o) => o.storeOwnerId === currentUser.userId
            )}
            reviews={reviews}
            tickets={myTickets}
            onToggleStoreOpen={handleToggleStoreOpen}
            onAddCategory={handleAddStoreCategory}
            onDeleteCategory={handleDeleteStoreCategory}
            onSetCategoryPromo={handleSetCategoryPromo}
            onCreateProduct={handleCreateProduct}
            onUpdateProduct={handleUpdateProduct}
            onSaveProductOrder={handleSaveProductOrder}
            onDeleteProduct={handleDeleteProduct}
            onAcceptOrderForCall={handleAcceptOrderForCall}
            onConfirmOrderCallResult={handleConfirmOrderCallResult}
            onDeclineOrder={handleDeclineOrder}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onStageOrderToBatch={handleStageOrderToBatch}
            onTriggerRiderSearch={handleTriggerRiderSearch}
            onDispatchPasabayBatch={handleDispatchPasabayBatch}
            onFollowUpRider={handleMerchantFollowUpRider}
            onReplyToReview={handleReplyToReview}
            onCreateTicket={handleCreateSupportTicket}
            onOpenTicket={(t) => setActiveTicketId(t.id)}
          />
        ) : currentUser.registeredRole === DashboardRole.RIDER ? (
          <RiderDashboard
            defaultRiderName={currentUser.displayName || 'Ka-Rider'}
            approvalStatus={effectiveApproval}
            rejectionReason={currentUser.rejectionOrBanReason}
            bannerImageData={dashboardBanners[DashboardRole.RIDER]}
            barangays={barangayPins}
            riderProfile={
              riders.find((r) => r.userId === currentUser.userId) ?? null
            }
            offeredJobs={offeredRiderOrders}
            assignedOrders={assignedRiderOrders}
            tickets={myTickets}
            onSaveRiderProfile={handleSaveRiderProfile}
            onToggleOnline={handleToggleRiderOnline}
            onClaimJob={handleClaimJob}
            onDeclineJobOffer={handleDeclineJobOffer}
            onUpdateTracking={handleUpdateRiderTracking}
            onReportUser={(uidTarget, name, role, ordId, reason, details) =>
              handleReportUser(
                DashboardRole.RIDER,
                uidTarget,
                name,
                role,
                ordId,
                reason,
                details
              )
            }
            onCreateTicket={handleCreateSupportTicket}
            onOpenTicket={(t) => setActiveTicketId(t.id)}
          />
        ) : (
          <CustomerDashboard
            userProfile={currentUser}
            approvalStatus={effectiveApproval}
            rejectionReason={currentUser.rejectionOrBanReason}
            bannerImageData={dashboardBanners[DashboardRole.CUSTOMER]}
            pricingConfig={pricingConfig}
            storeCategories={storeCategories}
            claimedReferralCode={claimedReferralCode}
            stores={storesWithLiveRatings}
            products={products}
            riders={riders}
            orders={orders.filter((o) => o.customerId === currentUser.userId)}
            reviews={reviews}
            voucherOffers={voucherOffers}
            userVouchers={userVouchers}
            tickets={myTickets}
            cart={cart}
            onAddToCart={handleAddToCart}
            onDecrementCart={handleDecrementCart}
            onUpdateCartSauce={handleUpdateCartSauce}
            onClearCart={() => setCart([])}
            onPlaceOrder={handlePlaceOrder}
            onReorderOrder={handleReorderCancelledOrder}
            onCancelOrder={handleCustomerCancelOrder}
            onDeleteCancelledOrder={handleCustomerDeleteCancelledOrder}
            onFollowUpOrder={handleCustomerFollowUp}
            onSubmitReview={handleSubmitReview}
            onSkipReview={handleSkipReview}
            onBuyVoucher={handleBuyVoucher}
            onReportUser={(uidTarget, name, role, ordId, reason, details) =>
              handleReportUser(
                DashboardRole.CUSTOMER,
                uidTarget,
                name,
                role,
                ordId,
                reason,
                details
              )
            }
            onCreateTicket={handleCreateSupportTicket}
            onOpenTicket={(t) => setActiveTicketId(t.id)}
          />
        )}
      </main>

      {/* Copyright Footer */}
      <footer className="py-4 px-4 text-center text-xs text-[#4B6882] border-t border-[#BDDDF4]/60 bg-white/80">
        © 2027 Alpuerto Tek. All rights reserved.
      </footer>

      {/* Support Chatbox Overlay */}
      {activeTicket && (
        <TicketChatboxOverlay
          ticket={activeTicket}
          messages={activeTicketMessages}
          currentUserId={currentUser.userId}
          isAdminMode={isAdmin}
          onBack={() => setActiveTicketId(null)}
          onSendMessage={(text) =>
            handleSendSupportMessage(activeTicket, text, isAdmin)
          }
          onUpdateStatusAdmin={(st) =>
            handleUpdateTicketStatusAdmin(activeTicket.id, st)
          }
        />
      )}

      {/* Dingalan Profile & Pin Editor Modal */}
      {showProfileModal && (
        <ProfilePinModal
          userProfile={currentUser}
          barangays={barangayPins}
          onDismiss={() => setShowProfileModal(false)}
          onSave={(name, fullAddress, barangay, phone, lat, lng) => {
            void handleSaveProfilePin(
              name,
              fullAddress,
              barangay,
              phone,
              lat,
              lng
            );
            setShowProfileModal(false);
          }}
        />
      )}

      {/* Log Out Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-xl space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-full bg-[#E0F2FE] flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5 text-[#0284C7]" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F2438]">
                  Confirm Log Out
                </h3>
                <p className="text-xs text-[#4B6882]">
                  {currentUser.displayName || currentUser.email}
                </p>
              </div>
            </div>
            <p className="text-sm text-[#4B6882]">
              Are you sure you want to log out of your Pabili Po account?
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Yes, Log Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast / Snackbar */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#0A2540] text-white text-xs sm:text-sm font-semibold shadow-lg max-w-[90vw] text-center">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

function ProfilePinModal({
  userProfile,
  barangays,
  onDismiss,
  onSave,
}: {
  userProfile: UserProfile;
  barangays: DingalanBarangay[];
  onDismiss: () => void;
  onSave: (
    name: string,
    fullAddress: string,
    barangay: string,
    phone: string,
    lat: number,
    lng: number
  ) => void;
}) {
  const validInitial = DingalanGeo.isInsideDingalan(
    userProfile.pinLat,
    userProfile.pinLng
  );
  const [name, setName] = useState(userProfile.displayName);
  const [phone, setPhone] = useState(userProfile.phone);
  const [fullAddress, setFullAddress] = useState(userProfile.fullAddress);
  const [barangay, setBarangay] = useState(
    userProfile.barangay || 'Brgy. Poblacion (Town Proper)'
  );
  const [pinLat, setPinLat] = useState(
    validInitial ? userProfile.pinLat : DingalanGeo.CENTER_LAT
  );
  const [pinLng, setPinLng] = useState(
    validInitial ? userProfile.pinLng : DingalanGeo.CENTER_LNG
  );
  const [insideDingalan, setInsideDingalan] = useState(
    DingalanGeo.isInsideDingalan(
      validInitial ? userProfile.pinLat : DingalanGeo.CENTER_LAT,
      validInitial ? userProfile.pinLng : DingalanGeo.CENTER_LNG
    )
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-5 shadow-xl space-y-3 max-h-[90vh] overflow-y-auto">
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Dingalan Profile &amp; Pin
        </h3>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Cellphone Number
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Full Address in Dingalan
          </label>
          <textarea
            rows={2}
            value={fullAddress}
            onChange={(e) => setFullAddress(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>
        <DingalanMapPinPicker
          barangays={barangays}
          pinnedLat={pinLat}
          pinnedLng={pinLng}
          pinLabel="My Dingalan Pin"
          onPinChanged={(lat, lng, nearestBrgy, inside) => {
            setPinLat(lat);
            setPinLng(lng);
            setBarangay(nearestBrgy);
            setInsideDingalan(inside);
          }}
        />
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={
              !name.trim() || fullAddress.trim().length < 3 || !insideDingalan
            }
            onClick={() =>
              onSave(name, fullAddress, barangay, phone, pinLat, pinLng)
            }
            className="px-4 py-2 rounded-xl text-sm font-bold bg-[#0284C7] text-white disabled:opacity-40 cursor-pointer"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
