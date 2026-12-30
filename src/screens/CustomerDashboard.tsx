import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Flame,
  Gift,
  Info,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  PhoneCall,
  Plus,
  RotateCcw,
  Search,
  ShoppingCart,
  Star,
  Store as StoreIcon,
  Ticket,
  Trash2,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import {
  DashboardBannerImage,
  PendingApprovalBanner,
  ProductThumbnail,
  ReportConductDialog,
  ReviewItemCard,
  StarRatingSelector,
  StatusBadge,
} from '../components/CommonComponents';
import { LiveTrackingMapCard } from '../components/DingalanMapComponents';
import { OrderDeliveryChatModal } from '../components/OrderDeliveryChat';
import { DingalanGeo } from '../geo/dingalanGeo';
import {
  ApprovalStatus,
  CartEntry,
  DashboardRole,
  DEFAULT_STORE_CATEGORIES,
  DELIVERY_METHOD_META,
  DeliveryMethod,
  DeliveryPricingConfig,
  formatPeso,
  formatSauceSelections,
  Order,
  OrderStatus,
  Product,
  Review,
  RiderProfile,
  sortProductsForDisplay,
  Store,
  SupportTicket,
  UserProfile,
  UserVoucher,
  VoucherOffer,
} from '../types/pabili';
import { SupportTicketsHub } from './SupportChatScreen';

const FOLLOW_UP_WAIT_MS = 15 * 60 * 1000;

