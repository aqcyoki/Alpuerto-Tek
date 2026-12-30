import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BellRing,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  FolderPlus,
  Headset,
  ImagePlus,
  Layers,
  Package,
  Pencil,
  PhoneCall,
  Plus,
  Radio,
  Route,
  Tag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  DashboardBannerImage,
  KpiCard,
  PendingApprovalBanner,
  ProductThumbnail,
  ReviewItemCard,
  StatusBadge,
} from '../components/CommonComponents';
import {
  MerchantShopPreviewTab,
  PackagePromoDialog,
} from '../components/MerchantShopPreview';
import {
  encodeImageFileToDataUrl,
  getBaseRouteName,
  getRouteBucketIndex,
  MAX_BATCH_ORDERS,
} from '../data/pabiliStore';
import { DingalanBarangay } from '../geo/dingalanGeo';
import {
  ApprovalStatus,
  calculateStoreServiceFee,
  exportCsvFile,
  formatPeso,
  Order,
  OrderStatus,
  Product,
  Review,
  RiderProfile,
  sortProductsForDisplay,
  Store,
  SupportTicket,
  UserProfile,
} from '../types/pabili';
import { SupportTicketsHub } from './SupportChatScreen';

const SAUCE_PRESETS = [
  'Gravy',
  'Chili Oil',
  'Soy-Calamansi',
  'Spiced Vinegar',
  'Ketchup',
  'Cheese Sauce',
  'Mayo-Garlic',
];