export function CustomerDashboard({
  userProfile,
  approvalStatus,
  rejectionReason = '',
  bannerImageData,
  pricingConfig,
  storeCategories = DEFAULT_STORE_CATEGORIES,
  claimedReferralCode = '',
  stores,
  products,
  riders,
  orders,
  reviews,
  voucherOffers,
  userVouchers,
  tickets,
  cart,
  onAddToCart,
  onDecrementCart,
  onUpdateCartSauce,
  onClearCart,
  onPlaceOrder,
  onReorderOrder,
  onCancelOrder,
  onDeleteCancelledOrder,
  onFollowUpOrder,
  onSubmitReview,
  onSkipReview,
  onBuyVoucher,
  onReportUser,
  onCreateTicket,
  onOpenTicket,
}: {
  userProfile: UserProfile | null;
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  bannerImageData?: string;
  pricingConfig: DeliveryPricingConfig;
  storeCategories?: string[];
  claimedReferralCode?: string;
  stores: Store[];
  products: Product[];
  riders: RiderProfile[];
  orders: Order[];
  reviews: Review[];
  voucherOffers: VoucherOffer[];
  userVouchers: UserVoucher[];
  tickets: SupportTicket[];
  cart: CartEntry[];
  onAddToCart: (product: Product) => void;
  onDecrementCart: (productId: string) => void;
  onUpdateCartSauce: (productId: string, sauce: string, delta: 1 | -1) => void;
  onClearCart: () => void;
  onPlaceOrder: (params: {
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
  }) => Promise<{ ok: boolean; error?: string }>;
  onReorderOrder: (order: Order) => boolean;
  onCancelOrder: (orderId: string) => void;
  onDeleteCancelledOrder: (orderId: string) => void;
  onFollowUpOrder: (
    orderId: string,
    target: 'MERCHANT' | 'RIDER',
    note: string
  ) => void;
  onSubmitReview: (
    order: Order,
    foodStars: number,
    riderStars: number,
    comment: string
  ) => void;
  onSkipReview: (orderId: string) => void;
  onBuyVoucher: (offer: VoucherOffer) => void;
  onReportUser: (
    targetUserId: string,
    targetName: string,
    targetRole: DashboardRole,
    orderId: string,
    reason: string,
    details: string
  ) => void;
  onCreateTicket: (category: string, subject: string, initialMessage: string) => void;
  onOpenTicket: (ticket: SupportTicket) => void;
}) {
  const isAccountApproved = approvalStatus === ApprovalStatus.APPROVED;
  // 0 Explore, 1 My Orders, 2 Voucher, 3 Reviews, 4 Cancelled Orders, 5 Support
  const [selectedTab, setSelectedTab] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [selectedStoreMenuCat, setSelectedStoreMenuCat] = useState<string | null>(
    null
  );
  const [showCheckoutDialog, setShowCheckoutDialog] = useState(false);
  const [reviewTargetOrder, setReviewTargetOrder] = useState<Order | null>(null);
  const [followUpTarget, setFollowUpTarget] = useState<{
    order: Order;
    target: 'MERCHANT' | 'RIDER';
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    order: Order;
    targetUid: string;
    role: DashboardRole;
  } | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [deletingCancelledOrder, setDeletingCancelledOrder] =
    useState<Order | null>(null);
  const [chatOrder, setChatOrder] = useState<Order | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const categories = [
    'All',
    ...Array.from(
      new Set([
        ...(storeCategories.length > 0
          ? storeCategories
          : DEFAULT_STORE_CATEGORIES),
        ...stores
          .filter((s) => s.approved)
          .map((s) => s.category)
          .filter(Boolean),
      ])
    ),
  ];

  const selectedStore = stores.find((s) => s.id === selectedStoreId) ?? null;
  const checkoutStore =
    stores.find((s) => s.id === cart[0]?.product.storeId) ?? selectedStore;

  const resolveReviewCategories = (review: Review): string[] => {
    if (review.categories && review.categories.length > 0) {
      return review.categories;
    }
    const matchedOrder = orders.find((o) => o.id === review.orderId);
    if (!matchedOrder) return [];
    const cats = matchedOrder.items
      .map(
        (item) =>
          item.category ||
          products.find((p) => p.id === item.productId)?.category ||
          ''
      )
      .filter(Boolean);
    return Array.from(new Set(cats));
  };

  const activeOrders = orders.filter(
    (o) =>
      o.status !== OrderStatus.DELIVERED && o.status !== OrderStatus.CANCELLED
  );
  const cancelledOrders = orders.filter(
    (o) => o.status === OrderStatus.CANCELLED
  );
  const toReviewOrders = orders.filter(
    (o) => o.status === OrderStatus.DELIVERED && !o.reviewed
  );
  const mySubmittedReviews = reviews.filter(
    (r) => !userProfile || r.customerId === userProfile.userId
  );
  const deliveredWithoutReviewEntry = orders.filter(
    (o) =>
      o.status === OrderStatus.DELIVERED &&
      o.reviewed &&
      !mySubmittedReviews.some((r) => r.orderId === o.id)
  );

  const unusedVouchers = userVouchers.filter((v) => !v.used);
  const userPoints = Number((userProfile?.points ?? 0).toFixed(2));

  const filteredStores = stores.filter((store) => {
    if (!store.approved) return false;
    const matchCat =
      selectedCategory === 'All' ||
      store.category.toLowerCase() === selectedCategory.toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      store.name.toLowerCase().includes(q) ||
      store.barangay.toLowerCase().includes(q) ||
      products.some(
        (p) => p.storeId === store.id && p.name.toLowerCase().includes(q)
      );
    return matchCat && matchSearch;
  });

  if (selectedStore) {
    const storeProducts = sortProductsForDisplay(
      products.filter((p) => p.storeId === selectedStore.id)
    );
    const topBestSellers = storeProducts
      .filter((p) => p.available && p.popular)
      .slice(0, 3);
    const extraPackagePromos = storeProducts.filter(
      (p) =>
        p.available &&
        p.isPackagePromo &&
        !topBestSellers.some((b) => b.id === p.id)
    );
    const storeMenuCategories = Array.from(
      new Set([
        ...(selectedStore.menuCategories ?? []),
        ...storeProducts.map((p) => p.category || 'Menu').filter(Boolean),
      ])
    );
    const activeCategory =
      selectedStoreMenuCat && storeMenuCategories.includes(selectedStoreMenuCat)
        ? selectedStoreMenuCat
        : null;
    const visibleProducts = activeCategory
      ? storeProducts.filter((p) => (p.category || 'Menu') === activeCategory)
      : [];

    const storeReviews = reviews.filter((r) => r.storeId === selectedStore.id);
    const visibleReviews = activeCategory
      ? storeReviews.filter((r) =>
          resolveReviewCategories(r).some(
            (c) => c.toLowerCase() === activeCategory.toLowerCase()
          )
        )
      : storeReviews;
    const storeCart = cart.filter((c) => c.product.storeId === selectedStore.id);
    const totalQty = storeCart.reduce((s, e) => s + e.quantity, 0);
    const subtotal = storeCart.reduce((s, e) => s + e.product.price * e.quantity, 0);

    return (
      <div className="max-w-3xl mx-auto px-4 pt-3 pb-28 space-y-4">
        {!isAccountApproved && (
          <PendingApprovalBanner
            approvalStatus={approvalStatus}
            roleLabel="Customer"
            rejectionReason={rejectionReason}
          />
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (activeCategory) {
                  setSelectedStoreMenuCat(null);
                } else {
                  setSelectedStoreId(null);
                  setSelectedStoreMenuCat(null);
                }
              }}
              className="p-2 rounded-xl hover:bg-[#E0F2FE] text-[#0F2438] cursor-pointer shrink-0"
              aria-label={
                activeCategory ? 'Back to categories' : 'Back to stores'
              }
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-[#0F2438] truncate">
                {activeCategory ? activeCategory : selectedStore.name}
              </h2>
              <p className="text-xs text-[#4B6882] truncate">
                {activeCategory
                  ? `${selectedStore.name} • ${selectedStore.barangay}`
                  : `${selectedStore.category} • ${selectedStore.barangay} • ${formatPeso(
                      selectedStore.deliveryFee
                    )} base delivery`}
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
              selectedStore.openStatus
                ? 'bg-[#D9EEFC] text-[#0C3654]'
                : 'bg-red-100 text-red-800'
            }`}
          >
            {selectedStore.openStatus ? 'OPEN' : 'CLOSED'}
          </span>
        </div>

        {!activeCategory ? (
          <div className="space-y-4">
            {/* Top 1, Top 2, Top 3 Best Sellers Spotlight ("Bida" section at top of Customer POV) */}
            {topBestSellers.length > 0 && (() => {
              const heroItem = topBestSellers[0];
              const secondaryFeatured = topBestSellers.slice(1);
              const heroQty = storeCart
                .filter((c) => c.product.id === heroItem.id)
                .reduce((s, c) => s + c.quantity, 0);
              const heroOrigPrice = heroItem.originalPrice ?? 0;
              const heroSavings =
                heroOrigPrice > heroItem.price
                  ? heroOrigPrice - heroItem.price
                  : 0;

              return (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#0F2438] inline-flex items-center gap-1.5">
                      <Flame className="w-5 h-5 text-amber-500" />
                      Top {topBestSellers.length} Best Seller
                      {topBestSellers.length === 1 ? '' : 's'}
                    </h3>
                    <span className="text-[11px] font-bold text-[#0284C7]">
                      Top {topBestSellers.length} / 3
                    </span>
                  </div>

                  {/* TOP 1 Hero Spotlight Card */}
                  <div className="bg-gradient-to-br from-[#082F49] via-[#0C4A6E] to-[#0284C7] rounded-3xl overflow-hidden shadow-sm border border-[#7DD3FC]/40 text-white">
                    <div className="grid grid-cols-1 sm:grid-cols-12">
                      <div className="sm:col-span-5 relative aspect-square bg-white/95 flex items-center justify-center overflow-hidden">
                        <ProductThumbnail
                          imageData={heroItem.imageData}
                          alt={heroItem.name}
                          className="w-full h-full object-contain rounded-none border-0 bg-white"
                        />
                        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400 text-amber-950 shadow-sm inline-flex items-center gap-1">
                            <Flame className="w-3 h-3" />
                            TOP 1 BEST SELLER
                          </span>
                          {heroItem.isPackagePromo && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-white shadow-sm inline-flex items-center gap-1">
                              <Package className="w-3 h-3" />
                              PACKAGE PROMO
                            </span>
                          )}
                        </div>
                        {heroSavings > 0 && (
                          <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white text-emerald-700 shadow-sm">
                            Save {formatPeso(heroSavings)}
                          </span>
                        )}
                      </div>
                      <div className="sm:col-span-7 p-4 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#BAE6FD]">
                            {heroItem.category || 'Featured'}
                          </p>
                          <h4 className="font-display text-xl font-extrabold leading-tight">
                            {heroItem.name}
                          </h4>
                          {heroItem.isPackagePromo &&
                            heroItem.packageItems &&
                            heroItem.packageItems.length > 0 && (
                              <div className="bg-white/10 rounded-xl p-2 text-[11px] text-[#E0F2FE] space-y-0.5">
                                <p className="font-bold text-white">
                                  Combo Includes:
                                </p>
                                <p className="leading-snug">
                                  {heroItem.packageItems.join(' • ')}
                                </p>
                              </div>
                            )}
                          {heroItem.description && (
                            <p className="text-xs text-[#E0F2FE] line-clamp-2">
                              {heroItem.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-baseline gap-2">
                            <span className="font-display text-xl font-extrabold text-white">
                              {formatPeso(heroItem.price)}
                            </span>
                            {heroOrigPrice > heroItem.price && (
                              <span className="text-xs line-through text-[#BAE6FD]">
                                {formatPeso(heroOrigPrice)}
                              </span>
                            )}
                          </div>

                          {!selectedStore.openStatus ? (
                            <span className="px-3 py-1.5 rounded-xl bg-white/15 text-white text-xs font-bold">
                              Closed
                            </span>
                          ) : !isAccountApproved ? (
                            <span className="px-3 py-1.5 rounded-xl bg-white/15 text-white text-xs font-bold">
                              Locked
                            </span>
                          ) : heroQty === 0 ? (
                            <button
                              type="button"
                              onClick={() => onAddToCart(heroItem)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-[#E0F2FE] text-[#0284C7] text-xs font-extrabold shadow-xs cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Order Now
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5 bg-white rounded-xl p-1 text-[#0F2438]">
                              <button
                                type="button"
                                onClick={() => onDecrementCart(heroItem.id)}
                                className="w-7 h-7 rounded-lg bg-[#E6F3FD] hover:bg-[#D9EEFC] flex items-center justify-center cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs font-extrabold w-5 text-center">
                                {heroQty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onAddToCart(heroItem)}
                                className="w-7 h-7 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white flex items-center justify-center cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* TOP 2 & TOP 3 Best Sellers */}
                  {secondaryFeatured.length > 0 && (
                    <div className="grid grid-cols-2 gap-2.5">
                      {secondaryFeatured.map((item, idx) => {
                        const rank = idx + 2;
                        const qty = storeCart
                          .filter((c) => c.product.id === item.id)
                          .reduce((s, c) => s + c.quantity, 0);
                        const orig = item.originalPrice ?? 0;
                        const save = orig > item.price ? orig - item.price : 0;
                        return (
                          <div
                            key={item.id}
                            className="bg-white rounded-2xl p-2.5 border border-[#BDDDF4] shadow-xs flex flex-col justify-between gap-2"
                          >
                            <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#F3F9FF]">
                              <ProductThumbnail
                                imageData={item.imageData}
                                alt={item.name}
                                className="w-full h-full object-contain rounded-none border-0 bg-[#F3F9FF]"
                              />
                              <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-400 text-amber-950 shadow-xs">
                                TOP {rank}
                              </span>
                              {item.isPackagePromo && (
                                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-600 text-white shadow-xs">
                                  PROMO
                                </span>
                              )}
                              {save > 0 && (
                                <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-white/95 text-emerald-700">
                                  -{formatPeso(save)}
                                </span>
                              )}
                            </div>
                            <div className="space-y-1">
                              <h5 className="font-display text-xs font-bold text-[#0F2438] truncate">
                                {item.name}
                              </h5>
                              {item.isPackagePromo &&
                                item.packageItems &&
                                item.packageItems.length > 0 && (
                                  <p className="text-[10px] text-[#4B6882] line-clamp-1">
                                    {item.packageItems.join(', ')}
                                  </p>
                                )}
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-baseline gap-1 min-w-0">
                                  <span className="text-xs font-bold text-[#0284C7]">
                                    {formatPeso(item.price)}
                                  </span>
                                  {orig > item.price && (
                                    <span className="text-[10px] line-through text-[#4B6882]">
                                      {formatPeso(orig)}
                                    </span>
                                  )}
                                </div>
                                {!selectedStore.openStatus || !isAccountApproved ? (
                                  <span className="text-[10px] font-bold text-[#4B6882]">
                                    {!selectedStore.openStatus ? 'Closed' : 'Locked'}
                                  </span>
                                ) : qty === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => onAddToCart(item)}
                                    className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                    Add
                                  </button>
                                ) : (
                                  <div className="flex items-center gap-0.5">
                                    <button
                                      type="button"
                                      onClick={() => onDecrementCart(item.id)}
                                      className="w-5.5 h-5.5 rounded-md bg-[#E6F3FD] flex items-center justify-center cursor-pointer"
                                      aria-label="Decrease quantity"
                                    >
                                      <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="text-[11px] font-bold w-3.5 text-center">
                                      {qty}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onAddToCart(item)}
                                      className="w-5.5 h-5.5 rounded-md bg-[#E6F3FD] flex items-center justify-center cursor-pointer"
                                      aria-label="Increase quantity"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Extra Package Promos (not inside Top 1–3) */}
            {extraPackagePromos.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-display text-base font-bold text-[#0F2438] inline-flex items-center gap-1.5">
                  <Package className="w-4.5 h-4.5 text-emerald-600" />
                  Package Promos ({extraPackagePromos.length})
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {extraPackagePromos.map((item) => {
                    const qty = storeCart
                      .filter((c) => c.product.id === item.id)
                      .reduce((s, c) => s + c.quantity, 0);
                    const orig = item.originalPrice ?? 0;
                    const save = orig > item.price ? orig - item.price : 0;
                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-2xl p-2.5 border border-emerald-200 shadow-xs flex flex-col justify-between gap-2"
                      >
                        <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#F3F9FF]">
                          <ProductThumbnail
                            imageData={item.imageData}
                            alt={item.name}
                            className="w-full h-full object-contain rounded-none border-0 bg-[#F3F9FF]"
                          />
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-600 text-white">
                            PROMO
                          </span>
                          {save > 0 && (
                            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-white/95 text-emerald-700">
                              -{formatPeso(save)}
                            </span>
                          )}
                        </div>
                        <div className="space-y-1">
                          <h5 className="font-display text-xs font-bold text-[#0F2438] truncate">
                            {item.name}
                          </h5>
                          {item.packageItems && item.packageItems.length > 0 && (
                            <p className="text-[10px] text-[#4B6882] line-clamp-1">
                              {item.packageItems.join(', ')}
                            </p>
                          )}
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-baseline gap-1 min-w-0">
                              <span className="text-xs font-bold text-emerald-700">
                                {formatPeso(item.price)}
                              </span>
                              {orig > item.price && (
                                <span className="text-[10px] line-through text-[#4B6882]">
                                  {formatPeso(orig)}
                                </span>
                              )}
                            </div>
                            {!selectedStore.openStatus || !isAccountApproved ? (
                              <span className="text-[10px] font-bold text-[#4B6882]">
                                {!selectedStore.openStatus ? 'Closed' : 'Locked'}
                              </span>
                            ) : qty === 0 ? (
                              <button
                                type="button"
                                onClick={() => onAddToCart(item)}
                                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                Add
                              </button>
                            ) : (
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => onDecrementCart(item.id)}
                                  className="w-5.5 h-5.5 rounded-md bg-emerald-50 flex items-center justify-center cursor-pointer"
                                  aria-label="Decrease quantity"
                                >
                                  <Minus className="w-2.5 h-2.5" />
                                </button>
                                <span className="text-[11px] font-bold w-3.5 text-center">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onAddToCart(item)}
                                  className="w-5.5 h-5.5 rounded-md bg-emerald-50 flex items-center justify-center cursor-pointer"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F2438]">
                Menu Categories
              </h3>
              <p className="text-xs text-[#4B6882]">
                Pumili ng category card para makita ang mga menu, free sauces, delivery promo, at reviews.
              </p>
            </div>

            {storeMenuCategories.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center border border-[#BDDDF4]/70">
                <UtensilsCrossed className="w-9 h-9 text-[#0284C7] mx-auto mb-2" />
                <p className="text-sm font-bold text-[#0F2438]">
                  No categories available yet
                </p>
                <p className="text-xs text-[#4B6882] mt-1">
                  This merchant hasn&apos;t added menu categories yet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {storeMenuCategories.map((cat) => {
                  const catProducts = storeProducts.filter(
                    (p) => (p.category || 'Menu') === cat
                  );
                  const catAvailableCount = catProducts.filter(
                    (p) => p.available
                  ).length;
                  const catReviewsCount = storeReviews.filter((r) =>
                    resolveReviewCategories(r).some(
                      (c) => c.toLowerCase() === cat.toLowerCase()
                    )
                  ).length;
                  const previewImage = catProducts.find(
                    (p) => p.imageData
                  )?.imageData;
                  const catPromo = selectedStore.categoryPromos?.[cat] ?? 'NONE';

                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedStoreMenuCat(cat)}
                      className="w-full text-left bg-white hover:bg-[#F8FBFF] rounded-[18px] p-4 border border-[#BDDDF4]/80 shadow-xs flex items-center justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {previewImage ? (
                          <ProductThumbnail
                            imageData={previewImage}
                            alt={cat}
                            className="w-12 h-12 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                            <UtensilsCrossed className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-display text-base font-bold text-[#0F2438] truncate">
                              {cat}
                            </h4>
                            {catPromo === 'FREE' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                FREE DELIVERY
                              </span>
                            )}
                            {catPromo === 'HALF' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DBEAFE] text-[#1E3A8A]">
                                50% OFF DF
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#4B6882]">
                            {catProducts.length} item
                            {catProducts.length === 1 ? '' : 's'}
                            {catProducts.length !== catAvailableCount
                              ? ` (${catAvailableCount} available)`
                              : ''}{' '}
                            • {catReviewsCount} review
                            {catReviewsCount === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-[#0284C7] shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-display text-lg font-bold text-[#0F2438]">
                    {activeCategory} Menu ({visibleProducts.length})
                  </h3>
                  {selectedStore.categoryPromos?.[activeCategory] === 'FREE' && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                      Free Delivery Promo!
                    </span>
                  )}
                  {selectedStore.categoryPromos?.[activeCategory] === 'HALF' && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DBEAFE] text-[#1E3A8A]">
                      50% Off Delivery Promo!
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStoreMenuCat(null)}
                  className="text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer shrink-0"
                >
                  ← All Categories
                </button>
              </div>

              {visibleProducts.length === 0 ? (
                <div className="bg-white rounded-2xl p-5 text-center border border-[#BDDDF4]/70">
                  <p className="text-sm text-[#4B6882]">
                    No menu items in this category yet.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {visibleProducts.map((product) => {
                    const matchingEntries = storeCart.filter(
                      (c) => c.product.id === product.id
                    );
                    const qty = matchingEntries.reduce(
                      (s, c) => s + c.quantity,
                      0
                    );
                    const sauces = product.sauceOptions?.filter(Boolean) ?? [];

                    return (
                      <div
                        key={product.id}
                        className="bg-white rounded-[18px] p-2.5 sm:p-3 border border-[#BDDDF4]/80 shadow-xs aspect-square flex flex-col justify-between gap-2 overflow-hidden"
                      >
                        <div className="relative flex-1 min-h-0 w-full rounded-xl overflow-hidden bg-[#F3F9FF] border border-[#BDDDF4]/50">
                          <ProductThumbnail
                            imageData={product.imageData}
                            alt={product.name}
                            className="w-full h-full object-contain rounded-none border-0 bg-[#F3F9FF]"
                          />
                          <div className="absolute top-1.5 left-1.5 flex flex-col gap-1 items-start">
                            {product.isPackagePromo && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-600 text-white shadow-xs">
                                Package Promo
                              </span>
                            )}
                            {product.popular && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-400 text-amber-950 shadow-xs">
                                Best Seller
                              </span>
                            )}
                          </div>
                          {sauces.length > 0 && (
                            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-white/95 text-[#0284C7] shadow-xs">
                              Free sauce
                            </span>
                          )}
                        </div>

                        <div className="space-y-0.5 shrink-0">
                          <h4 className="font-display text-xs sm:text-sm font-bold text-[#0F2438] truncate">
                            {product.name}
                          </h4>
                          {product.isPackagePromo &&
                            product.packageItems &&
                            product.packageItems.length > 0 && (
                              <p className="text-[10px] text-[#4B6882] truncate">
                                {product.packageItems.join(' • ')}
                              </p>
                            )}
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-baseline gap-1 min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#0284C7]">
                                {formatPeso(product.price)}
                              </p>
                              {(product.originalPrice ?? 0) > product.price && (
                                <span className="text-[10px] line-through text-[#4B6882]">
                                  {formatPeso(product.originalPrice ?? 0)}
                                </span>
                              )}
                            </div>
                            {!product.available || !selectedStore.openStatus ? (
                              <span className="text-[10px] font-bold text-red-600">
                                {!selectedStore.openStatus ? 'Closed' : 'Sold Out'}
                              </span>
                            ) : !isAccountApproved ? (
                              <span className="px-2 py-1 rounded-lg bg-slate-200 text-slate-500 text-[10px] font-bold">
                                Locked
                              </span>
                            ) : qty === 0 ? (
                              <button
                                type="button"
                                onClick={() => onAddToCart(product)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-bold cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                Add
                              </button>
                            ) : (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onDecrementCart(product.id)}
                                  className="w-6.5 h-6.5 rounded-lg bg-[#E6F3FD] hover:bg-[#D9EEFC] text-[#0F2438] flex items-center justify-center cursor-pointer"
                                  aria-label="Decrease quantity"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="text-xs font-bold w-4 text-center">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onAddToCart(product)}
                                  className="w-6.5 h-6.5 rounded-lg bg-[#E6F3FD] hover:bg-[#D9EEFC] text-[#0F2438] flex items-center justify-center cursor-pointer"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Optional Choose a Sauce panel below menu items (only for added items with sauce options) */}
              {(() => {
                const sauceCartEntries = storeCart.filter(
                  (entry) =>
                    visibleProducts.some((p) => p.id === entry.product.id) &&
                    (entry.product.sauceOptions?.filter(Boolean).length ?? 0) > 0
                );
                if (sauceCartEntries.length === 0) return null;
                return (
                  <SauceSelectionPanel
                    entries={sauceCartEntries}
                    onUpdateCartSauce={onUpdateCartSauce}
                  />
                );
              })()}
            </div>

            {/* Reviews directly below the category menu */}
            <div className="pt-2 border-t border-[#BDDDF4]/70 space-y-2.5">
              <h3 className="font-display text-lg font-bold text-[#0F2438]">
                Customer Ratings &amp; Reviews • {activeCategory} (
                {visibleReviews.length})
              </h3>
              {visibleReviews.length === 0 ? (
                <div className="bg-white rounded-2xl p-4 border border-[#BDDDF4]/70">
                  <p className="text-xs text-[#4B6882]">
                    No reviews yet from orders in the &ldquo;{activeCategory}
                    &rdquo; category.
                  </p>
                </div>
              ) : (
                visibleReviews.map((review) => (
                  <ReviewItemCard
                    key={review.id}
                    review={{
                      ...review,
                      categories: resolveReviewCategories(review),
                    }}
                  />
                ))
              )}
            </div>
          </div>
        )}

        {isAccountApproved && storeCart.length > 0 && (
          <div className="fixed bottom-4 left-0 right-0 z-30 px-4">
            <div className="max-w-3xl mx-auto">
              <button
                type="button"
                onClick={() => setShowCheckoutDialog(true)}
                className="w-full h-13.5 rounded-[18px] bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingCart className="w-4.5 h-4.5" />
                Review Basket ({totalQty}) • {formatPeso(subtotal)} + Delivery
              </button>
            </div>
          </div>
        )}

        {showCheckoutDialog && checkoutStore && cart.length > 0 && (
          <CheckoutDialog
            store={checkoutStore}
            cart={cart}
            userProfile={userProfile}
            riders={riders}
            pricingConfig={pricingConfig}
            unusedVouchers={unusedVouchers}
            defaultAddress={
              userProfile?.fullAddress ||
              userProfile?.barangay ||
              'Brgy. Poblacion, Dingalan'
            }
            onUpdateCartSauce={onUpdateCartSauce}
            onDismiss={() => setShowCheckoutDialog(false)}
            onClearCart={() => {
              onClearCart();
              setShowCheckoutDialog(false);
            }}
            onConfirm={async (payload) => {
              const result = await onPlaceOrder({
                store: checkoutStore,
                ...payload,
              });
              if (result.ok) {
                setShowCheckoutDialog(false);
                setSelectedStoreId(null);
                setSelectedStoreMenuCat(null);
                setSelectedTab(1);
              }
              return result;
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="pb-24">
      {!isAccountApproved && (
        <div className="max-w-3xl mx-auto px-4 pt-3">
          <PendingApprovalBanner
            approvalStatus={approvalStatus}
            roleLabel="Customer"
            rejectionReason={rejectionReason}
          />
        </div>
      )}

      {/* Smooth Frosted Sticky Tabs */}
      <div className="sticky-tab-bar">
        <div className="max-w-3xl mx-auto px-2 sm:px-4 flex items-center overflow-x-auto no-scrollbar">
          {(
            [
              { idx: 0 as const, label: 'Explore', badge: 0 },
              { idx: 1 as const, label: 'My Orders', badge: activeOrders.length },
              {
                idx: 2 as const,
                label: 'Voucher',
                badge: unusedVouchers.length,
              },
              { idx: 3 as const, label: 'Reviews', badge: toReviewOrders.length },
              {
                idx: 4 as const,
                label: 'Cancelled',
                badge: cancelledOrders.length,
              },
              { idx: 5 as const, label: 'Support', badge: 0 },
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
                className={`shrink-0 py-3 px-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-all duration-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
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
        {selectedTab === 0 && (
          <div className="space-y-3.5">
            <div className="relative w-full aspect-video rounded-[22px] overflow-hidden shadow-xs bg-[#082F49]">
              <DashboardBannerImage
                imageData={bannerImageData}
                fallbackSrc="/assets/images/img_food_platter.jpg"
                alt="Customer dashboard banner"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/65 via-black/30 to-transparent pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 px-4 sm:px-5 pb-3 sm:pb-4 pt-4">
                <h2 className="font-hero text-[clamp(1.65rem,4.8vw,2.55rem)] font-extrabold tracking-[-0.02em] leading-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]">
                  Anong cravings mo,{' '}
                  <span className="text-[#7DD3FC]">
                    {userProfile?.displayName?.trim().split(/\s+/)[0] ||
                      'Ka-Bayan'}
                    ?
                  </span>
                </h2>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#4B6882] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search food or local stores..."
                className="w-full bg-white rounded-2xl border border-[#BDDDF4] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
              />
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#0284C7] text-white border-[#0284C7]'
                      : 'bg-white text-[#4B6882] border-[#BDDDF4] hover:bg-[#E0F2FE]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredStores.length === 0 ? (
              <div className="bg-white rounded-[20px] p-6 text-center border border-[#BDDDF4]/70">
                <StoreIcon className="w-11 h-11 text-[#0284C7] mx-auto mb-2" />
                <p className="font-display text-base font-bold text-[#0F2438]">
                  Wala pang tindahan dito
                </p>
                <p className="text-xs text-[#4B6882] mt-1">
                  No Dingalan local stores are open in this category yet. Check back soon!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredStores.map((store) => {
                  const itemCount = products.filter(
                    (p) => p.storeId === store.id && p.available
                  ).length;
                  const hasPromo = Object.values(
                    store.categoryPromos ?? {}
                  ).some((p) => p === 'FREE' || p === 'HALF');

                  return (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => {
                        setSelectedStoreId(store.id);
                        setSelectedStoreMenuCat(null);
                      }}
                      className="w-full text-left bg-white hover:bg-[#F8FBFF] rounded-[20px] p-4 border border-[#BDDDF4]/70 shadow-xs transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-display text-lg font-bold text-[#0F2438] truncate">
                              {store.name}
                            </h3>
                            {hasPromo && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                Delivery Promo
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#4B6882]">
                            {store.category} • {store.barangay}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                            store.openStatus
                              ? 'bg-[#D9EEFC] text-[#0C3654]'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {store.openStatus ? 'OPEN' : 'CLOSED'}
                        </span>
                      </div>
                      {store.description && (
                        <p className="text-xs text-[#4B6882] mt-1.5 line-clamp-2">
                          {store.description}
                        </p>
                      )}
                      <div className="flex items-center justify-between mt-3 text-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#0F2438]">
                            <Star className="w-3.5 h-3.5 fill-[#2563EB] text-[#2563EB]" />
                            {store.ratingCount > 0
                              ? `${store.ratingAvg.toFixed(1)} (${store.ratingCount})`
                              : 'New'}
                          </span>
                          <span className="text-[#4B6882]">
                            {store.prepTimeMins} min • {formatPeso(store.deliveryFee)} base df
                          </span>
                        </div>
                        <span className="font-bold text-[#0284C7]">
                          {itemCount} items
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {selectedTab === 1 && (
          <div className="space-y-4">
            {activeOrders.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center border border-[#BDDDF4]/70">
                <UtensilsCrossed className="w-12 h-12 text-[#0284C7] mx-auto mb-2" />
                <p className="font-display text-base font-bold text-[#0F2438]">
                  No active orders right now
                </p>
                <p className="text-xs text-[#4B6882] mt-1">
                  Order from Explore to watch your live rider tracking here!
                </p>
              </div>
            ) : (
              activeOrders.map((order) => {
                const followUpRole: 'MERCHANT' | 'RIDER' | null =
                  order.status === OrderStatus.PREPARING ||
                  order.status === OrderStatus.READY_FOR_PICKUP
                    ? 'MERCHANT'
                    : order.status === OrderStatus.PICKED_UP ||
                      order.status === OrderStatus.ON_THE_WAY
                    ? 'RIDER'
                    : null;

                const elapsedMs = Math.max(0, nowMs - order.createdAt);
                const remainingMins = Math.max(
                  1,
                  Math.ceil((FOLLOW_UP_WAIT_MS - elapsedMs) / 60000)
                );
                const canFollowUpNow = elapsedMs >= FOLLOW_UP_WAIT_MS;
                const callPending =
                  order.status === OrderStatus.ACCEPTED_CALL_PENDING;
                const callFailed = order.callVerificationStatus === 'NOT_CONTACTED';

                const isPasabay = order.deliveryMethod === 'PASABAY';
                const onlineRiderIds = riders
                  .filter((r) => r.online)
                  .map((r) => r.userId);
                const declinedIds = order.declinedRiderIds ?? [];
                const allOnlineDeclined =
                  onlineRiderIds.length > 0 &&
                  onlineRiderIds.every((id) => declinedIds.includes(id));
                const waitMins = Math.floor(elapsedMs / 60000);
                const isNoActiveRider =
                  order.status === OrderStatus.PLACED &&
                  !order.riderId &&
                  (onlineRiderIds.length === 0 ||
                    allOnlineDeclined ||
                    (waitMins >= 3 && !order.offeredRiderId));
                const noRiderMessage =
                  onlineRiderIds.length === 0
                    ? 'Walang active rider online ngayon.'
                    : allOnlineDeclined
                    ? 'Walang rider na tumanggap sa ngayon.'
                    : 'Wala pang rider na tumanggap matapos ang 3 minuto.';

                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-[22px] p-4 border-2 border-[#BDDDF4] shadow-sm space-y-3"
                  >
                    {/* Unified Order Header */}
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E6F3FD]">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0284C7] text-[10px] font-bold">
                            Order #{order.id.slice(-6)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#F3F9FF] text-[#082F49] text-[10px] font-bold border border-[#BDDDF4]">
                            {DELIVERY_METHOD_META[order.deliveryMethod || 'PADALA'].title}
                          </span>
                        </div>
                        <h4 className="font-display text-base font-bold text-[#0F2438] mt-1 truncate">
                          {order.storeName}
                        </h4>
                      </div>
                      <StatusBadge status={order.status} />
                    </div>

                    {/* Rider-First Status Banner */}
                    {order.status === OrderStatus.PLACED && (
                      order.riderId ? (
                        <div className="rounded-xl p-3 text-xs flex items-start gap-2.5 border bg-emerald-50 border-emerald-200 text-emerald-950">
                          <Clock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                          <div>
                            <p className="font-bold">
                              Rider Confirmed: {order.riderName || 'Assigned Rider'}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-relaxed">
                              Hintayin ang tawag ng {order.storeName}.
                            </p>
                          </div>
                        </div>
                      ) : isNoActiveRider ? (
                        <div className="rounded-xl p-3 text-xs border bg-red-50 border-red-200 text-red-950 space-y-2">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                            <div>
                              <p className="font-bold text-red-800">
                                No Active Rider Available
                              </p>
                              <p className="mt-0.5 text-[11px] text-red-800/90 leading-relaxed">
                                {noRiderMessage} Pwede kang maghintay pa o i-cancel ang order.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!isAccountApproved}
                            onClick={() => setCancellingOrder(order)}
                            className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                          >
                            Cancel Order
                          </button>
                        </div>
                      ) : (
                        <div className="rounded-xl px-3 py-2.5 text-xs flex items-center justify-between gap-2 border bg-amber-50 border-amber-200 text-amber-950">
                          <p className="font-bold flex items-center gap-2">
                            <Clock className="w-4 h-4 shrink-0 text-amber-600" />
                            Waiting for Active Rider
                          </p>
                          {waitMins >= 1 && (
                            <span className="text-[11px] font-semibold text-amber-800 shrink-0">
                              {waitMins}m
                            </span>
                          )}
                        </div>
                      )
                    )}

                    {/* Pasabay / Batch Order Status */}
                    {isPasabay && order.status !== OrderStatus.PLACED && (
                      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-xs text-indigo-950 flex items-start gap-2.5">
                        <Clock className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-indigo-900">
                            Pasabay Batch Order
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed">
                            {!order.riderId
                              ? 'Waiting for Active Rider'
                              : `Rider ${order.riderName || ''} accepted${
                                  order.batchRouteName
                                    ? ` (${order.batchRouteName})`
                                    : ''
                                }.`}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Call Verification Prompt */}
                    {callPending && (
                      <div
                        className={`rounded-xl p-3 text-xs flex items-start gap-2.5 border ${
                          callFailed
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        <PhoneCall className="w-4.5 h-4.5 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">
                            {callFailed
                              ? 'Not Contacted — Order Pending Confirmation'
                              : 'Required: Sagutin ang Tawag ni Merchant!'}
                          </p>
                          <p className="mt-0.5">
                            {callFailed
                              ? `Unreachable at ${userProfile?.phone || order.customerPhone || 'your number'}. Keep phone open.`
                              : `Answer ${order.storeName}'s call (${userProfile?.phone || order.customerPhone || ''}) to confirm.`}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Order Summary & Cost Breakdown */}
                    <div className="bg-[#F3F9FF] rounded-2xl p-3 border border-[#BDDDF4]/70 space-y-1.5">
                      <p className="text-sm font-semibold text-[#0F2438]">
                        {order.itemsSummary}
                      </p>
                      <p className="text-xs text-[#4B6882]">
                        Total: <strong>{formatPeso(order.totalAmount)}</strong> ({order.paymentMethod}) •{' '}
                        {order.deliveryAddress}
                      </p>
                      <div className="flex flex-wrap gap-1.5 text-[11px] pt-0.5">
                        <span className="px-2 py-0.5 rounded-full bg-white text-[#4B6882] font-semibold border border-[#BDDDF4]">
                          DF Paid: {formatPeso(order.deliveryFee)}
                        </span>
                        {(order.merchantDeliverySubsidy ?? 0) > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                            Store Promo Covered: {formatPeso(order.merchantDeliverySubsidy ?? 0)}
                          </span>
                        )}
                      </div>
                      {order.riderName && (
                        <p className="text-xs font-semibold text-[#0284C7] pt-0.5">
                          Rider: {order.riderName} ({order.riderVehicle || 'Motorcycle'})
                          {order.riderPlateNumber
                            ? ` • Plate No.: ${order.riderPlateNumber}`
                            : ''}
                        </p>
                      )}
                    </div>

                    {/* Embedded Live Tracker Map & Timeline inside the same Order Card */}
                    <div className="pt-1 border-t border-[#E6F3FD]">
                      <LiveTrackingMapCard order={order} embedded={true} />
                    </div>

                    {/* Ephemeral Chat with Assigned Rider (5 messages each) */}
                    {order.riderId &&
                      order.status !== OrderStatus.DELIVERED &&
                      order.status !== OrderStatus.CANCELLED && (
                        <button
                          type="button"
                          disabled={!isAccountApproved}
                          onClick={() => setChatOrder(order)}
                          className="w-full py-2 px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Chat Rider ({order.riderName || 'Assigned Rider'})
                        </button>
                      )}

                    {/* Follow-up & Cancel Actions */}
                    {followUpRole && (
                      <div className="pt-1 space-y-1.5">
                        <button
                          type="button"
                          disabled={!isAccountApproved || !canFollowUpNow}
                          onClick={() =>
                            setFollowUpTarget({ order, target: followUpRole })
                          }
                          className="w-full py-2 px-3 rounded-xl border border-[#0284C7] bg-[#E0F2FE]/60 hover:bg-[#E0F2FE] text-xs font-bold text-[#0284C7] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:border-[#BDDDF4] disabled:text-[#4B6882] cursor-pointer"
                        >
                          {canFollowUpNow ? (
                            <>
                              <BellRing className="w-3.5 h-3.5" />
                              Follow Up{' '}
                              {followUpRole === 'MERCHANT' ? 'Merchant' : 'Rider'}
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5" />
                              Follow Up{' '}
                              {followUpRole === 'MERCHANT' ? 'Merchant' : 'Rider'}{' '}
                              (available after 15 mins • {remainingMins}m left)
                            </>
                          )}
                        </button>
                        {order.customerFollowUpAt && (
                          <p className="text-[11px] font-semibold text-[#0EA5E9]">
                            ✓ Follow-up sent to{' '}
                            {order.customerFollowUpTarget === 'MERCHANT'
                              ? 'Merchant'
                              : 'Rider'}
                            {order.customerFollowUpNote
                              ? `: "${order.customerFollowUpNote}"`
                              : ''}
                          </p>
                        )}
                      </div>
                    )}

                    {order.status === OrderStatus.PLACED ? (
                      !isNoActiveRider && (
                        <button
                          type="button"
                          disabled={!isAccountApproved}
                          onClick={() => setCancellingOrder(order)}
                          className="w-full py-2 rounded-xl border border-[#BDDDF4] text-sm font-semibold text-[#0F2438] hover:bg-[#E6F3FD] disabled:opacity-40 cursor-pointer"
                        >
                          Cancel Order
                        </button>
                      )
                    ) : (
                      <p className="text-[11px] font-medium text-[#4B6882]">
                        Accepted by merchant — cancellation is no longer available.
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {selectedTab === 2 && (() => {
          const effectiveReferredCode =
            userProfile?.referredByCode || claimedReferralCode;
          const referralPts = Number((userProfile?.referralPoints ?? 0).toFixed(2));
          const referralCount = userProfile?.referralCount ?? 0;

          return (
          <div className="space-y-4">
            {/* Pabili Rewards Points Card (+0.05 per delivered order) */}
            <div className="bg-gradient-to-br from-[#0284C7] to-[#0369A1] text-white rounded-3xl p-4.5 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[#E0F2FE] font-semibold">
                    Pabili Rewards Points
                  </p>
                  <p className="font-display text-3xl font-bold mt-0.5">
                    {userPoints.toFixed(2)} pts
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
                  <Gift className="w-5 h-5 text-white" />
                </div>
              </div>
              <p className="text-xs text-[#E0F2FE]">
                <strong>+0.05 pts</strong> per delivered order.
              </p>

              {/* Separate Referral Points & Code Section */}
              <div className="bg-white/12 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-[#E0F2FE] font-semibold">
                      Referral Points (Hiwalay sa Pabili Rewards)
                    </p>
                    <p className="font-display text-xl font-bold">
                      {referralPts.toFixed(2)} pts
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/20 text-white text-[11px] font-bold shrink-0">
                    {referralCount} registered
                  </span>
                </div>
                <p className="text-[11px] text-[#E0F2FE]/95">
                  <strong>+0.25 pts</strong> per referred signup.
                </p>
                <div className="bg-white/10 rounded-xl p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#E0F2FE]">
                      Your Unique Referral Code
                    </p>
                    <p className="font-display text-base font-bold tracking-wide truncate">
                      {userProfile?.referralCode || 'Generating...'}
                    </p>
                  </div>
                  {userProfile?.referralCode && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          userProfile.referralCode || ''
                        );
                        setCopiedCode(true);
                        window.setTimeout(() => setCopiedCode(false), 2000);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white text-[#0284C7] text-xs font-bold inline-flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy Code
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {effectiveReferredCode && (
                <div className="bg-white/12 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#E0F2FE]">
                    Registered with Referral Code:
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white text-[#0284C7] font-bold shrink-0">
                    {effectiveReferredCode} ✓
                  </span>
                </div>
              )}
            </div>

            {/* Admin Voucher Offers */}
            <div className="space-y-2.5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F2438]">
                  Buy Free Delivery Vouchers
                </h3>
                <p className="text-xs text-[#4B6882]">
                  Single-use Free Delivery vouchers.
                </p>
              </div>

              {voucherOffers.filter((o) => o.active).length === 0 ? (
                <div className="bg-white rounded-2xl p-5 text-center border border-[#BDDDF4]/70">
                  <Ticket className="w-9 h-9 text-[#0284C7] mx-auto mb-1.5" />
                  <p className="text-sm font-bold text-[#0F2438]">
                    No voucher offers posted yet
                  </p>
                  <p className="text-xs text-[#4B6882] mt-0.5">
                    Magpo-post si Admin ng mga Free Delivery voucher offers dito soon!
                  </p>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {voucherOffers
                    .filter((o) => o.active)
                    .map((offer) => {
                      const canAfford = userPoints + 0.0001 >= offer.pointsCost;
                      return (
                        <div
                          key={offer.id}
                          className="bg-white rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            {offer.imageData ? (
                              <img
                                src={offer.imageData}
                                alt={offer.title}
                                className="w-16 h-16 aspect-square rounded-2xl object-cover border border-[#BDDDF4] shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-16 aspect-square rounded-2xl bg-[#E0F2FE] border border-[#BDDDF4] flex items-center justify-center shrink-0">
                                <Ticket className="w-7 h-7 text-[#0284C7]" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0284C7] text-[10px] font-bold">
                                  {offer.category === 'All'
                                    ? 'All Categories'
                                    : offer.category}
                                </span>
                                <span className="text-xs font-bold text-[#0F2438]">
                                  {offer.pointsCost.toFixed(2)} pts
                                </span>
                              </div>
                              <h4 className="font-display text-base font-bold text-[#0F2438] mt-1 leading-snug">
                                {offer.title}
                              </h4>
                              {offer.description && (
                                <p className="text-xs text-[#4B6882] mt-0.5">
                                  {offer.description}
                                </p>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!isAccountApproved || !canAfford}
                            onClick={() => onBuyVoucher(offer)}
                            className="w-full py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                          >
                            {canAfford
                              ? `Redeem (${offer.pointsCost.toFixed(2)} pts)`
                              : `Need ${(offer.pointsCost - userPoints).toFixed(2)} more pts`}
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Customer Owned Vouchers */}
            <div className="space-y-2.5">
              <h3 className="font-display text-lg font-bold text-[#0F2438]">
                My Vouchers ({unusedVouchers.length} active)
              </h3>
              {userVouchers.length === 0 ? (
                <div className="bg-white rounded-2xl p-4 border border-[#BDDDF4]/70 text-xs text-[#4B6882]">
                  Wala ka pang nabiling voucher. Mag-ipon ng Pabili Rewards points (+0.05 pts per delivered order)!
                </div>
              ) : (
                <div className="space-y-2">
                  {userVouchers.map((v) => (
                    <div
                      key={v.id}
                      className={`rounded-2xl p-3.5 border flex items-center justify-between gap-2.5 ${
                        v.used
                          ? 'bg-slate-50 border-slate-200 opacity-70'
                          : 'bg-white border-[#BDDDF4]/80 shadow-xs'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {v.imageData ? (
                          <img
                            src={v.imageData}
                            alt={v.title}
                            className="w-12 h-12 aspect-square rounded-xl object-cover border border-[#BDDDF4] shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 aspect-square rounded-xl bg-[#E0F2FE] border border-[#BDDDF4] flex items-center justify-center shrink-0">
                            <Ticket className="w-5 h-5 text-[#0284C7]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-[#0F2438] truncate">
                            {v.title}
                          </p>
                          <p className="text-xs text-[#4B6882]">
                            Category: {v.category} • Single-use Free Delivery
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                          v.used
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {v.used ? 'Used (1x)' : 'Ready at Checkout'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          );
        })()}

        {selectedTab === 3 && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F2438]">
                  To Review (Optional • {toReviewOrders.length})
                </h3>
                <p className="text-xs text-[#4B6882]">
                  Optional lang ang review — pwede kang mag-rate, mag-skip, o mag-report kung may problema pagkatapos ng delivery.
                </p>
              </div>

              {toReviewOrders.length === 0 ? (
                <div className="bg-white rounded-2xl p-5 text-center border border-[#BDDDF4]/70">
                  <Star className="w-8 h-8 text-[#0284C7] mx-auto mb-1.5" />
                  <p className="text-sm font-bold text-[#0F2438]">
                    All caught up!
                  </p>
                  <p className="text-xs text-[#4B6882] mt-0.5">
                    Wala pang pending na order para i-review sa ngayon.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {toReviewOrders.map((order) => (
                    <div
                      key={order.id}
                      className="bg-white rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-bold text-[#0F2438]">
                          {order.storeName}
                        </h4>
                        <StatusBadge status={order.status} />
                      </div>
                      <p className="text-sm text-[#0F2438]">
                        {order.itemsSummary}
                      </p>
                      <p className="text-xs text-[#4B6882]">
                        Total: {formatPeso(order.totalAmount)}
                        {order.riderName
                          ? ` • Rider: ${order.riderName}${
                              order.riderPlateNumber
                                ? ` (${order.riderPlateNumber})`
                                : ''
                            }`
                          : ''}
                      </p>
                      {order.deliveryProofImage && (
                        <div className="flex items-center gap-2.5 bg-[#F3F9FF] rounded-xl p-2 border border-[#BDDDF4]/60">
                          <img
                            src={order.deliveryProofImage}
                            alt="Proof of delivery"
                            className="w-11 h-11 rounded-lg object-cover border border-[#BDDDF4]"
                          />
                          <span className="text-[11px] font-medium text-[#4B6882]">
                            Delivery proof photo uploaded by {order.riderName || 'Rider'}
                          </span>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={!isAccountApproved}
                          onClick={() => setReviewTargetOrder(order)}
                          className="flex-1 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                        >
                          <Star className="w-4 h-4 fill-white" />
                          Rate &amp; Review (Optional)
                        </button>
                        <button
                          type="button"
                          disabled={!isAccountApproved}
                          onClick={() => onSkipReview(order.id)}
                          className="px-3.5 py-2.5 rounded-xl border border-[#BDDDF4] text-xs font-semibold text-[#4B6882] hover:bg-[#E6F3FD] disabled:opacity-40 cursor-pointer"
                        >
                          Skip
                        </button>
                      </div>
                      <div className="flex items-center gap-4 pt-1">
                        <button
                          type="button"
                          disabled={!isAccountApproved}
                          onClick={() =>
                            setReportTarget({
                              order,
                              targetUid: order.storeOwnerId,
                              role: DashboardRole.MERCHANT,
                            })
                          }
                          className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-40 cursor-pointer"
                        >
                          Report Merchant
                        </button>
                        {order.riderId && (
                          <button
                            type="button"
                            disabled={!isAccountApproved}
                            onClick={() =>
                              setReportTarget({
                                order,
                                targetUid: order.riderId,
                                role: DashboardRole.RIDER,
                              })
                            }
                            className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-40 cursor-pointer"
                          >
                            Report Rider
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F2438]">
                  My Submitted Reviews ({mySubmittedReviews.length})
                </h3>
                <p className="text-xs text-[#4B6882]">
                  Mga naipadala mong rating at review, kasama ang report option para sa Merchant at Rider.
                </p>
              </div>

              {mySubmittedReviews.length === 0 &&
              deliveredWithoutReviewEntry.length === 0 ? (
                <div className="bg-white rounded-2xl p-5 text-center border border-[#BDDDF4]/70">
                  <p className="text-xs text-[#4B6882]">
                    Wala ka pang nai-submit na review. Optional lang ito!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {mySubmittedReviews.map((review) => {
                    const matchedOrder = orders.find(
                      (o) => o.id === review.orderId
                    );
                    return (
                      <div
                        key={review.id}
                        className="bg-white rounded-[18px] p-3.5 border border-[#BDDDF4]/70 shadow-xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#0284C7]">
                            {review.storeName}
                          </p>
                          <span className="text-[11px] font-semibold text-[#0EA5E9]">
                            ✓ Reviewed
                          </span>
                        </div>
                        <ReviewItemCard
                          review={{
                            ...review,
                            categories: resolveReviewCategories(review),
                          }}
                        />
                        {matchedOrder?.deliveryProofImage && (
                          <div className="flex items-center gap-2.5 bg-[#F3F9FF] rounded-xl p-2 border border-[#BDDDF4]/60">
                            <img
                              src={matchedOrder.deliveryProofImage}
                              alt="Proof of delivery"
                              className="w-10 h-10 rounded-lg object-cover border border-[#BDDDF4]"
                            />
                            <span className="text-[11px] font-medium text-[#4B6882]">
                              Delivery proof photo saved ({matchedOrder.riderName || 'Rider'})
                            </span>
                          </div>
                        )}
                        {matchedOrder && (
                          <div className="flex items-center gap-4 pt-1">
                            <button
                              type="button"
                              disabled={!isAccountApproved}
                              onClick={() =>
                                setReportTarget({
                                  order: matchedOrder,
                                  targetUid: matchedOrder.storeOwnerId,
                                  role: DashboardRole.MERCHANT,
                                })
                              }
                              className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-40 cursor-pointer"
                            >
                              Report Merchant
                            </button>
                            {matchedOrder.riderId && (
                              <button
                                type="button"
                                disabled={!isAccountApproved}
                                onClick={() =>
                                  setReportTarget({
                                    order: matchedOrder,
                                    targetUid: matchedOrder.riderId,
                                    role: DashboardRole.RIDER,
                                  })
                                }
                                className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-40 cursor-pointer"
                              >
                                Report Rider
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {deliveredWithoutReviewEntry.map((order) => (
                    <div
                      key={order.id}
                      className="bg-white rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-sm font-bold text-[#0F2438]">
                          {order.storeName}
                        </h4>
                        <StatusBadge status={order.status} />
                      </div>
                      <p className="text-xs text-[#0F2438]">
                        {order.itemsSummary}
                      </p>
                      <div className="flex items-center gap-4 pt-1">
                        <button
                          type="button"
                          disabled={!isAccountApproved}
                          onClick={() =>
                            setReportTarget({
                              order,
                              targetUid: order.storeOwnerId,
                              role: DashboardRole.MERCHANT,
                            })
                          }
                          className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-40 cursor-pointer"
                        >
                          Report Merchant
                        </button>
                        {order.riderId && (
                          <button
                            type="button"
                            disabled={!isAccountApproved}
                            onClick={() =>
                              setReportTarget({
                                order,
                                targetUid: order.riderId,
                                role: DashboardRole.RIDER,
                              })
                            }
                            className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-40 cursor-pointer"
                          >
                            Report Rider
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {selectedTab === 4 && (
          <div className="space-y-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F2438]">
                Cancelled Orders ({cancelledOrders.length})
              </h3>
              <p className="text-xs text-[#4B6882]">
                Mga kinanselang order — pwede mong i-reorder ulit sa isang pindot.
              </p>
            </div>

            {cancelledOrders.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center border border-[#BDDDF4]/70">
                <XCircle className="w-11 h-11 text-[#0284C7] mx-auto mb-2" />
                <p className="font-display text-base font-bold text-[#0F2438]">
                  No cancelled orders
                </p>
                <p className="text-xs text-[#4B6882] mt-1">
                  Cancelled orders will appear here so you can easily reorder them later.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {cancelledOrders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-base font-bold text-[#0F2438]">
                        {order.storeName}
                      </h4>
                      <StatusBadge status={order.status} />
                    </div>
                    <p className="text-sm text-[#0F2438]">{order.itemsSummary}</p>
                    <p className="text-xs text-[#4B6882]">
                      Total: {formatPeso(order.totalAmount)} ({order.paymentMethod}) •{' '}
                      {order.deliveryAddress}
                    </p>
                    {order.trackingNote && (
                      <p className="text-[11px] font-medium text-[#4B6882] bg-[#F3F9FF] px-3 py-1.5 rounded-xl border border-[#BDDDF4]/60">
                        {order.trackingNote}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={!isAccountApproved}
                        onClick={() => {
                          if (onReorderOrder(order)) {
                            setShowCheckoutDialog(true);
                          }
                        }}
                        className="flex-1 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Reorder Items
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingCancelledOrder(order)}
                        className="px-3.5 py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        aria-label="Delete cancelled order"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {selectedTab === 5 && (
          <SupportTicketsHub
            tickets={tickets}
            isAdminMode={false}
            onCreateTicket={onCreateTicket}
            onOpenTicket={onOpenTicket}
          />
        )}
      </div>

      {/* Floating Cart Bar on Explore Tab */}
      {selectedTab === 0 && isAccountApproved && cart.length > 0 && (
        <div className="fixed bottom-4 left-0 right-0 z-30 px-4">
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() => {
                if (checkoutStore) {
                  setSelectedStoreId(checkoutStore.id);
                  setShowCheckoutDialog(true);
                }
              }}
              className="w-full px-4 py-3.5 rounded-[18px] bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-lg flex items-center justify-between text-sm font-bold cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <ShoppingCart className="w-4.5 h-4.5" />
                {cart.reduce((s, e) => s + e.quantity, 0)} item(s) •{' '}
                {cart[0].product.storeName}
              </span>
              <span>
                {formatPeso(
                  cart.reduce((s, e) => s + e.product.price * e.quantity, 0)
                )}{' '}
                Checkout →
              </span>
            </button>
          </div>
        </div>
      )}

      {showCheckoutDialog && checkoutStore && cart.length > 0 && (
        <CheckoutDialog
          store={checkoutStore}
          cart={cart}
          userProfile={userProfile}
          riders={riders}
          pricingConfig={pricingConfig}
          unusedVouchers={unusedVouchers}
          defaultAddress={
            userProfile?.fullAddress ||
            userProfile?.barangay ||
            'Brgy. Poblacion, Dingalan'
          }
          onUpdateCartSauce={onUpdateCartSauce}
          onDismiss={() => setShowCheckoutDialog(false)}
          onClearCart={() => {
            onClearCart();
            setShowCheckoutDialog(false);
          }}
          onConfirm={async (payload) => {
            const result = await onPlaceOrder({
              store: checkoutStore,
              ...payload,
            });
            if (result.ok) {
              setShowCheckoutDialog(false);
              setSelectedStoreId(null);
              setSelectedStoreMenuCat(null);
              setSelectedTab(1);
            }
            return result;
          }}
        />
      )}

      {followUpTarget && (
        <CustomerFollowUpDialog
          order={followUpTarget.order}
          target={followUpTarget.target}
          onDismiss={() => setFollowUpTarget(null)}
          onSend={(note) => {
            onFollowUpOrder(
              followUpTarget.order.id,
              followUpTarget.target,
              note
            );
            setFollowUpTarget(null);
          }}
        />
      )}

      {reviewTargetOrder && (
        <RateOrderDialog
          order={reviewTargetOrder}
          onDismiss={() => setReviewTargetOrder(null)}
          onSubmit={(foodStars, riderStars, comment) => {
            onSubmitReview(reviewTargetOrder, foodStars, riderStars, comment);
            setReviewTargetOrder(null);
          }}
        />
      )}

      {reportTarget && (
        <ReportConductDialog
          targetName={
            reportTarget.role === DashboardRole.RIDER
              ? reportTarget.order.riderName
              : reportTarget.order.storeName
          }
          targetRole={reportTarget.role}
          orderId={reportTarget.order.id}
          onDismiss={() => setReportTarget(null)}
          onSubmit={(reason, details) => {
            const targetName =
              reportTarget.role === DashboardRole.RIDER
                ? reportTarget.order.riderName
                : reportTarget.order.storeName;
            onReportUser(
              reportTarget.targetUid,
              targetName,
              reportTarget.role,
              reportTarget.order.id,
              reason,
              details
            );
            setReportTarget(null);
          }}
        />
      )}

      {/* Confirm Cancel Order Modal */}
      {cancellingOrder && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-xl space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-[#0F2438]">
                Cancel Order?
              </h3>
              <p className="text-xs text-[#4B6882]">
                {cancellingOrder.storeName} • {formatPeso(cancellingOrder.totalAmount)}
              </p>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                className="px-4 py-2 rounded-xl border border-[#BDDDF4] text-xs font-semibold text-[#0F2438] hover:bg-[#E6F3FD] cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={() => {
                  onCancelOrder(cancellingOrder.id);
                  setCancellingOrder(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white cursor-pointer"
              >
                Yes, Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Cancelled Order Modal */}
      {deletingCancelledOrder && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-xl space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-[#0F2438]">
                Delete Cancelled Order?
              </h3>
              <p className="text-xs text-[#4B6882]">
                {deletingCancelledOrder.storeName} •{' '}
                {formatPeso(deletingCancelledOrder.totalAmount)}
              </p>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setDeletingCancelledOrder(null)}
                className="px-4 py-2 rounded-xl border border-[#BDDDF4] text-xs font-semibold text-[#0F2438] hover:bg-[#E6F3FD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCancelledOrder(deletingCancelledOrder.id);
                  setDeletingCancelledOrder(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ephemeral Delivery Chat Modal */}
      {chatOrder && userProfile && (
        <OrderDeliveryChatModal
          orderId={chatOrder.id}
          counterpartName={chatOrder.riderName || 'Rider'}
          currentUserId={userProfile.userId}
          currentUserName={userProfile.displayName || 'Customer'}
          senderRole="CUSTOMER"
          onClose={() => setChatOrder(null)}
        />
      )}
    </div>
  );
}

function SauceSelectionPanel({
  entries,
  onUpdateCartSauce,
  compact = false,
}: {
  entries: CartEntry[];
  onUpdateCartSauce: (productId: string, sauce: string, delta: 1 | -1) => void;
  compact?: boolean;
}) {
  const sauceEntries = entries.filter(
    (entry) => (entry.product.sauceOptions?.filter(Boolean).length ?? 0) > 0
  );
  if (sauceEntries.length === 0) return null;

  return (
    <div
      className={`bg-white rounded-2xl border border-[#BDDDF4] shadow-xs space-y-3 ${
        compact ? 'p-3' : 'p-3.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-sm font-bold text-[#0F2438]">
            Choose a Sauce <span className="text-[#4B6882] font-normal">(Optional)</span>
          </h4>
          <p className="text-[11px] text-[#4B6882]">
            Free sauce — max quantity ay katumbas ng order quantity mo. Okay lang kahit hindi pumili.
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        {sauceEntries.map((entry) => {
          const options = entry.product.sauceOptions?.filter(Boolean) ?? [];
          const selections = entry.sauceSelections ?? {};
          const totalSelected = Object.values(selections).reduce(
            (sum, n) => sum + (n > 0 ? n : 0),
            0
          );
          const maxAllowed = entry.quantity;
          const remaining = Math.max(0, maxAllowed - totalSelected);

          return (
            <div
              key={entry.product.id}
              className="rounded-xl bg-[#F3F9FF] border border-[#BDDDF4]/70 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F2438] truncate">
                  {entry.quantity}x {entry.product.name}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    totalSelected === maxAllowed
                      ? 'bg-[#0284C7] text-white'
                      : 'bg-white text-[#0284C7] border border-[#BDDDF4]'
                  }`}
                >
                  {totalSelected} / {maxAllowed} selected
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {options.map((sauce) => {
                  const count = selections[sauce] ?? 0;
                  const canAdd = remaining > 0;
                  return (
                    <div
                      key={sauce}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px] font-semibold transition-colors ${
                        count > 0
                          ? 'bg-[#E0F2FE] border-[#0284C7] text-[#082F49]'
                          : 'bg-white border-[#BDDDF4] text-[#0F2438]'
                      }`}
                    >
                      <span>{sauce}</span>
                      <div className="inline-flex items-center gap-1 ml-0.5">
                        <button
                          type="button"
                          disabled={count <= 0}
                          onClick={() =>
                            onUpdateCartSauce(entry.product.id, sauce, -1)
                          }
                          className="w-5 h-5 rounded-md bg-white border border-[#BDDDF4] text-[#0F2438] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                          aria-label={`Remove ${sauce}`}
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
                        <span className="w-3.5 text-center font-bold tabular-nums">
                          {count}
                        </span>
                        <button
                          type="button"
                          disabled={!canAdd}
                          onClick={() =>
                            onUpdateCartSauce(entry.product.id, sauce, 1)
                          }
                          className="w-5 h-5 rounded-md bg-[#0284C7] text-white flex items-center justify-center disabled:opacity-35 cursor-pointer"
                          aria-label={`Add ${sauce}`}
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CustomerFollowUpDialog({
  order,
  target,
  onDismiss,
  onSend,
}: {
  order: Order;
  target: 'MERCHANT' | 'RIDER';
  onDismiss: () => void;
  onSend: (note: string) => void;
}) {
  const [note, setNote] = useState(
    target === 'MERCHANT'
      ? `Follow up po sa order ko (${order.itemsSummary}). Kumusta na po ang pag-prepare?`
      : `Follow up po Rider ${order.riderName || ''}, nasaan na po banda ang delivery ko?`
  );
  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Follow Up {target === 'MERCHANT' ? order.storeName : order.riderName || 'Rider'}
        </h3>
        <p className="text-xs text-[#4B6882]">
          Send a follow-up alert regarding Order #{order.id.slice(-6)}.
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
            Send Follow Up
          </button>
        </div>
      </div>
    </div>
  );
}

function CheckoutDialog({
  store,
  cart,
  userProfile,
  riders,
  pricingConfig,
  unusedVouchers,
  defaultAddress,
  onUpdateCartSauce,
  onDismiss,
  onClearCart,
  onConfirm,
}: {
  store: Store;
  cart: CartEntry[];
  userProfile: UserProfile | null;
  riders: RiderProfile[];
  pricingConfig: DeliveryPricingConfig;
  unusedVouchers: UserVoucher[];
  defaultAddress: string;
  onUpdateCartSauce: (productId: string, sauce: string, delta: 1 | -1) => void;
  onDismiss: () => void;
  onClearCart: () => void;
  onConfirm: (payload: {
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
  }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [address, setAddress] = useState(defaultAddress);
  const [notes, setNotes] = useState('');
  const [payment] = useState<'COD' | 'GCASH_CASH'>('COD');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('PADALA');
  const [deliveryWarningMethod, setDeliveryWarningMethod] = useState<
    'PASABAY' | 'PASUYO' | null
  >(null);
  const [selectedVoucherId, setSelectedVoucherId] = useState<string>('');
  const [showMethodGuide, setShowMethodGuide] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const pasabayEnabled = pricingConfig.pasabayEnabled !== false;
  const pasuyoEnabled = pricingConfig.pasuyoEnabled !== false;

  useEffect(() => {
    if (deliveryMethod === 'PASABAY' && !pasabayEnabled) {
      setDeliveryMethod('PADALA');
      if (deliveryWarningMethod === 'PASABAY') setDeliveryWarningMethod(null);
    }
    if (deliveryMethod === 'PASUYO' && !pasuyoEnabled) {
      setDeliveryMethod('PADALA');
      if (deliveryWarningMethod === 'PASUYO') setDeliveryWarningMethod(null);
    }
  }, [deliveryMethod, pasabayEnabled, pasuyoEnabled, deliveryWarningMethod]);

  const subtotal = cart.reduce((s, e) => s + e.product.price * e.quantity, 0);
  const cartCategories = Array.from(
    new Set(cart.map((c) => c.product.category).filter(Boolean))
  );

  // Best merchant promo across categories in basket
  const promosInCart = cartCategories.map(
    (c) => store.categoryPromos?.[c] ?? 'NONE'
  );
  const activePromo = promosInCart.includes('FREE')
    ? 'FREE'
    : promosInCart.includes('HALF')
    ? 'HALF'
    : 'NONE';

  // Eligible unused vouchers
  const eligibleVouchers = unusedVouchers.filter(
    (v) =>
      v.category === 'All' ||
      cartCategories.some(
        (c) => c.toLowerCase() === v.category.toLowerCase()
      )
  );
  const appliedVoucher =
    eligibleVouchers.find((v) => v.id === selectedVoucherId) ?? null;

  const custLat =
    userProfile && DingalanGeo.isInsideDingalan(userProfile.pinLat, userProfile.pinLng)
      ? userProfile.pinLat
      : store.storeLat + 0.008;
  const custLng =
    userProfile && DingalanGeo.isInsideDingalan(userProfile.pinLat, userProfile.pinLng)
      ? userProfile.pinLng
      : store.storeLng + 0.008;

  // Nearest online rider base pin for accurate Pasuyo Rider->Store->Customer calculation
  const onlineRiders = riders.filter((r) => r.online);
  const nearestRider =
    onlineRiders.length > 0
      ? onlineRiders
          .map((r) => {
            const lat = r.baseLat || r.currentLat || DingalanGeo.CENTER_LAT;
            const lng = r.baseLng || r.currentLng || DingalanGeo.CENTER_LNG;
            return {
              lat,
              lng,
              dist: DingalanGeo.haversineKm(lat, lng, store.storeLat, store.storeLng),
            };
          })
          .sort((a, b) => a.dist - b.dist)[0]
      : null;

  const quote = DingalanGeo.calculateDeliveryQuote({
    method: deliveryMethod,
    storeLat: store.storeLat,
    storeLng: store.storeLng,
    customerLat: custLat,
    customerLng: custLng,
    riderBaseLat: nearestRider?.lat ?? DingalanGeo.CENTER_LAT,
    riderBaseLng: nearestRider?.lng ?? DingalanGeo.CENTER_LNG,
    storeBasePadalaFee: store.deliveryFee,
    pricing: pricingConfig,
    promoType: activePromo,
    hasFreeDeliveryVoucher: Boolean(appliedVoucher),
  });

  const total = subtotal + quote.customerDeliveryFee;

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-5 shadow-xl space-y-3.5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[#0F2438]">
            Checkout • {store.name}
          </h3>
          <button
            type="button"
            onClick={() => setShowMethodGuide((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0284C7] hover:underline cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
            {showMethodGuide ? 'Hide Guide' : 'Delivery Guide'}
          </button>
        </div>

        {showMethodGuide && (
          <div className="bg-[#E0F2FE]/60 rounded-2xl p-3 space-y-2 text-xs text-[#082F49] border border-[#BDDDF4]">
            {(['PADALA', 'PASABAY', 'PASUYO'] as DeliveryMethod[]).map((m) => (
              <div key={m}>
                <p className="font-bold">
                  {DELIVERY_METHOD_META[m].title} ({DELIVERY_METHOD_META[m].shortTag})
                </p>
                <p className="opacity-90">{DELIVERY_METHOD_META[m].description}</p>
                <p className="text-[11px] font-semibold text-[#0284C7]">
                  Note: {DELIVERY_METHOD_META[m].tradeoff}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Basket summary with selected sauces */}
        <div className="bg-[#F3F9FF] rounded-2xl p-3 border border-[#BDDDF4]/70 space-y-1">
          {cart.map((entry, idx) => {
            const sauceText =
              formatSauceSelections(entry.sauceSelections) ||
              entry.selectedSauce ||
              '';
            return (
              <div
                key={`${entry.product.id}_${idx}`}
                className="flex items-center justify-between text-xs text-[#0F2438]"
              >
                <span>
                  {entry.quantity}x {entry.product.name}
                  {sauceText ? ` (${sauceText})` : ''}
                </span>
                <span className="font-bold">
                  {formatPeso(entry.product.price * entry.quantity)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Optional sauce selection inside checkout for items with sauce options */}
        <SauceSelectionPanel
          entries={cart}
          onUpdateCartSauce={onUpdateCartSauce}
          compact={true}
        />

        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Delivery Address / Barangay
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-[#4B6882] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-[#BDDDF4] pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
            />
          </div>
        </div>

        {/* 3 Delivery Methods Selector */}
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-[#0F2438]">
            Choose Delivery Method ({quote.storeToCustomerKm.toFixed(1)} km store → you)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(['PADALA', 'PASABAY', 'PASUYO'] as DeliveryMethod[]).map((method) => {
              const isDisabled =
                (method === 'PASABAY' && !pasabayEnabled) ||
                (method === 'PASUYO' && !pasuyoEnabled);
              const q = DingalanGeo.calculateDeliveryQuote({
                method,
                storeLat: store.storeLat,
                storeLng: store.storeLng,
                customerLat: custLat,
                customerLng: custLng,
                riderBaseLat: nearestRider?.lat ?? DingalanGeo.CENTER_LAT,
                riderBaseLng: nearestRider?.lng ?? DingalanGeo.CENTER_LNG,
                storeBasePadalaFee: store.deliveryFee,
                pricing: pricingConfig,
                promoType: activePromo,
                hasFreeDeliveryVoucher: Boolean(appliedVoucher),
              });
              const active = deliveryMethod === method && !isDisabled;
              return (
                <button
                  key={method}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    if (isDisabled) return;
                    if (method === 'PASABAY' || method === 'PASUYO') {
                      setDeliveryWarningMethod(method);
                    } else {
                      setDeliveryMethod('PADALA');
                    }
                  }}
                  className={`rounded-2xl p-2.5 text-left border transition-colors ${
                    isDisabled
                      ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-75'
                      : active
                      ? 'bg-[#E0F2FE] border-[#0284C7] text-[#082F49] cursor-pointer'
                      : 'bg-white border-[#BDDDF4] text-[#0F2438] hover:bg-[#F3F9FF] cursor-pointer'
                  }`}
                >
                  <p className="text-xs font-bold">
                    {method === 'PADALA'
                      ? 'Padala'
                      : method === 'PASABAY'
                      ? 'Pasabay'
                      : 'Pasuyo'}
                  </p>
                  <p className={`text-[11px] font-bold ${isDisabled ? 'text-slate-400' : 'text-[#0284C7]'}`}>
                    {isDisabled ? 'OFF' : formatPeso(q.customerDeliveryFee)}
                  </p>
                  <p className="text-[10px] text-[#4B6882] leading-tight mt-0.5">
                    {isDisabled
                      ? 'Unavailable'
                      : DELIVERY_METHOD_META[method].shortTag}
                  </p>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#4B6882]">
            {DELIVERY_METHOD_META[deliveryMethod].tradeoff}
          </p>
          {deliveryMethod === 'PASABAY' && (
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-2.5 text-[11px] text-indigo-950 flex items-start gap-2">
              <Clock className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <p>
                <strong>Pasabay:</strong> Batch route — waits for Rider acceptance first.
              </p>
            </div>
          )}
        </div>

        {/* Single-use Voucher Selector */}
        {eligibleVouchers.length > 0 && (
          <div>
            <label className="block text-xs font-bold text-[#0F2438] mb-1">
              Apply Free Delivery Voucher (1x use)
            </label>
            <select
              value={selectedVoucherId}
              onChange={(e) => setSelectedVoucherId(e.target.value)}
              className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-xs font-semibold text-[#0F2438]"
            >
              <option value="">-- No voucher applied --</option>
              {eligibleVouchers.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title} ({v.category})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Landmark / Notes for Rider
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Green gate near barangay hall"
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
        </div>

        {/* Payment Method: COD active, GCash displayed as Not available for now */}
        <div>
          <p className="text-xs font-bold text-[#0F2438] mb-1.5">Payment Method</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="flex items-center gap-2 rounded-xl border border-[#0284C7] bg-[#E0F2FE]/50 p-2.5 font-bold text-[#0F2438] cursor-pointer">
              <input type="radio" checked={payment === 'COD'} readOnly />
              <span>Cash on Delivery</span>
            </label>
            <div
              className="flex items-center justify-between gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-2.5 text-slate-400 cursor-not-allowed"
              aria-disabled="true"
            >
              <label className="inline-flex items-center gap-1.5 cursor-not-allowed">
                <input type="radio" disabled checked={false} readOnly />
                <span className="font-semibold">GCash</span>
              </label>
              <span className="px-1.5 py-0.5 rounded-md bg-slate-200 text-slate-600 text-[9px] font-bold whitespace-nowrap">
                Not available for now
              </span>
            </div>
          </div>
        </div>

        {/* Transparent Fare Breakdown */}
        <div className="bg-[#F3F9FF] rounded-2xl p-3 text-xs space-y-1 text-[#0F2438] border border-[#BDDDF4]/70">
          <div className="flex justify-between">
            <span>Food Subtotal</span>
            <span className="font-bold">{formatPeso(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>
              Base Delivery ({quote.effectiveKm.toFixed(1)} km{' '}
              {deliveryMethod === 'PASUYO'
                ? 'rider → store → you'
                : 'store → you'}
              )
            </span>
            <span>{formatPeso(quote.baseRiderFee + quote.distanceSurcharge)}</span>
          </div>
          {quote.pasabayDiscount > 0 && (
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>Pasabay Batch Discount</span>
              <span>-{formatPeso(quote.pasabayDiscount)}</span>
            </div>
          )}
          {quote.merchantSubsidy > 0 && (
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>
                Store Promo ({quote.promoType === 'FREE' ? 'Free DF' : '50% Off DF'})
              </span>
              <span>-{formatPeso(quote.merchantSubsidy)}</span>
            </div>
          )}
          {quote.voucherDiscount > 0 && (
            <div className="flex justify-between text-[#0284C7] font-semibold">
              <span>Free Delivery Voucher (1x)</span>
              <span>-{formatPeso(quote.voucherDiscount)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1 border-t border-[#BDDDF4] text-sm font-bold text-[#0284C7]">
            <span>Total to Pay</span>
            <span>{formatPeso(total)}</span>
          </div>
        </div>

        {(!store.openStatus || !store.approved) && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-800">
            {store.name} is currently closed or unavailable. You cannot place an order right now.
          </div>
        )}

        {submitError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-800">
            {submitError}
          </div>
        )}

        <div className="flex justify-between items-center pt-1">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClearCart}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onDismiss}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-[#4B6882] hover:bg-[#E6F3FD] disabled:opacity-40 cursor-pointer"
            >
              Back
            </button>
          </div>
          <button
            type="button"
            disabled={
              isSubmitting ||
              address.trim().length < 3 ||
              !store.openStatus ||
              !store.approved
            }
            onClick={async () => {
              if (isSubmitting) return;
              setSubmitError(null);
              setIsSubmitting(true);
              try {
                const res = await onConfirm({
                  address,
                  notes,
                  payment,
                  deliveryMethod,
                  customerDeliveryFee: quote.customerDeliveryFee,
                  merchantDeliverySubsidy: quote.merchantSubsidy,
                  distanceKm: quote.storeToCustomerKm,
                  riderToStoreKm: quote.riderToStoreKm,
                  voucherId: appliedVoucher?.id,
                  voucherDiscount: quote.voucherDiscount,
                });
                if (!res.ok) {
                  setSubmitError(
                    res.error || 'Hindi na-save ang order. Pakisubukan muli.'
                  );
                }
              } catch {
                setSubmitError('Hindi na-save ang order. Pakisubukan muli.');
              } finally {
                setIsSubmitting(false);
              }
            }}
            className="px-4 py-2.5 rounded-xl text-sm font-bold bg-[#0284C7] hover:bg-[#0369A1] text-white disabled:opacity-40 cursor-pointer"
          >
            {isSubmitting ? 'Placing Order...' : 'Place Order'}
          </button>
        </div>
      </div>

      {/* Warning / Reminder Popup for Pasabay (mabagal) and Pasuyo (mahal) */}
      {deliveryWarningMethod && (() => {
        const isPasabayWarn = deliveryWarningMethod === 'PASABAY';
        const previewQuote = DingalanGeo.calculateDeliveryQuote({
          method: deliveryWarningMethod,
          storeLat: store.storeLat,
          storeLng: store.storeLng,
          customerLat: custLat,
          customerLng: custLng,
          riderBaseLat: nearestRider?.lat ?? DingalanGeo.CENTER_LAT,
          riderBaseLng: nearestRider?.lng ?? DingalanGeo.CENTER_LNG,
          storeBasePadalaFee: store.deliveryFee,
          pricing: pricingConfig,
          promoType: activePromo,
          hasFreeDeliveryVoucher: Boolean(appliedVoucher),
        });
        return (
          <div className="fixed inset-0 z-[60] bg-black/55 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-[#BDDDF4] space-y-3.5">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    isPasabayWarn
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display text-base font-bold text-[#0F2438]">
                    {isPasabayWarn
                      ? 'Paalala: Mas Mabagal ang Pasabay'
                      : 'Paalala: Mas Mahal ang Pasuyo'}
                  </h4>
                  <p className="text-xs text-[#4B6882] leading-relaxed">
                    {isPasabayWarn ? (
                      <>
                        Mas mura ang delivery fee ng <strong>Pasabay</strong> (
                        <strong>{formatPeso(previewQuote.customerDeliveryFee)}</strong>
                        ), pero <strong>mas mabagal</strong> ito dahil isinasabay
                        sa ibang orders sa iisang ruta at hihintayin munang
                        tanggapin ng rider bago ihanda ng merchant.
                      </>
                    ) : (
                      <>
                        Exclusive at direct para sa iyo ang{' '}
                        <strong>Pasuyo</strong>, pero <strong>mas mahal</strong>{' '}
                        ang fee nito (
                        <strong>{formatPeso(previewQuote.customerDeliveryFee)}</strong>
                        ) dahil kasama sa singil ang distansya ng{' '}
                        <strong>Rider Base → Store → Customer</strong>.
                      </>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setDeliveryMethod(deliveryWarningMethod);
                    setDeliveryWarningMethod(null);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold cursor-pointer"
                >
                  Okay, Ituloy ang {isPasabayWarn ? 'Pasabay' : 'Pasuyo'} (
                  {formatPeso(previewQuote.customerDeliveryFee)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeliveryMethod('PADALA');
                    setDeliveryWarningMethod(null);
                  }}
                  className="w-full py-2 rounded-xl border border-[#BDDDF4] bg-[#F3F9FF] hover:bg-[#E0F2FE] text-[#0F2438] text-xs font-semibold cursor-pointer"
                >
                  Piliin na lang ang Padala (Standard)
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function RateOrderDialog({
  order,
  onDismiss,
  onSubmit,
}: {
  order: Order;
  onDismiss: () => void;
  onSubmit: (foodStars: number, riderStars: number, comment: string) => void;
}) {
  const [foodStars, setFoodStars] = useState(5);
  const [riderStars, setRiderStars] = useState(5);
  const [comment, setComment] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0F2438]">
            Rate {order.storeName}
          </h3>
          <p className="text-xs text-[#4B6882]">
            Optional ang pag-review at pag-comment.
          </p>
        </div>
        <StarRatingSelector
          rating={foodStars}
          onRatingChanged={setFoodStars}
          label="Food Quality"
        />
        <StarRatingSelector
          rating={riderStars}
          onRatingChanged={setRiderStars}
          label={
            order.riderName
              ? `Rider (${order.riderName})`
              : 'Delivery Service'
          }
        />
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Share your review (Optional)
          </label>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Optional comment about the food or rider..."
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
          >
            Skip / Cancel
          </button>
          <button
            type="button"
            onClick={() => onSubmit(foodStars, riderStars, comment)}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-[#0284C7] text-white cursor-pointer"
          >
            Submit Review
          </button>
        </div>
      </div>
    </div>
  );
}