export function MerchantDashboard({
  currentUserId,
  userProfile,
  approvalStatus,
  rejectionReason = '',
  bannerImageData,
  barangays,
  stores,
  products,
  riders,
  merchantOrders,
  reviews,
  tickets,
  onToggleStoreOpen,
  onAddCategory,
  onDeleteCategory,
  onCreateProduct,
  onUpdateProduct,
  onSaveProductOrder,
  onDeleteProduct,
  onAcceptOrderForCall,
  onConfirmOrderCallResult,
  onDeclineOrder,
  onUpdateOrderStatus,
  onStageOrderToBatch,
  onTriggerRiderSearch,
  onDispatchPasabayBatch,
  onFollowUpRider,
  onReplyToReview,
  onCreateTicket,
  onOpenTicket,
}: {
  currentUserId: string;
  userProfile: UserProfile | null;
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  bannerImageData?: string;
  barangays: DingalanBarangay[];
  stores: Store[];
  products: Product[];
  riders: RiderProfile[];
  merchantOrders: Order[];
  reviews: Review[];
  tickets: SupportTicket[];
  onToggleStoreOpen: (store: Store) => void;
  onAddCategory: (storeId: string, categoryName: string) => void;
  onDeleteCategory: (storeId: string, categoryName: string) => void;
  onCreateProduct: (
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
  ) => void;
  onUpdateProduct: (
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
  ) => void;
  onSaveProductOrder: (
    storeId: string,
    orderedProductIds: string[],
    orderedCategories?: string[]
  ) => Promise<boolean>;
  onDeleteProduct: (productId: string) => void;
  onAcceptOrderForCall: (orderId: string) => void;
  onConfirmOrderCallResult: (orderId: string, contacted: boolean) => void;
  onDeclineOrder: (orderId: string, reason?: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus, note: string) => void;
  onStageOrderToBatch: (orderId: string, routeName: string) => void;
  onTriggerRiderSearch: (orderId: string) => void;
  onDispatchPasabayBatch: (batchOrders: Order[], rotateCurrent?: boolean) => void;
  onFollowUpRider: (orderId: string, note: string) => void;
  onReplyToReview: (reviewId: string, reply: string) => void;
  onCreateTicket: (category: string, subject: string, initialMessage: string) => void;
  onOpenTicket: (ticket: SupportTicket) => void;
}) {
  const activeStore = stores.find((s) => s.ownerId === currentUserId) ?? null;
  const isAccountApproved = approvalStatus === ApprovalStatus.APPROVED;
  const isStoreDeactivatedByAdmin = Boolean(activeStore && !activeStore.approved);
  const canOperateStore = isAccountApproved && !isStoreDeactivatedByAdmin;

  // 0 = Orders, 1 = Batch Order (Pasabay), 2 = Menu, 3 = Shop Preview, 4 = Sales Report, 5 = Reviews, 6 = Support
  const [selectedTab, setSelectedTab] = useState<0 | 1 | 2 | 3 | 4 | 5 | 6>(0);
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<string>('All');
  const [reviewCategoryTab, setReviewCategoryTab] = useState<string>('All');
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [showAddCategoryForm, setShowAddCategoryForm] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);
  const [routeSelectionByOrder, setRouteSelectionByOrder] = useState<
    Record<string, string>
  >({});

  const [showAddProductDialog, setShowAddProductDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showPackagePromoDialog, setShowPackagePromoDialog] = useState(false);
  const [editingPackagePromo, setEditingPackagePromo] =
    useState<Product | null>(null);
  const [replyingReview, setReplyingReview] = useState<Review | null>(null);
  const [followUpOrder, setFollowUpOrder] = useState<Order | null>(null);
  const [decliningOrder, setDecliningOrder] = useState<Order | null>(null);
  const [decliningReason, setDecliningReason] = useState<string>(
    'Cancelled by store'
  );
  const [confirmingContactOrder, setConfirmingContactOrder] =
    useState<Order | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const displayStore: Store = activeStore ?? {
    id: `preview_${currentUserId}`,
    ownerId: currentUserId,
    name: userProfile?.storeName || `${userProfile?.displayName || 'My'} Store`,
    category: userProfile?.storeCategory || 'Carinderia',
    businessPermitNumber: userProfile?.businessPermitNumber || '',
    menuCategories: [],
    categoryPromos: {},
    description: userProfile?.fullAddress || 'Waiting for Admin Approval',
    barangay: userProfile?.barangay || 'Brgy. Poblacion (Town Proper)',
    prepTimeMins: 20,
    deliveryFee: 35,
    storeLat: 15.3885,
    storeLng: 121.3925,
    openStatus: false,
    approved: false,
    ratingAvg: 0,
    ratingCount: 0,
    createdAt: 0,
    updatedAt: 0,
  };

  const storeProducts = useMemo(
    () =>
      sortProductsForDisplay(
        products.filter((p) => p.storeId === displayStore.id)
      ),
    [products, displayStore.id]
  );
  const storeOrders = activeStore
    ? merchantOrders.filter(
        (o) => o.storeId === activeStore.id || o.storeOwnerId === currentUserId
      )
    : merchantOrders;
  // Orders tab ONLY holds live/active orders; DELIVERED and CANCELLED go to Sales Report
  const activeOrders = useMemo(
    () =>
      storeOrders.filter(
        (o) =>
          o.status !== OrderStatus.DELIVERED &&
          o.status !== OrderStatus.CANCELLED
      ),
    [storeOrders]
  );
  const pasabayActiveOrders = useMemo(
    () => activeOrders.filter((o) => o.deliveryMethod === 'PASABAY'),
    [activeOrders]
  );
  const defaultRouteForOrder = (order: Order): string => {
    if (order.batchRouteName && order.batchRouteName.trim()) {
      return order.batchRouteName.trim();
    }
    const addrLower = (order.deliveryAddress || '').toLowerCase();
    const matched = barangays.find((b) => {
      const clean = b.name.toLowerCase().replace('brgy.', '').trim();
      return (
        addrLower.includes(b.name.toLowerCase()) ||
        (clean && addrLower.includes(clean))
      );
    });
    return matched?.name || barangays[0]?.name || 'Brgy. Poblacion (Town Proper)';
  };
  const deliveredOrders = useMemo(
    () => storeOrders.filter((o) => o.status === OrderStatus.DELIVERED),
    [storeOrders]
  );
  const cancelledOrders = useMemo(
    () => storeOrders.filter((o) => o.status === OrderStatus.CANCELLED),
    [storeOrders]
  );
  const storeReviews = reviews.filter((r) => r.storeId === displayStore.id);

  // Merge declared store categories + any category found on existing products
  const categoryList = Array.from(
    new Set([
      ...(displayStore.menuCategories ?? []),
      ...storeProducts.map((p) => p.category).filter(Boolean),
    ])
  );
  const activeCatTab =
    selectedCategoryTab === 'All' || categoryList.includes(selectedCategoryTab)
      ? selectedCategoryTab
      : 'All';
  const filteredProducts =
    activeCatTab === 'All'
      ? storeProducts
      : storeProducts.filter((p) => p.category === activeCatTab);

  const handleCreateCategory = () => {
    const trimmed = newCategoryInput.trim();
    if (!trimmed || !activeStore) return;
    onAddCategory(activeStore.id, trimmed);
    setSelectedCategoryTab(trimmed);
    setNewCategoryInput('');
    setShowAddCategoryForm(false);
  };

  return (
    <div className="pb-24">
      <div className="max-w-3xl mx-auto">
        {!isAccountApproved && (
          <div className="px-4 pt-3">
            <PendingApprovalBanner
              approvalStatus={approvalStatus}
              roleLabel="Merchant"
              rejectionReason={rejectionReason}
            />
          </div>
        )}

        {isAccountApproved && isStoreDeactivatedByAdmin && (
          <div className="px-4 pt-3">
            <div className="w-full rounded-2xl p-4 bg-red-50 text-red-900 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold">
                    Shop Deactivated by Admin
                  </p>
                  <p className="text-xs opacity-90 mt-0.5">
                    Message Admin in Support for details.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTab(6)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                <Headset className="w-4 h-4" />
                Support
              </button>
            </div>
          </div>
        )}

        {/* Store Status Header */}
        <div className="px-4 pt-3 pb-3">
        <div className="bg-white rounded-[18px] overflow-hidden border border-[#BDDDF4]/70 shadow-xs">
          <div className="relative aspect-video w-full overflow-hidden bg-[#082F49]">
            <DashboardBannerImage
              imageData={bannerImageData}
              fallbackSrc="/assets/images/img_merchant_banner.jpg"
              alt="Merchant dashboard banner"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/65 via-black/30 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 px-4 sm:px-5 pb-3 sm:pb-4 pt-4">
              <h2 className="font-hero text-[clamp(1.75rem,5vw,2.65rem)] font-extrabold tracking-[-0.02em] leading-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)] truncate">
                {displayStore.name}
              </h2>
            </div>
          </div>
          <div className="p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-medium text-[#4B6882] truncate">
                {displayStore.category} • {displayStore.barangay} •{' '}
                {storeProducts.length} items
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isStoreDeactivatedByAdmin ? (
                <span className="px-2.5 py-1 rounded-full bg-red-100 text-red-700 text-[11px] font-bold">
                  DEACTIVATED BY ADMIN
                </span>
              ) : (
                <>
                  <span
                    className={`text-xs font-bold ${
                      displayStore.openStatus ? 'text-[#0EA5E9]' : 'text-red-600'
                    }`}
                  >
                    {displayStore.openStatus ? 'OPEN' : 'CLOSED'}
                  </span>
                  <button
                    type="button"
                    disabled={!canOperateStore || !activeStore}
                    onClick={() => activeStore && onToggleStoreOpen(activeStore)}
                    className={`w-12 h-6.5 rounded-full transition-colors p-0.5 cursor-pointer disabled:opacity-40 ${
                      displayStore.openStatus ? 'bg-[#0284C7]' : 'bg-slate-300'
                    }`}
                    aria-label="Toggle store open"
                  >
                    <div
                      className={`w-5.5 h-5.5 rounded-full bg-white shadow transition-transform ${
                        displayStore.openStatus ? 'translate-x-5.5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* New Incoming Order Alert when Merchant is viewing another tab */}
      {selectedTab !== 0 &&
        activeOrders.some((o) => o.status === OrderStatus.PLACED) && (
          <div className="px-4 pb-3">
            <div className="bg-[#0284C7] text-white rounded-2xl p-3 flex items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2 min-w-0">
                <BellRing className="w-4.5 h-4.5 shrink-0" />
                <p className="text-xs font-bold truncate">
                  {activeOrders.filter((o) => o.status === OrderStatus.PLACED).length}{' '}
                  new order(s) waiting!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTab(0)}
                className="px-3 py-1.5 rounded-xl bg-white text-[#0284C7] text-xs font-bold shrink-0 cursor-pointer"
              >
                View Orders
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Smooth Frosted Sticky Tabs */}
      <div className="sticky-tab-bar">
        <div className="max-w-3xl mx-auto px-2 sm:px-4 flex items-center overflow-x-auto no-scrollbar">
          {(
            [
              { idx: 0 as const, label: 'Orders', badge: activeOrders.length },
              {
                idx: 1 as const,
                label: 'Batch Order',
                badge: pasabayActiveOrders.length,
              },
              { idx: 2 as const, label: 'Menu', badge: 0 },
              { idx: 3 as const, label: 'Shop Preview', badge: 0 },
              { idx: 4 as const, label: 'Sales Report', badge: 0 },
              { idx: 5 as const, label: 'Reviews', badge: 0 },
              { idx: 6 as const, label: 'Support', badge: 0 },
            ] as const
          ).map((tab) => {
            const isActive = selectedTab === tab.idx;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={(e) => {
                  setSelectedTab(tab.idx);
                  e.currentTarget.scrollIntoView({
                    behavior: 'smooth',
                    inline: 'center',
                    block: 'nearest',
                  });
                }}
                className={`shrink-0 py-3 px-3 text-xs font-semibold border-b-2 transition-all duration-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-[#0284C7] text-[#0284C7] bg-[#E0F2FE]/45'
                    : 'border-transparent text-[#4B6882] hover:text-[#0F2438] hover:bg-[#F3F9FF]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#0284C7] text-white'
                        : 'bg-[#E0F2FE] text-[#0284C7]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-4">
        {/* TAB 0: ACTIVE ORDERS */}
        {selectedTab === 0 && (
          <div className="space-y-4">
            {activeOrders.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#4B6882] border border-[#BDDDF4]/70 space-y-1">
                <p className="font-semibold text-[#0F2438]">
                  {isAccountApproved
                    ? 'No active orders right now.'
                    : 'Order processing is locked until Admin approves your Merchant registration.'}
                </p>
                {deliveredOrders.length + cancelledOrders.length > 0 && (
                  <p className="text-xs text-[#4B6882]">
                    Completed &amp; cancelled orders are recorded inside the{' '}
                    <button
                      type="button"
                      onClick={() => setSelectedTab(4)}
                      className="text-[#0284C7] font-bold underline cursor-pointer"
                    >
                      Sales Report
                    </button>{' '}
                    tab.
                  </p>
                )}
              </div>
            ) : (
              (() => {
                const pasabayOrders = activeOrders.filter(
                  (o) => o.deliveryMethod === 'PASABAY'
                );
                const regularOrders = activeOrders.filter(
                  (o) => o.deliveryMethod !== 'PASABAY'
                );

                const renderOrderCard = (
                  order: Order,
                  insidePasabayBatch = false
                ) => {
                  const isReadyForPickup =
                    order.status === OrderStatus.READY_FOR_PICKUP;
                  const alreadyFollowedUp = Boolean(order.merchantFollowUpAt);
                  const isPasabay = order.deliveryMethod === 'PASABAY';
                  const isAwaitingRiderConfirm =
                    !order.riderId &&
                    (order.status === OrderStatus.PLACED ||
                      order.status === OrderStatus.ACCEPTED_CALL_PENDING ||
                      order.status === OrderStatus.PREPARING ||
                      order.status === OrderStatus.READY_FOR_PICKUP);
                  const isPasabayWaitingRider =
                    isPasabay && Boolean(order.pasabayBatchStaged) && !order.riderId;
                  const needsIndividualRiderSearch =
                    !insidePasabayBatch &&
                    !isPasabay &&
                    !order.riderId &&
                    (order.status === OrderStatus.PLACED ||
                      order.status === OrderStatus.ACCEPTED_CALL_PENDING ||
                      order.status === OrderStatus.PREPARING ||
                      order.status === OrderStatus.READY_FOR_PICKUP);
                  const offeredRider = order.offeredRiderId
                    ? riders.find((r) => r.userId === order.offeredRiderId)
                    : null;
                  const offerSecondsLeft =
                    order.offeredRiderId && order.offerExpiresAt
                      ? Math.max(
                          0,
                          Math.ceil((order.offerExpiresAt - nowMs) / 1000)
                        )
                      : 0;
                  const selectedRoute =
                    routeSelectionByOrder[order.id] ?? defaultRouteForOrder(order);
                  const onlineRiderIds = riders
                    .filter((r) => r.online)
                    .map((r) => r.userId);
                  const declinedIds = order.declinedRiderIds ?? [];
                  const allOnlineDeclined =
                    onlineRiderIds.length > 0 &&
                    onlineRiderIds.every((id) => declinedIds.includes(id));
                  const waitMins = Math.floor(
                    Math.max(0, nowMs - order.createdAt) / 60000
                  );
                  const isNoActiveRider =
                    isAwaitingRiderConfirm &&
                    (onlineRiderIds.length === 0 ||
                      allOnlineDeclined ||
                      (waitMins >= 3 && !order.offeredRiderId));
                  const noRiderText =
                    onlineRiderIds.length === 0
                      ? 'No online rider right now.'
                      : allOnlineDeclined
                      ? 'All online riders declined or missed the offer.'
                      : 'No rider accepted after 3+ minutes.';

                  return (
                    <div
                      key={order.id}
                      className={`bg-white rounded-[18px] p-4 border shadow-xs space-y-2.5 ${
                        insidePasabayBatch || isPasabay
                          ? 'border-indigo-200/90'
                          : 'border-[#BDDDF4]/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display text-base font-bold text-[#0F2438]">
                              {order.customerName} • {formatPeso(order.subtotal)}
                            </span>
                            {order.deliveryMethod && (
                              <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#082F49] text-[10px] font-bold">
                                {order.deliveryMethod}
                                {typeof order.distanceKm === 'number'
                                  ? ` (${order.distanceKm.toFixed(1)} km)`
                                  : ''}
                              </span>
                            )}
                            {isPasabay && order.pasabayBatchStaged && (
                              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold inline-flex items-center gap-1">
                                <Layers className="w-3 h-3" />
                                Batch: {order.batchRouteName || 'Routed'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#4B6882]">
                            Customer Total Due: {formatPeso(order.totalAmount)} (
                            {order.paymentMethod})
                          </p>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>

                      <p className="text-sm text-[#0F2438]">
                        {order.itemsSummary}
                      </p>
                      <p className="text-xs text-[#4B6882]">
                        Deliver to: {order.deliveryAddress}
                      </p>
                      {order.deliveryNotes && (
                        <p className="text-xs italic text-[#4B6882]">
                          Note: {order.deliveryNotes}
                        </p>
                      )}

                      {(order.merchantDeliverySubsidy ?? 0) > 0 && (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs text-emerald-900">
                          <strong>Category Delivery Promo Active:</strong> Store
                          covers{' '}
                          <strong>
                            {formatPeso(order.merchantDeliverySubsidy ?? 0)}
                          </strong>{' '}
                          of the rider&apos;s delivery fee (Rider will collect
                          this share at pickup).
                        </div>
                      )}

                      {order.riderName ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs text-emerald-950 flex items-center justify-between gap-2">
                          <span className="font-bold">
                            Rider Confirmed: {order.riderName} ({order.riderVehicle || 'Motorcycle'}
                            {order.riderPlateNumber
                              ? ` • Plate: ${order.riderPlateNumber}`
                              : ''}
                            )
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold shrink-0">
                            Ready to Process
                          </span>
                        </div>
                      ) : isNoActiveRider ? (
                        <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2.5 text-xs text-red-950 space-y-2">
                          <div className="space-y-0.5">
                            <p className="font-bold flex items-center gap-1.5 text-red-800">
                              <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                              No Active Rider Available
                            </p>
                            <p className="text-[11px] text-red-800/90">
                              {noRiderText}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={!canOperateStore}
                              onClick={() => onTriggerRiderSearch(order.id)}
                              className="px-3 py-1.5 rounded-lg bg-white border border-red-300 text-red-700 hover:bg-red-100/60 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                            >
                              Retry Riders
                            </button>
                            <button
                              type="button"
                              disabled={!canOperateStore}
                              onClick={() => {
                                setDecliningReason(
                                  'No active rider available right now'
                                );
                                setDecliningOrder(order);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                            >
                              Cancel (No Rider)
                            </button>
                          </div>
                        </div>
                      ) : isAwaitingRiderConfirm ? (
                        <div className="bg-amber-50 border border-amber-300 rounded-xl px-3 py-2 text-xs text-amber-950 flex items-center justify-between gap-2">
                          <p className="font-bold flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                            Waiting for Active Rider
                          </p>
                          {waitMins >= 1 && (
                            <span className="text-[11px] font-semibold text-amber-800 shrink-0">
                              {waitMins}m
                            </span>
                          )}
                        </div>
                      ) : null}

                      {/* Customer follow-up alert */}
                      {order.customerFollowUpTarget === 'MERCHANT' &&
                        order.customerFollowUpAt && (
                          <div className="bg-[#E0F2FE] text-[#082F49] rounded-xl p-2.5 text-xs flex items-start gap-2">
                            <BellRing className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold">
                                Customer Follow-Up:
                              </span>{' '}
                              {order.customerFollowUpNote ||
                                'Customer is following up on this order.'}
                            </div>
                          </div>
                        )}

                      {/* PASABAY: Place into Batch Order Route Container */}
                      {isPasabay && !order.pasabayBatchStaged && !order.riderId && (
                        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-indigo-900 inline-flex items-center gap-1.5">
                              <Layers className="w-4 h-4 text-indigo-600" />
                              Pasabay Order — Ilagay sa Batch Order Route
                            </p>
                            <button
                              type="button"
                              onClick={() => setSelectedTab(1)}
                              className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                            >
                              Open Batch Tab →
                            </button>
                          </div>
                          <p className="text-[11px] text-indigo-900/90">
                            Assign route before Rider acceptance.
                          </p>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <select
                              value={selectedRoute}
                              onChange={(e) =>
                                setRouteSelectionByOrder((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              className="flex-1 rounded-xl border border-indigo-200 bg-white px-2.5 py-2 text-xs font-semibold text-[#0F2438]"
                            >
                              {barangays.map((b) => (
                                <option key={b.name} value={b.name}>
                                  {b.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!canOperateStore}
                              onClick={() =>
                                onStageOrderToBatch(order.id, selectedRoute)
                              }
                              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 disabled:opacity-40 cursor-pointer"
                            >
                              Ilagay sa Batch Order
                            </button>
                          </div>
                        </div>
                      )}

                      {/* PASABAY STAGED & WAITING RIDER ACCEPTANCE LOCK */}
                      {isPasabayWaitingRider && (
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-3 py-2 text-xs text-amber-900">
                          <p className="font-bold">
                            Batch: {order.batchRouteName} — Waiting for Active Rider
                          </p>
                        </div>
                      )}

                      {/* PASABAY RIDER ACCEPTED -> UNLOCKED (if already call-pending with rider, allow Accept/Call) */}
                      {isPasabay &&
                        Boolean(order.riderId) &&
                        order.status === OrderStatus.ACCEPTED_CALL_PENDING &&
                        order.callVerificationStatus === 'CONTACTED' && (
                          <button
                            type="button"
                            disabled={!canOperateStore}
                            onClick={() =>
                              onUpdateOrderStatus(
                                order.id,
                                OrderStatus.PREPARING,
                                'Rider confirmed Pasabay batch — kitchen started preparing'
                              )
                            }
                            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                          >
                            Rider Confirmed ({order.riderName || 'Rider'}) — Start Preparing
                          </button>
                        )}

                      {/* STEP 1: PLACED -> Accept (ONLY after Rider confirms) or Decline (with Confirmation) */}
                      {order.status === OrderStatus.PLACED && (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            disabled={!canOperateStore || !order.riderId}
                            onClick={() => onAcceptOrderForCall(order.id)}
                            className="flex-1 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {order.riderId
                              ? 'Accept Order (Call Customer First)'
                              : 'Waiting for Active Rider'}
                          </button>
                          <button
                            type="button"
                            disabled={!canOperateStore}
                            onClick={() => {
                              setDecliningReason('Cancelled by store');
                              setDecliningOrder(order);
                            }}
                            className="px-4 py-2.5 rounded-xl border border-red-200 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      )}

                      {/* STEP 2: ACCEPTED_CALL_PENDING -> Required Customer Call Verification */}
                      {order.status === OrderStatus.ACCEPTED_CALL_PENDING && (
                        <div className="bg-[#E0F2FE]/80 border border-[#0284C7]/30 rounded-2xl p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold text-[#082F49] flex items-center gap-1.5">
                                <PhoneCall className="w-4 h-4 text-[#0284C7]" />
                                Call Customer to Confirm Order (Anti-Fake Booking)
                              </p>
                              <p className="text-[11px] text-[#4B6882] mt-0.5">
                                {isPasabay && !order.riderId
                                  ? 'Confirm via call, then stage in Batch Order.'
                                  : 'Confirm via call before preparing.'}
                              </p>
                            </div>
                            {order.callVerificationStatus ===
                              'NOT_CONTACTED' && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                                Not Contacted
                              </span>
                            )}
                          </div>

                          <div className="bg-white rounded-xl p-2.5 border border-[#BDDDF4] flex items-center justify-between gap-2">
                            <div>
                              <p className="text-[11px] text-[#4B6882]">
                                Customer Cellphone Number
                              </p>
                              <p className="font-display text-base font-bold text-[#0F2438]">
                                {order.customerPhone || 'No number listed'}
                              </p>
                            </div>
                            {order.customerPhone && (
                              <a
                                href={`tel:${order.customerPhone}`}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-bold shrink-0"
                              >
                                <PhoneCall className="w-3.5 h-3.5" />
                                Call Now
                              </a>
                            )}
                          </div>

                          {order.callVerificationStatus === 'NOT_CONTACTED' && (
                            <p className="text-[11px] text-amber-800 font-semibold">
                              Status: Not contacted yet. Mananatiling pending ang
                              order hanggang ma-contact si customer.
                            </p>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={!canOperateStore || !order.riderId}
                              onClick={() => setConfirmingContactOrder(order)}
                              className="py-2.5 px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              {!order.riderId
                                ? 'Waiting for Active Rider'
                                : 'Contacted — Start Preparing'}
                            </button>
                            <button
                              type="button"
                              disabled={!canOperateStore}
                              onClick={() =>
                                onConfirmOrderCallResult(order.id, false)
                              }
                              className="py-2.5 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              Not Contacted (Keep Pending)
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={!canOperateStore}
                            onClick={() => {
                              setDecliningReason('Unreachable customer number');
                              setDecliningOrder(order);
                            }}
                            className="w-full py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                          >
                            Cancel / Decline Unreachable Booking
                          </button>
                        </div>
                      )}

                      {/* STEP 3: PREPARING -> Ready for Pickup */}
                      {order.status === OrderStatus.PREPARING &&
                        Boolean(order.riderId) && (
                          <button
                            type="button"
                            disabled={!canOperateStore}
                            onClick={() =>
                              onUpdateOrderStatus(
                                order.id,
                                OrderStatus.READY_FOR_PICKUP,
                                'Order packed and ready for rider pickup'
                              )
                            }
                            className="w-full py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                          >
                            Mark Ready for Rider Pickup
                          </button>
                        )}

                      {/* Regular single-order Sequential Rider Dispatch (Padala / Pasuyo only) */}
                      {needsIndividualRiderSearch && (
                        <div className="bg-[#F3F9FF] rounded-xl p-2.5 border border-[#BDDDF4] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="text-xs text-[#082F49] space-y-0.5">
                            <p className="font-bold flex items-center gap-1.5">
                              <Radio className="w-3.5 h-3.5 text-[#0284C7]" />
                              Regular Solo Delivery Dispatch
                            </p>
                            {order.offeredRiderId && offerSecondsLeft > 0 ? (
                              <p className="text-[11px] text-[#4B6882]">
                                Offering to{' '}
                                <strong>
                                  {offeredRider?.riderName || 'Nearest Rider'}
                                </strong>{' '}
                                • {offerSecondsLeft}s left to respond
                              </p>
                            ) : (
                              <p className="text-[11px] text-[#4B6882]">
                                System offers 1 rider at a time by proximity &amp;
                                rating.
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!canOperateStore}
                            onClick={() => onTriggerRiderSearch(order.id)}
                            className="px-3 py-1.5 rounded-xl bg-white border border-[#0284C7] text-[#0284C7] hover:bg-[#E0F2FE] text-xs font-bold shrink-0 disabled:opacity-40 cursor-pointer"
                          >
                            {order.offeredRiderId && offerSecondsLeft > 0
                              ? 'Offer Next Rider'
                              : 'Find Nearest Rider'}
                          </button>
                        </div>
                      )}

                      {/* Follow up Rider: ONLY when READY_FOR_PICKUP, max 1x */}
                      {isReadyForPickup && (
                        <div className="pt-1 space-y-1">
                          {alreadyFollowedUp ? (
                            <div className="w-full py-2 px-3 rounded-xl border border-[#BDDDF4] bg-[#F3F9FF] text-[#0EA5E9] text-xs font-bold text-center">
                              ✓ Follow-up sent to Rider (1x limit reached)
                              {order.merchantFollowUpNote
                                ? ` — "${order.merchantFollowUpNote}"`
                                : ''}
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!canOperateStore}
                              onClick={() => setFollowUpOrder(order)}
                              className="w-full py-2 rounded-xl border border-[#0284C7] bg-[#F3F9FF] hover:bg-[#E0F2FE] text-[#0284C7] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                            >
                              <BellRing className="w-3.5 h-3.5" />
                              Follow Up Rider for Pickup (1x only)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                };

                return (
                  <div className="space-y-4">
                    {pasabayOrders.length > 0 && (
                      <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 flex items-center justify-between gap-2">
                        <div className="text-xs text-indigo-900">
                          <p className="font-bold flex items-center gap-1.5">
                            <Layers className="w-4 h-4 text-indigo-600" />
                            {pasabayOrders.length} Active Pasabay Order(s)
                          </p>
                          <p className="text-[11px] opacity-90">
                            Stage in Batch Order routes.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedTab(1)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                          View Batch Order
                        </button>
                      </div>
                    )}

                    {pasabayOrders.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="font-display text-sm font-bold text-indigo-900 px-0.5">
                          Pasabay Orders ({pasabayOrders.length})
                        </h3>
                        {pasabayOrders.map((ord) => renderOrderCard(ord, Boolean(ord.pasabayBatchStaged)))}
                      </div>
                    )}

                    {/* REGULAR SOLO DELIVERIES (PADALA & PASUYO) */}
                    {regularOrders.length > 0 && (
                      <div className="space-y-3">
                        {pasabayOrders.length > 0 && (
                          <div className="flex items-center justify-between gap-2 px-0.5 pt-1">
                            <h3 className="font-display text-sm font-bold text-[#0F2438]">
                              Regular Deliveries — Padala &amp; Pasuyo (
                              {regularOrders.length})
                            </h3>
                            <span className="text-[11px] text-[#4B6882]">
                              1 order per rider job
                            </span>
                          </div>
                        )}
                        {regularOrders.map((ord) => renderOrderCard(ord, false))}
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* TAB 1: BATCH ORDER (ROUTE PIN CONTAINERS FOR PASABAY) */}
        {selectedTab === 1 && (() => {
          const unbatchedPasabay = pasabayActiveOrders.filter(
            (o) => !o.pasabayBatchStaged && !o.riderId
          );
          const stagedPasabay = pasabayActiveOrders.filter(
            (o) => Boolean(o.pasabayBatchStaged) || Boolean(o.riderId)
          );

          // Base routes for the dropdown (system auto-overflows >5 into "Route 2", "Route 3", etc.)
          const baseRouteNames = Array.from(
            new Set([
              ...barangays.map((b) => getBaseRouteName(b.name)),
              ...stagedPasabay
                .map((o) =>
                  o.batchRouteName?.trim()
                    ? getBaseRouteName(o.batchRouteName)
                    : ''
                )
                .filter(Boolean),
            ])
          );

          // Display containers: all base routes + any active overflow buckets ("Ibona 2", etc.)
          const containerRouteNames = Array.from(
            new Set([
              ...baseRouteNames,
              ...stagedPasabay
                .map((o) => o.batchRouteName?.trim() || '')
                .filter(Boolean),
            ])
          );

          const countForContainer = (name: string) =>
            stagedPasabay.filter(
              (o) =>
                (o.batchRouteName || defaultRouteForOrder(o)).toLowerCase() ===
                name.toLowerCase()
            ).length;

          const countForBaseRoute = (name: string) => {
            const baseLower = getBaseRouteName(name).toLowerCase();
            return stagedPasabay.filter(
              (o) =>
                getBaseRouteName(
                  o.batchRouteName || defaultRouteForOrder(o)
                ).toLowerCase() === baseLower
            ).length;
          };

          const sortedRoutes = [...containerRouteNames].sort((a, b) => {
            const baseTotalDiff = countForBaseRoute(b) - countForBaseRoute(a);
            if (baseTotalDiff !== 0) return baseTotalDiff;
            const baseCmp = getBaseRouteName(a).localeCompare(
              getBaseRouteName(b)
            );
            if (baseCmp !== 0) return baseCmp;
            return getRouteBucketIndex(a) - getRouteBucketIndex(b);
          });

          return (
            <div className="space-y-4">
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3.5 space-y-1">
                <h3 className="font-display text-base font-bold text-indigo-950 flex items-center gap-2">
                  <Route className="w-4.5 h-4.5 text-indigo-600" />
                  Pasabay Batch Order Containers ({containerRouteNames.length} Baskets)
                </h3>
                <p className="text-xs text-indigo-900/90">
                  Max {MAX_BATCH_ORDERS} orders/basket • Auto-overflow &amp; FIFO backfill
                </p>
              </div>

              {/* Unbatched Pasabay Queue */}
              {unbatchedPasabay.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="font-display text-sm font-bold text-[#0F2438]">
                    Pasabay Orders Ready to Place in Batch ({unbatchedPasabay.length})
                  </h4>
                  {unbatchedPasabay.map((order) => {
                    const selectedRoute =
                      routeSelectionByOrder[order.id] ??
                      defaultRouteForOrder(order);
                    return (
                      <div
                        key={order.id}
                        className="bg-white rounded-2xl p-3.5 border-2 border-indigo-200 shadow-xs space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-[#0F2438]">
                              {order.customerName} • {formatPeso(order.subtotal)}
                            </p>
                            <p className="text-xs text-[#4B6882]">
                              {order.itemsSummary}
                            </p>
                            <p className="text-[11px] text-[#4B6882]">
                              Address: {order.deliveryAddress}
                            </p>
                          </div>
                          <StatusBadge status={order.status} />
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <select
                            value={selectedRoute}
                            onChange={(e) =>
                              setRouteSelectionByOrder((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            className="flex-1 rounded-xl border border-[#BDDDF4] bg-[#F3F9FF] px-3 py-2 text-xs font-semibold text-[#0F2438]"
                          >
                            {baseRouteNames.map((rName) => {
                              const totalActiveOnBase = countForBaseRoute(rName);
                              const nextBucket = Math.floor(
                                totalActiveOnBase / MAX_BATCH_ORDERS
                              );
                              const targetLabel =
                                nextBucket > 0
                                  ? `${rName} (→ ${rName} ${nextBucket + 1})`
                                  : `${rName} (${countForContainer(rName)}/${MAX_BATCH_ORDERS})`;
                              return (
                                <option key={rName} value={rName}>
                                  {targetLabel}
                                </option>
                              );
                            })}
                          </select>
                          <button
                            type="button"
                            disabled={!canOperateStore}
                            onClick={() =>
                              onStageOrderToBatch(order.id, selectedRoute)
                            }
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 disabled:opacity-40 cursor-pointer"
                          >
                            Ilagay sa Batch Order
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Route Pin Containers */}
              <div className="space-y-3">
                {sortedRoutes.map((routeName) => {
                  const routeOrders = stagedPasabay.filter(
                    (o) =>
                      (
                        o.batchRouteName || defaultRouteForOrder(o)
                      ).toLowerCase() === routeName.toLowerCase()
                  );
                  const assignedBatchOrder = routeOrders.find((o) =>
                    Boolean(o.riderId)
                  );
                  const offeredOrder = routeOrders.find(
                    (o) => !o.riderId && Boolean(o.offeredRiderId)
                  );
                  const offeredRider = offeredOrder?.offeredRiderId
                    ? riders.find(
                        (r) => r.userId === offeredOrder.offeredRiderId
                      )
                    : null;
                  const batchOfferSecs =
                    offeredOrder?.offeredRiderId && offeredOrder.offerExpiresAt
                      ? Math.max(
                          0,
                          Math.ceil((offeredOrder.offerExpiresAt - nowMs) / 1000)
                        )
                      : 0;
                  const batchFoodSubtotal = routeOrders.reduce(
                    (sum, o) => sum + o.subtotal,
                    0
                  );

                  return (
                    <div
                      key={routeName}
                      className={`rounded-2xl p-3.5 border space-y-2.5 ${
                        routeOrders.length > 0
                          ? 'bg-indigo-50/60 border-2 border-indigo-300 shadow-xs'
                          : 'bg-white border-[#BDDDF4]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                              routeOrders.length > 0
                                ? 'bg-indigo-600 text-white'
                                : 'bg-[#E0F2FE] text-[#0284C7]'
                            }`}
                          >
                            <Layers className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-[#0F2438] truncate flex items-center gap-1.5">
                              <span>{routeName}</span>
                              {getRouteBucketIndex(routeName) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  Overflow
                                </span>
                              )}
                            </p>
                            {routeOrders.length > 0 && (
                              <p className="text-[11px] text-indigo-800 font-medium">
                                {formatPeso(batchFoodSubtotal)} total food in batch
                              </p>
                            )}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                            routeOrders.length >= MAX_BATCH_ORDERS
                              ? 'bg-emerald-600 text-white'
                              : routeOrders.length > 0
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {routeOrders.length} / {MAX_BATCH_ORDERS}
                          {routeOrders.length >= MAX_BATCH_ORDERS ? ' FULL' : ''}
                        </span>
                      </div>

                      {routeOrders.length === 0 ? (
                        <p className="text-[11px] text-[#4B6882]">
                          Walang Pasabay order sa route container na ito sa ngayon.
                        </p>
                      ) : (
                        <>
                          {assignedBatchOrder ? (
                            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs text-emerald-950">
                              <div>
                                <p className="font-bold">
                                  Rider Accepted: {assignedBatchOrder.riderName}
                                </p>
                                <p className="text-[11px] opacity-90">
                                  {assignedBatchOrder.riderVehicle || 'Motorcycle'}
                                  {assignedBatchOrder.riderPlateNumber
                                    ? ` • Plate: ${assignedBatchOrder.riderPlateNumber}`
                                    : ''}{' '}
                                  — Pwede nang ihanda ng merchant ang mga order.
                                </p>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold shrink-0">
                                Rider Ready
                              </span>
                            </div>
                          ) : (
                            <div className="bg-white rounded-xl p-2.5 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="text-xs text-[#082F49] space-y-0.5">
                                <p className="font-bold text-indigo-900">
                                  Waiting for Active Rider
                                </p>
                                {offeredOrder?.offeredRiderId &&
                                batchOfferSecs > 0 ? (
                                  <p className="text-[11px] text-[#4B6882]">
                                    Offered to{' '}
                                    <strong>
                                      {offeredRider?.riderName || 'Nearest Rider'}
                                    </strong>{' '}
                                    • {batchOfferSecs}s left
                                  </p>
                                ) : null}
                              </div>
                              <button
                                type="button"
                                disabled={!canOperateStore}
                                onClick={() =>
                                  onDispatchPasabayBatch(
                                    routeOrders,
                                    Boolean(
                                      offeredOrder?.offeredRiderId &&
                                        batchOfferSecs > 0
                                    )
                                  )
                                }
                                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 disabled:opacity-40 cursor-pointer"
                              >
                                {offeredOrder?.offeredRiderId &&
                                batchOfferSecs > 0
                                  ? 'Offer to Next Rider'
                                  : 'Offer Batch to Rider'}
                              </button>
                            </div>
                          )}

                          <div className="space-y-2">
                            {routeOrders.map((ord) => (
                              <div
                                key={ord.id}
                                className="bg-white rounded-xl p-3 border border-indigo-200/80 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-display text-sm font-bold text-[#0F2438]">
                                      #{ord.id.slice(-6)} • {ord.customerName} •{' '}
                                      {formatPeso(ord.subtotal)}
                                    </p>
                                    <p className="text-xs text-[#4B6882]">
                                      {ord.itemsSummary}
                                    </p>
                                    <p className="text-[11px] text-[#4B6882]">
                                      {ord.deliveryAddress}
                                    </p>
                                  </div>
                                  <StatusBadge status={ord.status} />
                                </div>

                                {!ord.riderId ? (
                                  <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                                    Waiting for Active Rider
                                  </p>
                                ) : ord.status === OrderStatus.PLACED ? (
                                  <button
                                    type="button"
                                    disabled={!canOperateStore}
                                    onClick={() => onAcceptOrderForCall(ord.id)}
                                    className="w-full py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                                  >
                                    Accept Order (Call Customer First)
                                  </button>
                                ) : ord.status ===
                                  OrderStatus.ACCEPTED_CALL_PENDING ? (
                                  <button
                                    type="button"
                                    disabled={!canOperateStore}
                                    onClick={() =>
                                      setConfirmingContactOrder(ord)
                                    }
                                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                                  >
                                    Confirm Call &amp; Start Preparing
                                  </button>
                                ) : ord.status === OrderStatus.PREPARING ? (
                                  <button
                                    type="button"
                                    disabled={!canOperateStore}
                                    onClick={() =>
                                      onUpdateOrderStatus(
                                        ord.id,
                                        OrderStatus.READY_FOR_PICKUP,
                                        'Batch order packed and ready for rider pickup'
                                      )
                                    }
                                    className="w-full py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                                  >
                                    Mark Ready for Pickup
                                  </button>
                                ) : ord.status === OrderStatus.READY_FOR_PICKUP &&
                                  !ord.merchantFollowUpAt ? (
                                  <button
                                    type="button"
                                    disabled={!canOperateStore}
                                    onClick={() => setFollowUpOrder(ord)}
                                    className="w-full py-1.5 rounded-xl border border-[#0284C7] bg-[#F3F9FF] text-[#0284C7] text-xs font-bold inline-flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                                  >
                                    <BellRing className="w-3.5 h-3.5" />
                                    Follow Up Rider (1x)
                                  </button>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* TAB 2: MENU & CATEGORY PROMOS + FREE SAUCES */}
        {selectedTab === 2 && (
          <div className="space-y-3.5">
            {/* Category Header + Add Category */}
            <div className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4]/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F2438]">
                    Menu Categories
                  </h3>
                  <p className="text-[11px] text-[#4B6882]">
                    Gumawa ng category (hal. Drinks), mag-set ng delivery promo, at mag-add ng menu sa loob nito.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canOperateStore || !activeStore}
                  onClick={() => setShowAddCategoryForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E0F2FE] hover:bg-[#D9EEFC] text-[#0284C7] text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  Add Category
                </button>
              </div>

              {showAddCategoryForm && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategoryInput}
                    onChange={(e) => setNewCategoryInput(e.target.value)}
                    placeholder="e.g., Drinks, Mains, Desserts"
                    className="flex-1 rounded-xl border border-[#BDDDF4] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                  <button
                    type="button"
                    disabled={newCategoryInput.trim().length < 2}
                    onClick={handleCreateCategory}
                    className="px-3.5 py-2 rounded-xl bg-[#0284C7] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              )}

              {/* Category Tabs */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryTab('All')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                    activeCatTab === 'All'
                      ? 'bg-[#0284C7] text-white border-[#0284C7]'
                      : 'bg-[#F3F9FF] text-[#4B6882] border-[#BDDDF4] hover:bg-[#E0F2FE]'
                  }`}
                >
                  All ({storeProducts.length})
                </button>
                {categoryList.map((cat) => {
                  const count = storeProducts.filter(
                    (p) => p.category === cat
                  ).length;
                  const isActive = activeCatTab === cat;
                  return (
                    <div
                      key={cat}
                      className={`inline-flex items-center rounded-full border whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-[#0284C7] text-white border-[#0284C7]'
                          : 'bg-[#F3F9FF] text-[#4B6882] border-[#BDDDF4] hover:bg-[#E0F2FE]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedCategoryTab(cat)}
                        className="pl-3 pr-1.5 py-1.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <span>
                          {cat} ({count})
                        </span>
                      </button>
                      {canOperateStore && activeStore && (
                        <button
                          type="button"
                          onClick={() => setDeletingCategory(cat)}
                          className={`pr-2 pl-0.5 py-1.5 rounded-r-full cursor-pointer ${
                            isActive
                              ? 'text-white/90 hover:text-white'
                              : 'text-[#4B6882] hover:text-red-600'
                          }`}
                          title={`Delete ${cat} category`}
                          aria-label={`Delete ${cat} category`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {canOperateStore && activeStore && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddProductDialog(true)}
                  className="flex-1 min-w-[140px] py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {activeCatTab === 'All'
                    ? 'Add Menu Item'
                    : `Add Menu in ${activeCatTab}`}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPackagePromoDialog(true)}
                  className="flex-1 min-w-[155px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Package className="w-4 h-4" />
                  Create Package Promo
                </button>
                {activeCatTab !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setDeletingCategory(activeCatTab)}
                    className="px-3.5 py-2.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Category
                  </button>
                )}
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#4B6882] border border-[#BDDDF4]/70">
                {!isAccountApproved
                  ? 'Adding categories and menu items unlocks once Admin approves your Merchant account.'
                  : isStoreDeactivatedByAdmin
                  ? 'Menu changes are paused while your shop is deactivated by Admin.'
                  : activeCatTab === 'All'
                  ? 'Wala ka pang menu items. Mag-add muna ng category (hal. Drinks) at magdagdag ng iyong sariling menu!'
                  : `Wala pang menu sa "${activeCatTab}" category. Pindutin ang "Add Menu in ${activeCatTab}" sa itaas!`}
              </div>
            ) : (
              filteredProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4]/70 shadow-xs flex items-center gap-3"
                >
                  <ProductThumbnail
                    imageData={prod.imageData}
                    alt={prod.name}
                    className="w-14 h-14"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="font-display text-sm font-bold text-[#0F2438] truncate">
                        {prod.name}
                      </h4>
                      {prod.isPackagePromo && (
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800">
                          PACKAGE PROMO
                        </span>
                      )}
                      {prod.popular && (
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800">
                          BEST SELLER
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[#0284C7]">
                      {prod.category} • {formatPeso(prod.price)}
                      {(prod.originalPrice ?? 0) > prod.price && (
                        <span className="ml-1.5 text-[11px] line-through text-[#4B6882] font-normal">
                          {formatPeso(prod.originalPrice ?? 0)}
                        </span>
                      )}
                    </p>
                    {prod.isPackagePromo &&
                      prod.packageItems &&
                      prod.packageItems.length > 0 && (
                        <p className="text-[11px] text-[#4B6882] truncate">
                          Combo: {prod.packageItems.join(' • ')}
                        </p>
                      )}
                    {prod.sauceOptions && prod.sauceOptions.length > 0 && (
                      <p className="text-[11px] text-[#4B6882] truncate">
                        Free sauces: {prod.sauceOptions.join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!canOperateStore}
                      onClick={() =>
                        onUpdateProduct(
                          prod.id,
                          prod.name,
                          prod.description,
                          prod.category,
                          prod.price,
                          !prod.available,
                          prod.popular,
                          prod.imageData,
                          prod.sauceOptions ?? [],
                          prod.isPackagePromo
                            ? {
                                isPackagePromo: true,
                                packageItems: prod.packageItems ?? [],
                                originalPrice: prod.originalPrice ?? 0,
                              }
                            : undefined
                        )
                      }
                      className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer disabled:opacity-40 ${
                        prod.available ? 'bg-[#0284C7]' : 'bg-slate-300'
                      }`}
                      aria-label="Toggle availability"
                    >
                      <div
                        className={`w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                          prod.available ? 'translate-x-4.5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      disabled={!canOperateStore}
                      onClick={() => {
                        if (prod.isPackagePromo) {
                          setEditingPackagePromo(prod);
                        } else {
                          setEditingProduct(prod);
                        }
                      }}
                      className="p-1.5 rounded-lg hover:bg-[#E6F3FD] text-[#0F2438] disabled:opacity-40 cursor-pointer"
                      aria-label="Edit product"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!canOperateStore}
                      onClick={() => onDeleteProduct(prod.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-40 cursor-pointer"
                      aria-label="Delete product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: SHOP PREVIEW (Customer POV & Edit Menu Order) */}
        {selectedTab === 3 && (
          <MerchantShopPreviewTab
            store={displayStore}
            storeProducts={storeProducts}
            canOperateStore={canOperateStore && Boolean(activeStore)}
            onSaveProductOrder={onSaveProductOrder}
            onOpenCreatePackagePromo={() => setShowPackagePromoDialog(true)}
            onEditProduct={(prod) => {
              if (prod.isPackagePromo) {
                setEditingPackagePromo(prod);
              } else {
                setEditingProduct(prod);
              }
            }}
          />
        )}

        {/* TAB 4: SALES REPORT */}
        {selectedTab === 4 && (
          <MerchantSalesReportTab
            store={displayStore}
            storeName={displayStore.name}
            allStoreOrders={storeOrders}
            deliveredOrders={deliveredOrders}
            cancelledOrders={cancelledOrders}
          />
        )}

        {/* TAB 5: REVIEWS */}
        {selectedTab === 5 &&
          (() => {
            const getMerchantReviewCategories = (review: Review): string[] => {
              if (review.categories && review.categories.length > 0) {
                return review.categories;
              }
              const matchedOrder = storeOrders.find(
                (o) => o.id === review.orderId
              );
              if (!matchedOrder) return [];
              const cats = matchedOrder.items
                .map(
                  (item) =>
                    item.category ||
                    storeProducts.find((p) => p.id === item.productId)?.category ||
                    ''
                )
                .filter(Boolean);
              return Array.from(new Set(cats));
            };

            const activeReviewCat =
              reviewCategoryTab === 'All' ||
              categoryList.includes(reviewCategoryTab)
                ? reviewCategoryTab
                : 'All';
            const filteredReviews =
              activeReviewCat === 'All'
                ? storeReviews
                : storeReviews.filter((r) =>
                    getMerchantReviewCategories(r).some(
                      (c) => c.toLowerCase() === activeReviewCat.toLowerCase()
                    )
                  );

            return (
              <div className="space-y-3">
                {categoryList.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {['All', ...categoryList].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setReviewCategoryTab(cat)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                          activeReviewCat === cat
                            ? 'bg-[#0284C7] text-white border-[#0284C7]'
                            : 'bg-white text-[#4B6882] border-[#BDDDF4] hover:bg-[#E0F2FE]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                {filteredReviews.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#4B6882] border border-[#BDDDF4]/70">
                    {!isAccountApproved
                      ? 'Store reviews unlock once Admin approves your account.'
                      : activeReviewCat === 'All'
                      ? 'No customer reviews yet.'
                      : `No reviews yet for orders in the "${activeReviewCat}" category.`}
                  </div>
                ) : (
                  filteredReviews.map((review) => (
                    <div key={review.id} className="space-y-1.5">
                      <ReviewItemCard
                        review={{
                          ...review,
                          categories: getMerchantReviewCategories(review),
                        }}
                      />
                      {!review.merchantReply && (
                        <button
                          type="button"
                          disabled={!canOperateStore}
                          onClick={() => setReplyingReview(review)}
                          className="text-xs font-bold text-[#0284C7] hover:underline pl-1 disabled:opacity-40 cursor-pointer"
                        >
                          Reply to Customer
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            );
          })()}

        {/* TAB 6: SUPPORT */}
        {selectedTab === 6 && (
          <SupportTicketsHub
            tickets={tickets}
            isAdminMode={false}
            onCreateTicket={onCreateTicket}
            onOpenTicket={onOpenTicket}
          />
        )}
      </div>

      {selectedTab === 2 && canOperateStore && activeStore && (
        <button
          type="button"
          onClick={() => setShowAddProductDialog(true)}
          className="fixed bottom-6 right-6 w-14 h-14 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-lg flex items-center justify-center cursor-pointer z-30"
          aria-label="Add Menu Item"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Confirm Decline Order Modal */}
      {decliningOrder && (
        <MerchantDeclineOrderModal
          order={decliningOrder}
          defaultReason={decliningReason}
          onDismiss={() => {
            setDecliningOrder(null);
            setDecliningReason('Cancelled by store');
          }}
          onConfirm={(reason) => {
            onDeclineOrder(decliningOrder.id, reason);
            setDecliningOrder(null);
            setDecliningReason('Cancelled by store');
          }}
        />
      )}

      {/* Confirm Customer Contacted Modal */}
      {confirmingContactOrder && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-xl space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-[#0F2438]">
                Confirm Customer Contacted?
              </h3>
              <p className="text-xs text-[#4B6882]">
                {confirmingContactOrder.customerName} •{' '}
                {confirmingContactOrder.customerPhone || 'No phone number'}
              </p>
              <p className="text-xs text-[#0F2438] pt-1">
                {confirmingContactOrder.deliveryMethod === 'PASABAY' &&
                !confirmingContactOrder.riderId
                  ? 'Order will wait for an assigned rider.'
                  : 'Order will move to Preparing.'}
              </p>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setConfirmingContactOrder(null)}
                className="px-4 py-2 rounded-xl border border-[#BDDDF4] text-xs font-semibold text-[#0F2438] hover:bg-[#E6F3FD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirmOrderCallResult(confirmingContactOrder.id, true);
                  setConfirmingContactOrder(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-xs font-bold text-white cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingCategory && activeStore && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
            <h3 className="font-display text-lg font-bold text-[#0F2438]">
              Delete Category &ldquo;{deletingCategory}&rdquo;?
            </h3>
            {(() => {
              const itemsInCat = storeProducts.filter(
                (p) =>
                  p.category.toLowerCase() === deletingCategory.toLowerCase()
              ).length;
              return (
                <p className="text-xs text-[#4B6882]">
                  {itemsInCat > 0
                    ? `This category currently has ${itemsInCat} menu item(s). Deleting the category will also remove those item(s) from your menu.`
                    : 'This empty category tab will be removed from your menu.'}
                </p>
              );
            })()}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCategory(activeStore.id, deletingCategory);
                  if (
                    selectedCategoryTab.toLowerCase() ===
                    deletingCategory.toLowerCase()
                  ) {
                    setSelectedCategoryTab('All');
                  }
                  setDeletingCategory(null);
                }}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Delete Category
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddProductDialog && canOperateStore && activeStore && (
        <ProductFormDialog
          initial={null}
          defaultCategory={
            activeCatTab === 'All' ? categoryList[0] ?? 'Mains' : activeCatTab
          }
          availableCategories={categoryList}
          otherBestSellerCount={storeProducts.filter((p) => p.popular).length}
          onDismiss={() => setShowAddProductDialog(false)}
          onSave={(name, desc, cat, price, _, popular, imageData, sauces) => {
            onCreateProduct(
              activeStore,
              name,
              desc,
              cat,
              price,
              popular,
              imageData,
              sauces
            );
            setSelectedCategoryTab(cat);
            setShowAddProductDialog(false);
          }}
        />
      )}

      {editingProduct && (
        <ProductFormDialog
          initial={editingProduct}
          defaultCategory={editingProduct.category}
          availableCategories={categoryList}
          otherBestSellerCount={
            storeProducts.filter(
              (p) => p.popular && p.id !== editingProduct.id
            ).length
          }
          onDismiss={() => setEditingProduct(null)}
          onSave={(
            name,
            desc,
            cat,
            price,
            avail,
            popular,
            imageData,
            sauces
          ) => {
            onUpdateProduct(
              editingProduct.id,
              name,
              desc,
              cat,
              price,
              avail,
              popular,
              imageData,
              sauces
            );
            setEditingProduct(null);
          }}
        />
      )}

      {showPackagePromoDialog && canOperateStore && activeStore && (
        <PackagePromoDialog
          store={activeStore}
          initial={null}
          menuItems={storeProducts}
          availableCategories={categoryList}
          otherBestSellerCount={storeProducts.filter((p) => p.popular).length}
          onDismiss={() => setShowPackagePromoDialog(false)}
          onSave={(
            name,
            desc,
            cat,
            promoPrice,
            _,
            popular,
            imageData,
            packageItems,
            originalPrice
          ) => {
            onCreateProduct(
              activeStore,
              name,
              desc,
              cat,
              promoPrice,
              popular,
              imageData,
              [],
              {
                isPackagePromo: true,
                packageItems,
                originalPrice,
              }
            );
            setSelectedCategoryTab(cat);
            setShowPackagePromoDialog(false);
          }}
        />
      )}

      {editingPackagePromo && (
        <PackagePromoDialog
          store={displayStore}
          initial={editingPackagePromo}
          menuItems={storeProducts}
          availableCategories={categoryList}
          otherBestSellerCount={
            storeProducts.filter(
              (p) => p.popular && p.id !== editingPackagePromo.id
            ).length
          }
          onDismiss={() => setEditingPackagePromo(null)}
          onSave={(
            name,
            desc,
            cat,
            promoPrice,
            avail,
            popular,
            imageData,
            packageItems,
            originalPrice
          ) => {
            onUpdateProduct(
              editingPackagePromo.id,
              name,
              desc,
              cat,
              promoPrice,
              avail,
              popular,
              imageData,
              editingPackagePromo.sauceOptions ?? [],
              {
                isPackagePromo: true,
                packageItems,
                originalPrice,
              }
            );
            setEditingPackagePromo(null);
          }}
        />
      )}

      {followUpOrder && (
        <MerchantFollowUpRiderDialog
          order={followUpOrder}
          onDismiss={() => setFollowUpOrder(null)}
          onSend={(note) => {
            onFollowUpRider(followUpOrder.id, note);
            setFollowUpOrder(null);
          }}
        />
      )}

      {replyingReview && (
        <ReplyReviewDialog
          customerName={replyingReview.customerName}
          initialReply={replyingReview.merchantReply}
          onDismiss={() => setReplyingReview(null)}
          onSend={(replyText) => {
            onReplyToReview(replyingReview.id, replyText);
            setReplyingReview(null);
          }}
        />
      )}
    </div>
  );
}

function MerchantSalesReportTab({
  store,
  storeName,
  allStoreOrders,
  deliveredOrders,
  cancelledOrders,
}: {
  store: Store;
  storeName: string;
  allStoreOrders: Order[];
  deliveredOrders: Order[];
  cancelledOrders: Order[];
}) {
  const [filterView, setFilterView] = useState<'ALL' | 'DELIVERED' | 'CANCELLED'>(
    'ALL'
  );
  const serviceFeeSummary = useMemo(
    () => calculateStoreServiceFee(store, allStoreOrders),
    [store, allStoreOrders]
  );

  const grossFoodSales = deliveredOrders.reduce((s, o) => s + o.subtotal, 0);
  const totalPromoSubsidy = deliveredOrders.reduce(
    (s, o) => s + (o.merchantDeliverySubsidy ?? 0),
    0
  );
  const netFoodRevenue = Math.max(0, grossFoodSales - totalPromoSubsidy);

  const padalaCount = deliveredOrders.filter(
    (o) => !o.deliveryMethod || o.deliveryMethod === 'PADALA'
  ).length;
  const pasabayCount = deliveredOrders.filter(
    (o) => o.deliveryMethod === 'PASABAY'
  ).length;
  const pasuyoCount = deliveredOrders.filter(
    (o) => o.deliveryMethod === 'PASUYO'
  ).length;

  const topItems = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; sales: number }>();
    for (const order of deliveredOrders) {
      for (const item of order.items) {
        const key = item.name.trim().toLowerCase();
        const prev = map.get(key) ?? { name: item.name, qty: 0, sales: 0 };
        prev.qty += item.qty;
        prev.sales += item.qty * item.price;
        map.set(key, prev);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);
  }, [deliveredOrders]);

  const displayedHistory = useMemo(() => {
    const base =
      filterView === 'DELIVERED'
        ? deliveredOrders
        : filterView === 'CANCELLED'
        ? cancelledOrders
        : [...deliveredOrders, ...cancelledOrders];
    return base.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [filterView, deliveredOrders, cancelledOrders]);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0F2438] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#0284C7]" />
            {storeName} Sales Report
          </h3>
          <p className="text-xs text-[#4B6882]">
            Delivered &amp; cancelled order history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const headers = [
              'Date',
              'Order ID',
              'Status',
              'Customer',
              'Method',
              'Payment',
              'Items',
              'Subtotal',
              'Delivery Fee',
              'Total',
            ];
            const rows = displayedHistory.map((o) => [
              o.updatedAt ? new Date(o.updatedAt).toISOString() : '',
              o.id,
              o.status,
              o.customerName,
              o.deliveryMethod || 'PADALA',
              o.paymentMethod,
              o.itemsSummary,
              o.subtotal.toFixed(2),
              o.deliveryFee.toFixed(2),
              o.totalAmount.toFixed(2),
            ]);
            exportCsvFile(
              `${storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-sales-${new Date().toISOString().slice(0, 10)}.csv`,
              headers,
              rows
            );
          }}
          className="px-3 py-1.5 rounded-xl bg-white border border-[#BDDDF4] hover:bg-[#E6F3FD] text-[#0284C7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <KpiCard
          title="Delivered Food Sales"
          value={formatPeso(grossFoodSales)}
          icon={<BarChart3 className="w-4.5 h-4.5" />}
          accentClass="bg-[#0284C7]/15 text-[#0284C7]"
        />
        <KpiCard
          title="Net After Promos"
          value={formatPeso(netFoodRevenue)}
          icon={<Tag className="w-4.5 h-4.5" />}
          accentClass="bg-[#0EA5E9]/15 text-[#0EA5E9]"
        />
        <KpiCard
          title="Delivered / Total"
          value={`${deliveredOrders.length} / ${allStoreOrders.length}`}
          icon={<CheckCircle2 className="w-4.5 h-4.5" />}
          accentClass="bg-emerald-500/15 text-emerald-700"
        />
        <KpiCard
          title="Cancelled Orders"
          value={String(cancelledOrders.length)}
          icon={<AlertTriangle className="w-4.5 h-4.5" />}
          accentClass="bg-red-500/15 text-red-600"
        />
      </div>

      {/* Admin Commission / Service Fee Card */}
      <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-amber-900">
              Service Fee
            </p>
            <p className="font-display text-2xl font-bold text-[#0F2438] leading-tight">
              {formatPeso(serviceFeeSummary.unremittedAmount)}
            </p>
            <p className="text-[11px] text-amber-900/80 mt-0.5">
              {serviceFeeSummary.rate > 0
                ? `${serviceFeeSummary.unremittedOrderCount} × ${formatPeso(
                    serviceFeeSummary.rate
                  )}/order`
                : 'No rate set yet.'}
              {serviceFeeSummary.lastRemittedAt > 0
                ? ` • Remitted ${new Date(
                    serviceFeeSummary.lastRemittedAt
                  ).toLocaleDateString('en-PH', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}`
                : ''}
            </p>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
            serviceFeeSummary.unremittedAmount > 0
              ? 'bg-amber-600 text-white'
              : 'bg-emerald-600 text-white'
          }`}
        >
          {serviceFeeSummary.unremittedAmount > 0 ? 'To Remit' : 'Settled'}
        </span>
      </div>

      {/* Delivery Method Breakdown */}
      <div className="bg-white rounded-2xl p-4 border border-[#BDDDF4]/70 space-y-2">
        <h4 className="font-display text-sm font-bold text-[#0F2438]">
          Completed Deliveries by Type
        </h4>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-[#F3F9FF] rounded-xl p-2.5 border border-[#BDDDF4]/60">
            <p className="text-[11px] font-semibold text-[#4B6882]">Padala</p>
            <p className="font-display text-lg font-bold text-[#0F2438]">
              {padalaCount}
            </p>
          </div>
          <div className="bg-[#F3F9FF] rounded-xl p-2.5 border border-[#BDDDF4]/60">
            <p className="text-[11px] font-semibold text-[#4B6882]">Pasabay</p>
            <p className="font-display text-lg font-bold text-[#0284C7]">
              {pasabayCount}
            </p>
          </div>
          <div className="bg-[#F3F9FF] rounded-xl p-2.5 border border-[#BDDDF4]/60">
            <p className="text-[11px] font-semibold text-[#4B6882]">Pasuyo</p>
            <p className="font-display text-lg font-bold text-[#082F49]">
              {pasuyoCount}
            </p>
          </div>
        </div>
        {totalPromoSubsidy > 0 && (
          <p className="text-xs text-[#4B6882] pt-1">
            Total Store Delivery Promo Subsidy Paid to Riders:{' '}
            <strong className="text-[#0F2438]">
              {formatPeso(totalPromoSubsidy)}
            </strong>
          </p>
        )}
      </div>

      {/* Top Selling Dishes */}
      {topItems.length > 0 && (
        <div className="bg-white rounded-2xl p-4 border border-[#BDDDF4]/70 space-y-2">
          <h4 className="font-display text-sm font-bold text-[#0F2438]">
            Top Selling Menu Items
          </h4>
          <div className="space-y-1.5">
            {topItems.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between text-xs py-1 border-b border-[#E6F3FD] last:border-b-0"
              >
                <span className="font-semibold text-[#0F2438]">
                  {item.name} ({item.qty} sold)
                </span>
                <span className="font-bold text-[#0284C7]">
                  {formatPeso(item.sales)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recorded Completed & Cancelled Orders */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-sm font-bold text-[#0F2438]">
            Recorded Orders ({displayedHistory.length})
          </h4>
          <div className="flex gap-1">
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'DELIVERED', label: 'Delivered' },
                { id: 'CANCELLED', label: 'Cancelled' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterView(f.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                  filterView === f.id
                    ? 'bg-[#0284C7] text-white border-[#0284C7]'
                    : 'bg-white text-[#4B6882] border-[#BDDDF4]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {displayedHistory.length === 0 ? (
          <div className="bg-white rounded-2xl p-5 text-center text-xs text-[#4B6882] border border-[#BDDDF4]/70">
            No completed or cancelled orders recorded yet.
          </div>
        ) : (
          displayedHistory.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4]/70 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-sm font-bold text-[#0F2438]">
                  {order.customerName} • {formatPeso(order.subtotal)}
                </p>
                <StatusBadge status={order.status} />
              </div>
              <p className="text-xs text-[#0F2438]">{order.itemsSummary}</p>
              <p className="text-[11px] text-[#4B6882]">
                {order.deliveryMethod || 'PADALA'} •{' '}
                {new Date(order.updatedAt || order.createdAt).toLocaleString()}
                {(order.merchantDeliverySubsidy ?? 0) > 0
                  ? ` • Promo Subsidy: ${formatPeso(order.merchantDeliverySubsidy ?? 0)}`
                  : ''}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function MerchantDeclineOrderModal({
  order,
  defaultReason = 'Cancelled by store',
  onDismiss,
  onConfirm,
}: {
  order: Order;
  defaultReason?: string;
  onDismiss: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState(defaultReason);
  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F2438]">
              Confirm Decline Order?
            </h3>
            <p className="text-xs text-[#4B6882]">
              {order.customerName} • {formatPeso(order.totalAmount)}
            </p>
          </div>
        </div>

        <p className="text-xs text-[#4B6882]">
          Sigurado ka bang ide-decline ang order na ito ({order.itemsSummary})? Mano-notify ang customer na declined ang order.
        </p>

        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Reason for Customer
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Out of stock, Kitchen closed, Unreachable number"
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => onConfirm(reason.trim() || 'Cancelled by store')}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
          >
            Yes, Decline Order
          </button>
        </div>
      </div>
    </div>
  );
}

function MerchantFollowUpRiderDialog({
  order,
  onDismiss,
  onSend,
}: {
  order: Order;
  onDismiss: () => void;
  onSend: (note: string) => void;
}) {
  const [note, setNote] = useState(
    order.riderName
      ? `Hi ${order.riderName}, ready na po for pickup ang order ni ${order.customerName}.`
      : `Ready for pickup at ${order.storeName} for ${order.customerName}!`
  );
  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Follow Up Rider for Pickup (1x Only)
        </h3>
        <p className="text-xs text-[#4B6882]">
          Send your one-time pickup reminder for Order #{order.id.slice(-6)} ({order.itemsSummary}).
        </p>
        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!note.trim()}
            onClick={() => onSend(note.trim())}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-[#0284C7] text-white disabled:opacity-40 cursor-pointer"
          >
            Send Pickup Follow-Up
          </button>
        </div>
      </div>
    </div>
  );
}

function ReplyReviewDialog({
  customerName,
  initialReply,
  onDismiss,
  onSend,
}: {
  customerName: string;
  initialReply: string;
  onDismiss: () => void;
  onSend: (reply: string) => void;
}) {
  const [replyText, setReplyText] = useState(initialReply);
  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Reply to {customerName}
        </h3>
        <textarea
          rows={3}
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder="Thank you note or response"
          className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!replyText.trim()}
            onClick={() => onSend(replyText)}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-[#0284C7] text-white disabled:opacity-40 cursor-pointer"
          >
            Send Reply
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductFormDialog({
  initial,
  defaultCategory,
  availableCategories,
  otherBestSellerCount,
  onDismiss,
  onSave,
}: {
  initial: Product | null;
  defaultCategory: string;
  availableCategories: string[];
  otherBestSellerCount: number;
  onDismiss: () => void;
  onSave: (
    name: string,
    description: string,
    category: string,
    price: number,
    available: boolean,
    popular: boolean,
    imageData: string,
    sauceOptions: string[]
  ) => void;
}) {
  const bestSellerSlotsFull = otherBestSellerCount >= 3 && !initial?.popular;
  const [name, setName] = useState(initial?.name ?? '');
  const [desc, setDesc] = useState(initial?.description ?? '');
  const [category, setCategory] = useState(initial?.category ?? defaultCategory);
  const [priceText, setPriceText] = useState(
    initial ? String(Math.round(initial.price)) : ''
  );
  const [available] = useState(initial?.available ?? true);
  const [popular, setPopular] = useState(initial?.popular ?? false);
  const [imageData, setImageData] = useState(initial?.imageData ?? '');
  const [sauceOptions, setSauceOptions] = useState<string[]>(
    initial?.sauceOptions ?? []
  );
  const [customSauce, setCustomSauce] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const price = Number(priceText) || 0;
  const hasRequiredPhoto = initial !== null || imageData.trim().length > 0;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    const encoded = await encodeImageFileToDataUrl(file, 360, 0.78);
    if (encoded) setImageData(encoded);
    setIsProcessing(false);
  };

  const toggleSauce = (sauceName: string) => {
    setSauceOptions((prev) =>
      prev.includes(sauceName)
        ? prev.filter((s) => s !== sauceName)
        : prev.length < 15
        ? [...prev, sauceName]
        : prev
    );
  };

  const handleAddCustomSauce = () => {
    const clean = customSauce.trim();
    if (!clean) return;
    if (
      !sauceOptions.some((s) => s.toLowerCase() === clean.toLowerCase()) &&
      sauceOptions.length < 15
    ) {
      setSauceOptions((prev) => [...prev, clean]);
    }
    setCustomSauce('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3 max-h-[90vh] overflow-y-auto">
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          {initial ? 'Edit Menu Item' : 'Add Menu Item'}
        </h3>

        <div className="flex items-center gap-3">
          <ProductThumbnail
            imageData={imageData}
            alt="Selected product photo"
            className="w-17 h-17"
          />
          <div className="flex-1 space-y-1">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#BDDDF4] bg-[#F3F9FF] hover:bg-[#E0F2FE] text-xs font-bold text-[#0284C7] cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              {isProcessing
                ? 'Loading photo...'
                : !imageData
                ? 'Add Product Photo*'
                : 'Change Photo'}
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
            {!initial && !imageData && (
              <p className="text-[11px] text-red-600">
                Required: put a picture of your dish
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Dish Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Lemon Juice, Coke, Pork Sisig"
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Category
          </label>
          {availableCategories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                    category === cat
                      ? 'bg-[#0284C7] text-white border-[#0284C7]'
                      : 'bg-[#F3F9FF] text-[#4B6882] border-[#BDDDF4]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g., Drinks"
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Price (₱)
          </label>
          <input
            type="number"
            value={priceText}
            onChange={(e) => setPriceText(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Description
          </label>
          <textarea
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>

        {/* Free Sauces (Optional) */}
        <div className="bg-[#F3F9FF] rounded-2xl p-3 border border-[#BDDDF4] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0F2438] inline-flex items-center gap-1.5">
              <UtensilsCrossed className="w-3.5 h-3.5 text-[#0284C7]" />
              Free Sauces (Optional)
            </span>
            <span className="text-[10px] font-semibold text-[#0EA5E9]">
              No extra charge (₱0.00)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SAUCE_PRESETS.map((preset) => {
              const active = sauceOptions.includes(preset);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => toggleSauce(preset)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                    active
                      ? 'bg-[#0284C7] text-white border-[#0284C7]'
                      : 'bg-white text-[#4B6882] border-[#BDDDF4]'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {preset}
                </button>
              );
            })}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={customSauce}
              onChange={(e) => setCustomSauce(e.target.value)}
              placeholder="Add custom free sauce..."
              className="flex-1 rounded-xl border border-[#BDDDF4] bg-white px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={!customSauce.trim()}
              onClick={handleAddCustomSauce}
              className="px-3 py-1.5 rounded-xl bg-[#0284C7] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Add
            </button>
          </div>
          {sauceOptions.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {sauceOptions.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#082F49] text-[11px] font-semibold"
                >
                  {s}
                  <button
                    type="button"
                    onClick={() => toggleSauce(s)}
                    className="hover:text-red-600 cursor-pointer"
                    aria-label={`Remove ${s}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label
            className={`inline-flex items-center gap-2 text-sm ${
              bestSellerSlotsFull
                ? 'text-slate-400 cursor-not-allowed'
                : 'text-[#0F2438] cursor-pointer'
            }`}
          >
            <input
              type="checkbox"
              disabled={bestSellerSlotsFull}
              checked={popular && !bestSellerSlotsFull}
              onChange={(e) => setPopular(e.target.checked)}
            />
            Mark as Best Seller (
            {Math.min(3, otherBestSellerCount + (popular ? 1 : 0))}/3)
          </label>
          {bestSellerSlotsFull && (
            <p className="text-[11px] font-semibold text-amber-700">
              May 3 Best Sellers ka na (Top 1, 2, 3). I-uncheck muna ang isa para ma-feature ito.
            </p>
          )}
        </div>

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
              name.trim().length < 2 ||
              category.trim().length < 2 ||
              price < 1 ||
              price > 50000 ||
              !hasRequiredPhoto ||
              isProcessing
            }
            onClick={() =>
              onSave(
                name,
                desc,
                category.trim(),
                price,
                available,
                popular,
                imageData,
                sauceOptions
              )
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
