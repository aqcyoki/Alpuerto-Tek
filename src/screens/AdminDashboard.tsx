import React, { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Bike,
  CheckCircle2,
  ClipboardList,
  Coins,
  Download,
  FileCheck2,
  Gift,
  Headset,
  History,
  Image as ImageIcon,
  ImagePlus,
  Mail,
  MapPin,
  Menu,
  PhoneCall,
  Plus,
  RotateCcw,
  ShieldCheck,
  Star,
  Store as StoreIcon,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  DashboardBannerImage,
  KpiCard,
  ReviewItemCard,
  StatusBadge,
} from '../components/CommonComponents';
import {
  AdminAllOrdersLiveMap,
  DingalanMapPinPicker,
  LiveTrackingMapCard,
} from '../components/DingalanMapComponents';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  encodeImageFileToDataUrl,
  encodeSquareImageFileToDataUrl,
} from '../data/pabiliStore';
import { DingalanBarangay, DingalanGeo } from '../geo/dingalanGeo';
import {
  AdminAuditLog,
  ApprovalStatus,
  BanRecord,
  BannerTargetKey,
  calculateStoreServiceFee,
  ConductReport,
  DashboardRole,
  DEFAULT_STORE_CATEGORIES,
  DeliveryPricingConfig,
  exportCsvFile,
  formatPeso,
  Order,
  OrderStatus,
  Product,
  REPORT_STATUS_LABELS,
  ReportStatus,
  Review,
  RiderProfile,
  Store,
  SupportTicket,
  TicketStatus,
  UserProfile,
  VoucherOffer,
} from '../types/pabili';
import { SupportTicketsHub } from './SupportChatScreen';

export function AdminDashboard({
  isAdmin,
  userEmail,
  dashboardBanners,
  pricingConfig,
  barangayPins,
  storeCategories,
  voucherOffers,
  allUsers,
  allReports,
  allBans,
  stores,
  products,
  allOrders,
  allRiders,
  reviews,
  allTickets,
  adminLogs = [],
  onApproveUser,
  onRejectUser,
  onApproveBanReport,
  onDismissReport,
  onToggleStoreApproved,
  onUpdatePricingConfig,
  onToggleDeliveryMethodEnabled,
  onUpdateStoreDeliveryFee,
  onUpdateStoreServiceFee,
  onMarkStoreServiceFeeRemitted,
  onUpdateBarangayPins,
  onUpdateStoreCategories,
  onCreateVoucherOffer,
  onToggleVoucherOffer,
  onDeleteVoucherOffer,
  onUpdateDashboardBanner,
  onResetDashboardBanner,
  onOpenTicket,
}: {
  isAdmin: boolean;
  userEmail: string;
  dashboardBanners: Partial<Record<BannerTargetKey, string>>;
  pricingConfig: DeliveryPricingConfig;
  barangayPins: DingalanBarangay[];
  storeCategories: string[];
  voucherOffers: VoucherOffer[];
  allUsers: UserProfile[];
  allReports: ConductReport[];
  allBans: BanRecord[];
  stores: Store[];
  products: Product[];
  allOrders: Order[];
  allRiders: RiderProfile[];
  reviews: Review[];
  allTickets: SupportTicket[];
  adminLogs?: AdminAuditLog[];
  onApproveUser: (user: UserProfile) => void;
  onRejectUser: (user: UserProfile, reason: string) => void;
  onApproveBanReport: (
    report: ConductReport,
    targetUser: UserProfile | null,
    fallbackEmail: string,
    fallbackPhone: string,
    adminNote: string
  ) => void;
  onDismissReport: (reportId: string, adminNote: string) => void;
  onToggleStoreApproved: (store: Store) => void;
  onUpdatePricingConfig: (
    nextPricing: DeliveryPricingConfig,
    applyPadalaBaseToAllStores: boolean
  ) => void;
  onToggleDeliveryMethodEnabled: (
    method: 'PASABAY' | 'PASUYO',
    enabled: boolean
  ) => void;
  onUpdateStoreDeliveryFee: (storeId: string, fee: number) => void;
  onUpdateStoreServiceFee: (storeId: string, feePerOrder: number) => void;
  onMarkStoreServiceFeeRemitted: (storeId: string) => void;
  onUpdateBarangayPins: (pins: DingalanBarangay[]) => void;
  onUpdateStoreCategories: (categories: string[]) => void;
  onCreateVoucherOffer: (params: {
    title: string;
    category: string;
    pointsCost: number;
    description: string;
    imageData?: string;
  }) => void;
  onToggleVoucherOffer: (offer: VoucherOffer) => void;
  onDeleteVoucherOffer: (offerId: string) => void;
  onUpdateDashboardBanner: (target: BannerTargetKey, imageData: string) => void;
  onResetDashboardBanner: (target: BannerTargetKey) => void;
  onOpenTicket: (ticket: SupportTicket) => void;
}) {
  const [selectedTab, setSelectedTab] = useState(0);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  if (!isAdmin) {
    return (
      <div className="min-h-[calc(100vh-72px)] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl max-w-md w-full p-6 text-center border border-[#BDDDF4]/70 shadow-sm">
          <ShieldCheck className="w-12 h-12 text-[#0284C7] mx-auto mb-3" />
          <h2 className="font-display text-xl font-bold text-[#0F2438]">
            Town Admin Verification Required
          </h2>
          <p className="text-sm text-[#4B6882] mt-2 whitespace-pre-line">
            {`Signed in as: ${userEmail || 'Guest'}\n\nAdmin access is reserved exclusively for ${BOOTSTRAP_ADMIN_EMAIL}.`}
          </p>
        </div>
      </div>
    );
  }

  // Only Merchants and Riders require Admin approval (Customers auto-approve)
  const pendingApprovalsCount = allUsers.filter(
    (u) =>
      (u.registeredRole === DashboardRole.MERCHANT ||
        u.registeredRole === DashboardRole.RIDER) &&
      u.approvalStatus === ApprovalStatus.PENDING
  ).length;
  const pendingReportsCount = allReports.filter(
    (r) => r.status === ReportStatus.PENDING
  ).length;
  const openTicketsCount = allTickets.filter(
    (t) => t.status !== TicketStatus.RESOLVED
  ).length;

  const navItems = [
    {
      index: 0,
      title: 'Admin Dashboard',
      icon: ShieldCheck,
      badgeCount: null as number | null,
      highlightBadge: false,
    },
    {
      index: 1,
      title: 'Approvals',
      icon: UserCheck,
      badgeCount: pendingApprovalsCount,
      highlightBadge: pendingApprovalsCount > 0,
    },
    {
      index: 2,
      title: 'Reports & Bans',
      icon: AlertTriangle,
      badgeCount: pendingReportsCount,
      highlightBadge: pendingReportsCount > 0,
    },
    {
      index: 10,
      title: 'Route Pins',
      icon: MapPin,
      badgeCount: barangayPins.length,
      highlightBadge: false,
    },
    {
      index: 9,
      title: 'Delivery Pricing',
      icon: Coins,
      badgeCount: null as number | null,
      highlightBadge: false,
    },
    {
      index: 3,
      title: 'Display Pics',
      icon: ImageIcon,
      badgeCount: null as number | null,
      highlightBadge: false,
    },
    {
      index: 4,
      title: 'Stores',
      icon: StoreIcon,
      badgeCount: stores.length,
      highlightBadge: false,
    },
    {
      index: 5,
      title: 'Orders',
      icon: ClipboardList,
      badgeCount: allOrders.length,
      highlightBadge: false,
    },
    {
      index: 6,
      title: 'Riders',
      icon: Bike,
      badgeCount: allRiders.length,
      highlightBadge: false,
    },
    {
      index: 7,
      title: 'Reviews',
      icon: Star,
      badgeCount: reviews.length,
      highlightBadge: false,
    },
    {
      index: 8,
      title: 'Support',
      icon: Headset,
      badgeCount: openTicketsCount,
      highlightBadge: openTicketsCount > 0,
    },
    {
      index: 11,
      title: 'Audit Log',
      icon: History,
      badgeCount: adminLogs.length > 0 ? adminLogs.length : null,
      highlightBadge: false,
    },
  ];

  const activeItem = navItems.find((n) => n.index === selectedTab) ?? navItems[0];

  const SidebarContent = (onPicked?: () => void) => (
    <div className="flex flex-col h-full bg-white py-3 overflow-y-auto">
      <div className="mx-3 mb-2 bg-[#E0F2FE] rounded-[18px] p-3.5 text-[#082F49]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-5.5 h-5.5 text-[#0284C7] shrink-0" />
            <span className="font-display text-base font-bold truncate">
              Admin Side Menu
            </span>
          </div>
          {onPicked && (
            <button
              type="button"
              onClick={onPicked}
              className="md:hidden p-1 rounded-lg hover:bg-white/60 cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <p className="text-[11px] opacity-85 mt-1 truncate">
          {userEmail || BOOTSTRAP_ADMIN_EMAIL}
        </p>
        {pendingApprovalsCount > 0 && (
          <span className="inline-block mt-2 bg-[#0284C7] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full">
            {pendingApprovalsCount} waiting approval
          </span>
        )}
      </div>

      <div className="mx-4 my-1.5 border-t border-[#E6F3FD]" />

      <nav className="px-2.5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isSelected = selectedTab === item.index;
          return (
            <button
              key={item.index}
              type="button"
              onClick={() => {
                setSelectedTab(item.index);
                if (onPicked) onPicked();
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl text-sm transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#E0F2FE] text-[#082F49] font-bold'
                  : 'text-[#4B6882] hover:bg-[#F3F9FF] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4.5 h-4.5 shrink-0 ${
                    isSelected ? 'text-[#0284C7]' : 'text-[#4B6882]'
                  }`}
                />
                <span className="truncate">{item.title}</span>
              </span>
              {item.badgeCount !== null && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                    item.highlightBadge
                      ? 'bg-[#0284C7] text-white'
                      : 'bg-[#E6F3FD] text-[#4B6882]'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );

  const ActiveIcon = activeItem.icon;

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] bg-[#F3F9FF]">
      {/* Permanent Sidebar on >= md screens */}
      <aside className="hidden md:block w-[260px] shrink-0 border-r border-[#BDDDF4] bg-white">
        <div className="sticky top-16 h-[calc(100dvh-4rem)]">
          {SidebarContent()}
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] h-full bg-white shadow-xl">
            {SidebarContent(() => setMobileDrawerOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Subheader bar */}
        <div className="sticky-tab-bar px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden p-2 rounded-xl hover:bg-[#E6F3FD] text-[#0284C7] cursor-pointer"
              aria-label="Open Admin Side Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <ActiveIcon className="w-5 h-5 text-[#0284C7] shrink-0" />
            <h2 className="font-display text-base font-bold text-[#0F2438] truncate">
              {activeItem.title}
            </h2>
          </div>

          {selectedTab !== 1 && pendingApprovalsCount > 0 && (
            <button
              type="button"
              onClick={() => setSelectedTab(1)}
              className="px-3 py-1.5 rounded-xl bg-[#0284C7] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Approvals ({pendingApprovalsCount})
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5 max-w-4xl w-full mx-auto pb-24">
          {selectedTab === 0 && (
            <AdminOverviewTab
              adminBannerData={dashboardBanners[DashboardRole.ADMIN]}
              pendingApprovalsCount={pendingApprovalsCount}
              pendingReportsCount={pendingReportsCount}
              stores={stores}
              products={products}
              orders={allOrders}
              riders={allRiders}
              tickets={allTickets}
              onJumpToApprovals={() => setSelectedTab(1)}
              onJumpToReports={() => setSelectedTab(2)}
              onJumpToBanners={() => setSelectedTab(3)}
              onJumpToSupport={() => setSelectedTab(8)}
              onJumpToPricing={() => setSelectedTab(9)}
              onJumpToBarangays={() => setSelectedTab(10)}
            />
          )}

          {selectedTab === 1 && (
            <AdminUserApprovalsTab
              users={allUsers}
              onApprove={onApproveUser}
              onReject={onRejectUser}
            />
          )}

          {selectedTab === 2 && (
            <AdminReportsAndBansTab
              reports={allReports}
              users={allUsers}
              bans={allBans}
              onApproveBan={onApproveBanReport}
              onDismissReport={onDismissReport}
            />
          )}

          {selectedTab === 3 && (
            <AdminDisplayBannersTab
              dashboardBanners={dashboardBanners}
              onUpdateBanner={onUpdateDashboardBanner}
              onResetBanner={onResetDashboardBanner}
            />
          )}

          {selectedTab === 4 && (
            <AdminStoresTab
              stores={stores}
              products={products}
              orders={allOrders}
              storeCategories={storeCategories}
              onUpdateStoreCategories={onUpdateStoreCategories}
              onToggleApproved={onToggleStoreApproved}
              onUpdateStoreServiceFee={onUpdateStoreServiceFee}
              onMarkStoreServiceFeeRemitted={onMarkStoreServiceFeeRemitted}
            />
          )}

          {selectedTab === 5 && (
            <AdminOrdersTab orders={allOrders} riders={allRiders} />
          )}

          {selectedTab === 6 && (
            <AdminRidersTab
              riders={allRiders}
              users={allUsers}
              reviews={reviews}
            />
          )}

          {selectedTab === 7 && <AdminReviewsTab reviews={reviews} />}

          {selectedTab === 8 && (
            <SupportTicketsHub
              tickets={allTickets}
              isAdminMode={true}
              onCreateTicket={() => {}}
              onOpenTicket={onOpenTicket}
            />
          )}

          {selectedTab === 9 && (
            <AdminDeliveryPricingTab
              pricingConfig={pricingConfig}
              stores={stores}
              voucherOffers={voucherOffers}
              onUpdatePricingConfig={onUpdatePricingConfig}
              onToggleDeliveryMethodEnabled={onToggleDeliveryMethodEnabled}
              onUpdateStoreFee={onUpdateStoreDeliveryFee}
              onCreateVoucherOffer={onCreateVoucherOffer}
              onToggleVoucherOffer={onToggleVoucherOffer}
              onDeleteVoucherOffer={onDeleteVoucherOffer}
            />
          )}

          {selectedTab === 10 && (
            <AdminBarangayPinsTab
              barangayPins={barangayPins}
              onSaveBarangayPins={onUpdateBarangayPins}
            />
          )}

          {selectedTab === 11 && <AdminAuditLogTab logs={adminLogs} />}
        </div>
      </div>
    </div>
  );
}

function AdminOverviewTab({
  adminBannerData,
  pendingApprovalsCount,
  pendingReportsCount,
  stores,
  products,
  orders,
  riders,
  tickets,
  onJumpToApprovals,
  onJumpToReports,
  onJumpToBanners,
  onJumpToSupport,
  onJumpToPricing,
  onJumpToBarangays,
}: {
  adminBannerData?: string;
  pendingApprovalsCount: number;
  pendingReportsCount: number;
  stores: Store[];
  products: Product[];
  orders: Order[];
  riders: RiderProfile[];
  tickets: SupportTicket[];
  onJumpToApprovals: () => void;
  onJumpToReports: () => void;
  onJumpToBanners: () => void;
  onJumpToSupport: () => void;
  onJumpToPricing: () => void;
  onJumpToBarangays: () => void;
}) {
  const gmv = orders
    .filter((o) => o.status !== OrderStatus.CANCELLED)
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const activeOrders = orders.filter(
    (o) =>
      o.status !== OrderStatus.DELIVERED && o.status !== OrderStatus.CANCELLED
  ).length;
  const openTickets = tickets.filter(
    (t) => t.status !== TicketStatus.RESOLVED
  ).length;
  const totalUnremittedServiceFee = stores.reduce(
    (sum, store) => sum + calculateStoreServiceFee(store, orders).unremittedAmount,
    0
  );
  const storesWithBalanceCount = stores.filter(
    (store) => calculateStoreServiceFee(store, orders).unremittedAmount > 0
  ).length;

  return (
    <div className="space-y-3.5">
      <div className="relative w-full aspect-video rounded-[22px] overflow-hidden shadow-xs bg-[#082F49]">
        <DashboardBannerImage
          imageData={adminBannerData}
          fallbackSrc="/assets/images/img_pabili_hero.jpg"
          alt="Admin dashboard display picture"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/65 via-black/30 to-transparent pointer-events-none" />
        <div className="absolute bottom-0 left-0 right-0 px-4 sm:px-5 pb-3 sm:pb-4 pt-4">
          <h3 className="font-hero text-[clamp(1.7rem,5vw,2.6rem)] font-extrabold tracking-[-0.02em] leading-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]">
            Pabili Po <span className="text-[#7DD3FC]">Admin</span>
          </h3>
          <p className="text-xs text-[#E0F2FE] mt-0.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)]">
            Manage routes, pricing, stores, riders &amp; reports.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <KpiCard
          title="Town GMV"
          value={formatPeso(gmv)}
          icon={<Coins className="w-4.5 h-4.5" />}
          accentClass="bg-[#0284C7]/15 text-[#0284C7]"
        />
        <KpiCard
          title="Live Orders"
          value={`${activeOrders} / ${orders.length}`}
          icon={<ClipboardList className="w-4.5 h-4.5" />}
          accentClass="bg-[#0EA5E9]/15 text-[#0EA5E9]"
        />
        <KpiCard
          title="Stores & Menu"
          value={`${stores.length} (${products.length} items)`}
          icon={<StoreIcon className="w-4.5 h-4.5" />}
          accentClass="bg-[#2563EB]/15 text-[#2563EB]"
        />
        <KpiCard
          title="Riders Online"
          value={`${riders.filter((r) => r.online).length} / ${riders.length}`}
          icon={<Bike className="w-4.5 h-4.5" />}
          accentClass="bg-[#0EA5E9]/15 text-[#0EA5E9]"
        />
      </div>

      {/* Total Unremitted Service Fee across ALL stores */}
      <div className="bg-amber-50/90 border border-amber-200 rounded-[20px] p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-amber-900">
              Service Fee (All Stores Total)
            </p>
            <p className="font-display text-2xl font-bold text-[#0F2438] leading-tight">
              {formatPeso(totalUnremittedServiceFee)}
            </p>
            <p className="text-[11px] text-amber-900/80">
              {storesWithBalanceCount > 0
                ? `${storesWithBalanceCount} store(s) pending remittance.`
                : 'All stores settled.'}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <AdminQuickActionRow
          icon={<UserCheck className="w-5 h-5 text-[#0284C7]" />}
          title={`${pendingApprovalsCount} Pending Merchant/Rider Approval(s)`}
          subtitle="Verify Merchant business permits & Rider accounts"
          buttonLabel="Review"
          primary
          onClick={onJumpToApprovals}
        />
        <AdminQuickActionRow
          icon={<MapPin className="w-5 h-5 text-[#0284C7]" />}
          title="Route Pins Map Editor"
          subtitle="Manage the 11 barangays & custom routes for Batch Orders, Registration & Delivery"
          buttonLabel="Edit Pins"
          onClick={onJumpToBarangays}
        />
        <AdminQuickActionRow
          icon={<Coins className="w-5 h-5 text-[#0284C7]" />}
          title="Delivery Pricing & Vouchers"
          subtitle="Set Padala, Pasabay, Pasuyo rates & customer voucher offers"
          buttonLabel="Set Rates"
          onClick={onJumpToPricing}
        />
        <AdminQuickActionRow
          icon={<AlertTriangle className="w-5 h-5 text-red-600" />}
          title={`${pendingReportsCount} Pranker / Conduct Report(s)`}
          subtitle="Approve ban on email & cellphone"
          buttonLabel="Reports"
          onClick={onJumpToReports}
        />
        <AdminQuickActionRow
          icon={<Headset className="w-5 h-5 text-[#0284C7]" />}
          title={`${openTickets} Open Support Ticket(s)`}
          subtitle="Respond in real-time ticket chatbox"
          buttonLabel="Inbox"
          primary
          onClick={onJumpToSupport}
        />
        <AdminQuickActionRow
          icon={<ImageIcon className="w-5 h-5 text-[#0284C7]" />}
          title="Dashboard & Landing Display Pictures"
          subtitle="Change banner photo for landing page & dashboards"
          buttonLabel="Customize"
          onClick={onJumpToBanners}
        />
      </div>
    </div>
  );
}

function AdminQuickActionRow({
  icon,
  title,
  subtitle,
  buttonLabel,
  primary = false,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  buttonLabel: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <div className="bg-white rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        {icon}
        <div className="min-w-0">
          <p className="font-display text-sm sm:text-base font-bold text-[#0F2438] truncate">
            {title}
          </p>
          <p className="text-xs text-[#4B6882]">{subtitle}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClick}
        className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
          primary
            ? 'bg-[#0284C7] hover:bg-[#0369A1] text-white'
            : 'border border-[#BDDDF4] bg-white hover:bg-[#E6F3FD] text-[#0284C7]'
        }`}
      >
        {buttonLabel}
      </button>
    </div>
  );
}

function AdminBarangayPinsTab({
  barangayPins,
  onSaveBarangayPins,
}: {
  barangayPins: DingalanBarangay[];
  onSaveBarangayPins: (pins: DingalanBarangay[]) => void;
}) {
  const [draftPins, setDraftPins] = useState<DingalanBarangay[]>(barangayPins);
  const [selectedName, setSelectedName] = useState<string>(
    barangayPins[0]?.name ?? DingalanGeo.BARANGAYS[0].name
  );
  const [newBrgyName, setNewBrgyName] = useState('');

  const activeBrgy =
    draftPins.find((b) => b.name === selectedName) ??
    draftPins[0] ??
    DingalanGeo.BARANGAYS[0];

  const handleMoveSelectedPin = (lat: number, lng: number) => {
    setDraftPins((prev) =>
      prev.map((b) => (b.name === activeBrgy.name ? { ...b, lat, lng } : b))
    );
  };

  const handleAddBarangay = () => {
    const clean = newBrgyName.trim();
    if (clean.length < 3) return;
    if (draftPins.some((b) => b.name.toLowerCase() === clean.toLowerCase())) {
      setSelectedName(
        draftPins.find((b) => b.name.toLowerCase() === clean.toLowerCase())!.name
      );
      setNewBrgyName('');
      return;
    }
    const created: DingalanBarangay = {
      name: clean,
      lat: activeBrgy.lat,
      lng: activeBrgy.lng,
    };
    setDraftPins((prev) => [...prev, created]);
    setSelectedName(clean);
    setNewBrgyName('');
  };

  const handleRemoveRoute = (name: string) => {
    if (draftPins.length <= 1) return;
    const next = draftPins.filter((b) => b.name !== name);
    setDraftPins(next);
    if (selectedName === name) {
      setSelectedName(next[0].name);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Dingalan Route Pins Editor
        </h3>
        <p className="text-xs text-[#4B6882]">
          Manage the 11 Dingalan barangays at magdagdag ng custom delivery routes. Ginagamit ito sa Registration, Distance Pricing, at sa Merchant Batch Order containers.
        </p>
      </div>

      {/* Add Route / Barangay */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4]/70 flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={newBrgyName}
          onChange={(e) => setNewBrgyName(e.target.value)}
          placeholder="Add route or barangay (e.g., Brgy. Poblacion North / Route 12)"
          className="flex-1 rounded-xl border border-[#BDDDF4] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
        />
        <button
          type="button"
          disabled={newBrgyName.trim().length < 3}
          onClick={handleAddBarangay}
          className="px-3.5 py-2 rounded-xl bg-[#E0F2FE] hover:bg-[#D9EEFC] text-[#0284C7] text-xs font-bold inline-flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Route
        </button>
      </div>

      {/* Route Picker Chips */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4]/70 space-y-2">
        <p className="text-xs font-bold text-[#0F2438]">
          1. Select Route / Barangay Pin ({draftPins.length})
        </p>
        <div className="flex flex-wrap gap-1.5">
          {draftPins.map((b) => {
            const active = b.name === activeBrgy.name;
            const isDefaultBrgy = DingalanGeo.BARANGAYS.some(
              (d) => d.name === b.name
            );
            return (
              <div
                key={b.name}
                className={`inline-flex items-center rounded-full border ${
                  active
                    ? 'bg-[#0284C7] text-white border-[#0284C7]'
                    : 'bg-[#F3F9FF] text-[#4B6882] border-[#BDDDF4] hover:bg-[#E0F2FE]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedName(b.name)}
                  className="pl-3 pr-2 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  {b.name}
                </button>
                {!isDefaultBrgy && draftPins.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveRoute(b.name)}
                    className={`pr-2 pl-0.5 py-1.5 rounded-r-full cursor-pointer ${
                      active
                        ? 'text-white/90 hover:text-white'
                        : 'text-[#4B6882] hover:text-red-600'
                    }`}
                    title={`Remove ${b.name}`}
                    aria-label={`Remove ${b.name}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Map */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4]/70 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#0F2438]">
              2. Tap Exact Location of {activeBrgy.name}
            </p>
            <p className="text-[11px] text-[#0284C7] font-semibold">
              Current Coordinates: {activeBrgy.lat.toFixed(5)},{' '}
              {activeBrgy.lng.toFixed(5)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDraftPins(DingalanGeo.BARANGAYS)}
            className="px-3 py-1.5 rounded-xl border border-[#BDDDF4] text-[11px] font-semibold text-[#4B6882] hover:bg-[#E6F3FD] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Defaults
          </button>
        </div>

        <DingalanMapPinPicker
          barangays={draftPins}
          pinnedLat={activeBrgy.lat}
          pinnedLng={activeBrgy.lng}
          pinLabel={activeBrgy.name}
          onPinChanged={(lat, lng) => handleMoveSelectedPin(lat, lng)}
        />

        <button
          type="button"
          onClick={() => onSaveBarangayPins(draftPins)}
          className="w-full py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-bold cursor-pointer"
        >
          Save All Route Pins to System
        </button>
      </div>
    </div>
  );
}

function AdminDisplayBannersTab({
  dashboardBanners,
  onUpdateBanner,
  onResetBanner,
}: {
  dashboardBanners: Partial<Record<BannerTargetKey, string>>;
  onUpdateBanner: (target: BannerTargetKey, imageData: string) => void;
  onResetBanner: (target: BannerTargetKey) => void;
}) {
  const [uploadingKey, setUploadingKey] = useState<BannerTargetKey | null>(null);

  const bannerConfigs: Array<{
    key: BannerTargetKey;
    title: string;
    fallbackSrc: string;
    desc: string;
  }> = [
    {
      key: 'LANDING_HERO',
      title: 'Log In / Landing Page',
      fallbackSrc: '/assets/images/img_pabili_hero.jpg',
      desc: 'Main hero picture shown on the Register & Log In landing screen',
    },
    {
      key: DashboardRole.CUSTOMER,
      title: 'Customer Dashboard',
      fallbackSrc: '/assets/images/img_food_platter.jpg',
      desc: 'Explore top banner shown to all Customers',
    },
    {
      key: DashboardRole.MERCHANT,
      title: 'Merchant Dashboard',
      fallbackSrc: '/assets/images/img_merchant_banner.jpg',
      desc: 'Store header banner shown on Merchant dashboard',
    },
    {
      key: DashboardRole.RIDER,
      title: 'Rider Dashboard',
      fallbackSrc: '/assets/images/img_rider_banner.jpg',
      desc: 'Header banner shown on Rider delivery dashboard',
    },
    {
      key: DashboardRole.ADMIN,
      title: 'Admin Dashboard',
      fallbackSrc: '/assets/images/img_pabili_hero.jpg',
      desc: 'Town Admin overview hero banner',
    },
  ];

  const handleFilePick = async (
    targetKey: BannerTargetKey,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingKey(targetKey);
    let encoded = await encodeImageFileToDataUrl(file, 1200, 0.78);
    if (encoded && encoded.length > 480000) {
      encoded = await encodeImageFileToDataUrl(file, 1200, 0.62);
    }
    if (encoded && encoded.length > 480000) {
      encoded = await encodeImageFileToDataUrl(file, 1000, 0.55);
    }
    if (encoded && encoded.length <= 490000) {
      onUpdateBanner(targetKey, encoded);
    }
    setUploadingKey(null);
    e.target.value = '';
  };

  return (
    <div className="space-y-3.5">
      <div>
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Customize Landing &amp; Dashboard Display Pictures
        </h3>
        <p className="text-xs text-[#4B6882]">
          Recommended size: 1200×675px (16:9).
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-3.5">
        {bannerConfigs.map((cfg) => {
          const customData = dashboardBanners[cfg.key];
          const isCustomized = Boolean(customData && customData.trim());
          const isBusy = uploadingKey === cfg.key;
          return (
            <div
              key={cfg.key}
              className="bg-white rounded-[20px] p-3.5 border border-[#BDDDF4]/70 shadow-xs space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="font-display text-base font-bold text-[#0F2438]">
                    {cfg.title}
                  </h4>
                  <p className="text-xs text-[#4B6882]">{cfg.desc}</p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                    isCustomized
                      ? 'bg-[#D9EEFC] text-[#0C3654]'
                      : 'bg-[#E6F3FD] text-[#4B6882]'
                  }`}
                >
                  {isCustomized ? 'Custom' : 'Default'}
                </span>
              </div>

              <div className="w-full aspect-video rounded-2xl overflow-hidden bg-[#082F49]">
                <DashboardBannerImage
                  imageData={customData}
                  fallbackSrc={cfg.fallbackSrc}
                  alt={`${cfg.title} banner preview`}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex gap-2">
                <label className="flex-1 py-2 px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  {isBusy ? 'Uploading...' : 'Change Picture'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isBusy}
                    onChange={(e) => handleFilePick(cfg.key, e)}
                    className="hidden"
                  />
                </label>
                {isCustomized && (
                  <button
                    type="button"
                    onClick={() => onResetBanner(cfg.key)}
                    className="px-3 py-2 rounded-xl border border-[#BDDDF4] text-xs font-semibold text-[#0F2438] hover:bg-[#E6F3FD] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdminUserApprovalsTab({
  users,
  onApprove,
  onReject,
}: {
  users: UserProfile[];
  onApprove: (user: UserProfile) => void;
  onReject: (user: UserProfile, reason: string) => void;
}) {
  const [reviewingMerchant, setReviewingMerchant] = useState<UserProfile | null>(
    null
  );
  const [rejectingUser, setRejectingUser] = useState<UserProfile | null>(null);
  const [reason, setReason] = useState(
    'Please verify your Dingalan business permit and contact details.'
  );

  // Only Merchants and Riders need Admin approval
  const actionableUsers = users
    .filter(
      (u) =>
        (u.registeredRole === DashboardRole.MERCHANT ||
          u.registeredRole === DashboardRole.RIDER) &&
        u.approvalStatus !== ApprovalStatus.UNREGISTERED
    )
    .sort((a, b) => {
      const rank = (s: ApprovalStatus) =>
        s === ApprovalStatus.PENDING
          ? 0
          : s === ApprovalStatus.REJECTED
          ? 1
          : s === ApprovalStatus.APPROVED
          ? 2
          : 3;
      return rank(a.approvalStatus) - rank(b.approvalStatus);
    });

  if (actionableUsers.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#4B6882] border border-[#BDDDF4]/70">
        No Merchant or Rider registrations submitted yet. (Customers are approved automatically.)
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-[#4B6882]">
        Approve Merchant permits &amp; Rider locations.
      </p>

      {actionableUsers.map((user) => {
        const status = user.approvalStatus;
        const isMerchant = user.registeredRole === DashboardRole.MERCHANT;
        return (
          <div
            key={user.userId}
            className="bg-white rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-1.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-display text-base font-bold text-[#0F2438]">
                  {user.displayName} ({user.registeredRole})
                </h4>
                {user.storeName && (
                  <p className="text-xs font-bold text-[#0284C7]">
                    Shop: {user.storeName} ({user.storeCategory})
                  </p>
                )}
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  status === ApprovalStatus.APPROVED
                    ? 'bg-[#D9EEFC] text-[#0C3654]'
                    : status === ApprovalStatus.PENDING
                    ? 'bg-[#E0F2FE] text-[#082F49]'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {status}
              </span>
            </div>

            {isMerchant && (
              <p className="text-xs font-semibold text-[#082F49] bg-[#E0F2FE]/60 rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5">
                <FileCheck2 className="w-3.5 h-3.5 text-[#0284C7]" />
                Business Permit No.:{' '}
                {user.businessPermitNumber?.trim() || '(Missing!)'}
              </p>
            )}

            <p className="text-xs text-[#4B6882]">Email: {user.email}</p>
            <p className="text-xs text-[#4B6882]">Cellphone: {user.phone}</p>
            {user.fullAddress && (
              <p className="text-xs text-[#4B6882]">Address: {user.fullAddress}</p>
            )}
            <p
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                user.insideDingalan ? 'text-[#0EA5E9]' : 'text-red-600'
              }`}
            >
              {user.insideDingalan ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <MapPin className="w-3.5 h-3.5" />
              )}
              {user.insideDingalan
                ? `Inside Dingalan • ${user.barangay} (${user.pinLat.toFixed(4)}, ${user.pinLng.toFixed(4)})`
                : 'Outside Dingalan'}
            </p>

            {(status === ApprovalStatus.PENDING ||
              status === ApprovalStatus.REJECTED) && (
              <div className="flex gap-2 pt-2">
                {isMerchant ? (
                  <button
                    type="button"
                    onClick={() => setReviewingMerchant(user)}
                    className="flex-1 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    Review Details &amp; Permit
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onApprove(user)}
                    className="flex-1 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold cursor-pointer"
                  >
                    Approve Rider
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setReason(
                      isMerchant
                        ? 'Business permit number could not be verified.'
                        : 'Please verify your Dingalan contact details.'
                    );
                    setRejectingUser(user);
                  }}
                  className="flex-1 py-2 rounded-xl border border-[#BDDDF4] text-xs font-semibold text-[#0F2438] hover:bg-[#E6F3FD] cursor-pointer"
                >
                  Decline
                </button>
              </div>
            )}
          </div>
        );
      })}

      {/* Merchant Review & Permit Verification Modal */}
      {reviewingMerchant && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-6 h-6 text-[#0284C7]" />
              <h3 className="font-display text-lg font-bold text-[#0F2438]">
                Review Merchant &amp; Business Permit
              </h3>
            </div>

            <div className="bg-[#E0F2FE]/70 border border-[#BDDDF4] rounded-2xl p-3.5 space-y-1.5 text-xs text-[#082F49]">
              <p className="text-[11px] uppercase tracking-wide font-bold text-[#0284C7]">
                Business Permit Verification
              </p>
              <p className="text-sm font-bold text-[#0F2438]">
                Permit Number:{' '}
                {reviewingMerchant.businessPermitNumber?.trim() || (
                  <span className="text-red-600">NOT PROVIDED</span>
                )}
              </p>
              <p>
                Business Name: <strong>{reviewingMerchant.storeName}</strong> (
                {reviewingMerchant.storeCategory})
              </p>
            </div>

            <div className="bg-[#F3F9FF] rounded-2xl p-3.5 space-y-1 text-xs text-[#0F2438]">
              <p>
                Owner: <strong>{reviewingMerchant.displayName}</strong>
              </p>
              <p>Email: {reviewingMerchant.email}</p>
              <p>Cellphone: {reviewingMerchant.phone}</p>
              <p>Address: {reviewingMerchant.fullAddress}</p>
              <p>
                Location Pin:{' '}
                {reviewingMerchant.insideDingalan
                  ? `Verified Inside Dingalan (${reviewingMerchant.barangay} • ${reviewingMerchant.pinLat.toFixed(5)}, ${reviewingMerchant.pinLng.toFixed(5)})`
                  : 'Outside Dingalan'}
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReviewingMerchant(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = reviewingMerchant;
                  setReviewingMerchant(null);
                  setReason('Invalid or unverified Business Permit Number.');
                  setRejectingUser(target);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => {
                  onApprove(reviewingMerchant);
                  setReviewingMerchant(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer"
              >
                Approve Merchant
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectingUser && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
            <h3 className="font-display text-lg font-bold text-[#0F2438]">
              Decline {rejectingUser.displayName}
            </h3>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingUser(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onReject(rejectingUser, reason);
                  setRejectingUser(null);
                }}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 text-white cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminReportsAndBansTab({
  reports,
  users,
  bans,
  onApproveBan,
  onDismissReport,
}: {
  reports: ConductReport[];
  users: UserProfile[];
  bans: BanRecord[];
  onApproveBan: (
    report: ConductReport,
    targetUser: UserProfile | null,
    fallbackEmail: string,
    fallbackPhone: string,
    adminNote: string
  ) => void;
  onDismissReport: (reportId: string, adminNote: string) => void;
}) {
  const [banningReport, setBanningReport] = useState<ConductReport | null>(null);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Pranker &amp; Misconduct Reports ({reports.length})
        </h3>
        <p className="text-xs text-[#4B6882]">
          Approving a report immediately bans both the reported user&apos;s email and cellphone number across Customers, Merchants, and Riders.
        </p>
      </div>

      {reports.length === 0 ? (
        <div className="bg-white rounded-2xl p-4 text-sm text-[#4B6882] border border-[#BDDDF4]/70">
          No misconduct or pranker reports submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => {
            const targetUser =
              users.find((u) => u.userId === report.targetUserId) ?? null;
            const resolvedEmail =
              targetUser?.email || report.targetEmail || '(Not registered)';
            const resolvedPhone =
              targetUser?.phone || report.targetPhone || '(Not registered)';
            return (
              <div
                key={report.id}
                className="bg-white rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-sm font-bold text-[#0F2438]">
                    {report.reporterRole} {report.reporterName} →{' '}
                    {report.targetRole} {report.targetName}
                  </h4>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                      report.status === ReportStatus.PENDING
                        ? 'bg-[#E0F2FE] text-[#082F49]'
                        : report.status === ReportStatus.APPROVED_BANNED
                        ? 'bg-red-100 text-red-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {REPORT_STATUS_LABELS[report.status]}
                  </span>
                </div>
                <p className="text-xs font-bold text-red-600">
                  Reason: {report.reason.replace(/_/g, ' ')}
                </p>
                <p className="text-xs text-[#0F2438]">{report.details}</p>
                <p className="text-[11px] text-[#4B6882]">
                  Target Email: {resolvedEmail} • Cellphone: {resolvedPhone}
                </p>
                {report.status === ReportStatus.PENDING && (
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setBanningReport(report)}
                      className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Approve &amp; Ban
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onDismissReport(report.id, 'Insufficient evidence')
                      }
                      className="px-4 py-2 rounded-xl border border-[#BDDDF4] text-xs font-semibold text-[#0F2438] hover:bg-[#E6F3FD] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="pt-2 space-y-2">
        <h4 className="font-display text-base font-bold text-[#0F2438]">
          Active System Bans ({bans.length})
        </h4>
        {bans.map((ban) => (
          <div
            key={ban.id}
            className="bg-white rounded-2xl p-3 border border-[#BDDDF4]/70"
          >
            <p className="text-xs font-bold text-red-600">
              {ban.banType}: {ban.originalValue}
            </p>
            <p className="text-xs text-[#4B6882]">
              {ban.targetName} ({ban.targetRole}) • {ban.reason}
            </p>
          </div>
        ))}
      </div>

      {banningReport && (
        <ConfirmBanModal
          report={banningReport}
          matchedUser={
            users.find((u) => u.userId === banningReport.targetUserId) ?? null
          }
          onDismiss={() => setBanningReport(null)}
          onConfirm={(emailField, phoneField, noteField) => {
            const matchedUser =
              users.find((u) => u.userId === banningReport.targetUserId) ?? null;
            onApproveBan(
              banningReport,
              matchedUser,
              emailField,
              phoneField,
              noteField
            );
            setBanningReport(null);
          }}
        />
      )}
    </div>
  );
}

function ConfirmBanModal({
  report,
  matchedUser,
  onDismiss,
  onConfirm,
}: {
  report: ConductReport;
  matchedUser: UserProfile | null;
  onDismiss: () => void;
  onConfirm: (email: string, phone: string, note: string) => void;
}) {
  const [emailField, setEmailField] = useState(
    matchedUser?.email || report.targetEmail || ''
  );
  const [phoneField, setPhoneField] = useState(
    matchedUser?.phone || report.targetPhone || ''
  );
  const [noteField, setNoteField] = useState(
    `Verified ${report.reason.replace(/_/g, ' ')} report. Email and cellphone permanently banned.`
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Confirm Ban: {report.targetName}
        </h3>
        <p className="text-xs text-[#4B6882]">
          Both the email and cellphone number below will be banned across the entire Pabili Po system:
        </p>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Email to Ban
          </label>
          <input
            type="email"
            value={emailField}
            onChange={(e) => setEmailField(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Cellphone to Ban
          </label>
          <input
            type="tel"
            value={phoneField}
            onChange={(e) => setPhoneField(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Admin Ban Note
          </label>
          <textarea
            rows={2}
            value={noteField}
            onChange={(e) => setNoteField(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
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
            onClick={() => onConfirm(emailField, phoneField, noteField)}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 text-white cursor-pointer"
          >
            Ban Email &amp; Cellphone
          </button>
        </div>
      </div>
    </div>
  );
}

function AdminStoresTab({
  stores,
  products,
  orders,
  storeCategories,
  onUpdateStoreCategories,
  onToggleApproved,
  onUpdateStoreServiceFee,
  onMarkStoreServiceFeeRemitted,
}: {
  stores: Store[];
  products: Product[];
  orders: Order[];
  storeCategories: string[];
  onUpdateStoreCategories: (categories: string[]) => void;
  onToggleApproved: (store: Store) => void;
  onUpdateStoreServiceFee: (storeId: string, feePerOrder: number) => void;
  onMarkStoreServiceFeeRemitted: (storeId: string) => void;
}) {
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [serviceFeeDrafts, setServiceFeeDrafts] = useState<
    Record<string, string>
  >({});

  const handleAddStoreCategory = () => {
    const clean = newCategoryInput.trim();
    if (clean.length < 2) return;
    if (
      storeCategories.some((c) => c.toLowerCase() === clean.toLowerCase())
    ) {
      setNewCategoryInput('');
      return;
    }
    onUpdateStoreCategories([...storeCategories, clean]);
    setNewCategoryInput('');
  };

  const handleRemoveStoreCategory = (cat: string) => {
    if (storeCategories.length <= 1) return;
    onUpdateStoreCategories(storeCategories.filter((c) => c !== cat));
  };

  return (
    <div className="space-y-4">
      {/* Allowed Store Categories for Merchant Registration */}
      <div className="bg-white rounded-[20px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-base font-bold text-[#0F2438]">
              Allowed Merchant Store Categories ({storeCategories.length})
            </h4>
            <p className="text-xs text-[#4B6882]">
              Shown during Merchant registration.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUpdateStoreCategories(DEFAULT_STORE_CATEGORIES)}
            className="px-3 py-1.5 rounded-xl border border-[#BDDDF4] text-[11px] font-semibold text-[#4B6882] hover:bg-[#E6F3FD] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Defaults
          </button>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newCategoryInput}
            onChange={(e) => setNewCategoryInput(e.target.value)}
            placeholder="Add category (e.g., Seafood, Ihaw-ihaw, Coffee)"
            className="flex-1 rounded-xl border border-[#BDDDF4] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
          <button
            type="button"
            disabled={newCategoryInput.trim().length < 2}
            onClick={handleAddStoreCategory}
            className="px-3.5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {storeCategories.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full bg-[#E0F2FE] text-[#082F49] text-xs font-bold"
            >
              <span>{cat}</span>
              {storeCategories.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveStoreCategory(cat)}
                  className="p-0.5 rounded-full hover:bg-white/70 text-[#0284C7] hover:text-red-600 cursor-pointer"
                  aria-label={`Remove ${cat}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#0F2438]">
          Stores ({stores.length})
        </p>
        <button
          type="button"
          onClick={() => {
            const headers = [
              'Store Name',
              'Category',
              'Barangay',
              'Status',
              'Total Delivered',
              'Unremitted Orders',
              'Service Fee / Order',
              'Service Fee Balance',
              'Last Remitted',
            ];
            const rows = stores.map((store) => {
              const s = calculateStoreServiceFee(store, orders);
              return [
                store.name,
                store.category,
                store.barangay,
                store.approved ? 'Approved' : 'Suspended',
                s.totalDeliveredCount,
                s.unremittedOrderCount,
                s.rate.toFixed(2),
                s.unremittedAmount.toFixed(2),
                s.lastRemittedAt > 0
                  ? new Date(s.lastRemittedAt).toISOString()
                  : '',
              ];
            });
            exportCsvFile(
              `pabilipo-stores-service-fee-${new Date().toISOString().slice(0, 10)}.csv`,
              headers,
              rows
            );
          }}
          className="px-3 py-1.5 rounded-xl bg-white border border-[#BDDDF4] hover:bg-[#E6F3FD] text-[#0284C7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="space-y-2.5">
        {stores.map((store) => {
          const count = products.filter((p) => p.storeId === store.id).length;
          const feeSummary = calculateStoreServiceFee(store, orders);
          const draftValue =
            serviceFeeDrafts[store.id] ??
            String(store.serviceFeePerOrder ?? 0);
          const parsedDraft = Number(draftValue);
          const isValidFee =
            draftValue.trim() !== '' &&
            Number.isFinite(parsedDraft) &&
            parsedDraft >= 0 &&
            parsedDraft <= 5000;

          return (
            <div
              key={store.id}
              className="bg-white rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="font-display text-base font-bold text-[#0F2438] truncate">
                    {store.name}
                  </h4>
                  <p className="text-xs text-[#4B6882]">
                    {store.category} • {store.barangay} • {count} products
                  </p>
                  {store.businessPermitNumber && (
                    <p className="text-[11px] text-[#0284C7] font-semibold">
                      Permit: {store.businessPermitNumber}
                    </p>
                  )}
                  <p
                    className={`text-xs font-semibold mt-0.5 ${
                      store.approved ? 'text-[#0EA5E9]' : 'text-red-600'
                    }`}
                  >
                    {store.approved ? 'Approved & Visible' : 'Suspended by Admin'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleApproved(store)}
                  className={`w-12 h-6.5 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                    store.approved ? 'bg-[#0284C7]' : 'bg-slate-300'
                  }`}
                  aria-label={`Toggle approval for ${store.name}`}
                >
                  <div
                    className={`w-5.5 h-5.5 rounded-full bg-white shadow transition-transform ${
                      store.approved ? 'translate-x-5.5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Per-Store Service Fee (Commission) & Remittance Control */}
              <div className="bg-[#F3F9FF] rounded-xl p-3 border border-[#BDDDF4] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#082F49]">
                      Service Fee Balance
                    </p>
                    <p className="font-display text-lg font-bold text-[#0F2438]">
                      {formatPeso(feeSummary.unremittedAmount)}
                      <span className="text-[11px] font-normal text-[#4B6882] ml-1.5">
                        ({feeSummary.unremittedOrderCount} delivered ×{' '}
                        {formatPeso(feeSummary.rate)})
                      </span>
                    </p>
                    {feeSummary.lastRemittedAt > 0 && (
                      <p className="text-[10px] text-[#4B6882]">
                        Last remitted:{' '}
                        {new Date(feeSummary.lastRemittedAt).toLocaleString(
                          'en-PH',
                          {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          }
                        )}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={feeSummary.unremittedAmount <= 0}
                    onClick={() => onMarkStoreServiceFeeRemitted(store.id)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark Remitted
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <label className="text-[11px] font-semibold text-[#4B6882] shrink-0">
                    Commission per Order (₱):
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    step="0.5"
                    value={draftValue}
                    onChange={(e) =>
                      setServiceFeeDrafts((prev) => ({
                        ...prev,
                        [store.id]: e.target.value,
                      }))
                    }
                    className="w-24 rounded-lg border border-[#BDDDF4] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F2438]"
                  />
                  <button
                    type="button"
                    disabled={!isValidFee}
                    onClick={() => onUpdateStoreServiceFee(store.id, parsedDraft)}
                    className="px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Save Fee
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdminOrdersTab({
  orders,
  riders,
}: {
  orders: Order[];
  riders: RiderProfile[];
}) {
  const [inspectedOrderId, setInspectedOrderId] = useState<string | null>(null);
  return (
    <div className="space-y-3.5">
      <AdminAllOrdersLiveMap orders={orders} riders={riders} />

      {orders.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#4B6882] border border-[#BDDDF4]/70">
          No orders recorded yet.
        </div>
      ) : (
        orders.map((order) => (
          <div
            key={order.id}
            className="bg-white rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-base font-bold text-[#0F2438]">
                {order.storeName} → {order.customerName}
              </h4>
              <StatusBadge status={order.status} />
            </div>
            <p className="text-xs text-[#0F2438]">
              {order.itemsSummary} • {formatPeso(order.totalAmount)} (
              {order.deliveryMethod || 'PADALA'})
              {order.batchRouteName ? ` • Route: ${order.batchRouteName}` : ''}
            </p>
            {order.riderName && (
              <p className="text-xs font-semibold text-[#0EA5E9]">
                Rider: {order.riderName}
                {order.riderPlateNumber ? ` • Plate: ${order.riderPlateNumber}` : ''}
              </p>
            )}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  setInspectedOrderId(
                    inspectedOrderId === order.id ? null : order.id
                  )
                }
                className="px-3.5 py-1.5 rounded-xl border border-[#BDDDF4] text-xs font-semibold text-[#0284C7] hover:bg-[#E6F3FD] cursor-pointer"
              >
                {inspectedOrderId === order.id
                  ? 'Hide Live Map'
                  : 'Inspect Live Map'}
              </button>
            </div>
            {inspectedOrderId === order.id && (
              <div className="pt-2">
                <LiveTrackingMapCard order={order} />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

function AdminDeliveryPricingTab({
  pricingConfig,
  stores,
  voucherOffers,
  onUpdatePricingConfig,
  onToggleDeliveryMethodEnabled,
  onUpdateStoreFee,
  onCreateVoucherOffer,
  onToggleVoucherOffer,
  onDeleteVoucherOffer,
}: {
  pricingConfig: DeliveryPricingConfig;
  stores: Store[];
  voucherOffers: VoucherOffer[];
  onUpdatePricingConfig: (
    nextPricing: DeliveryPricingConfig,
    applyPadalaBaseToAllStores: boolean
  ) => void;
  onToggleDeliveryMethodEnabled: (
    method: 'PASABAY' | 'PASUYO',
    enabled: boolean
  ) => void;
  onUpdateStoreFee: (storeId: string, fee: number) => void;
  onCreateVoucherOffer: (params: {
    title: string;
    category: string;
    pointsCost: number;
    description: string;
    imageData?: string;
  }) => void;
  onToggleVoucherOffer: (offer: VoucherOffer) => void;
  onDeleteVoucherOffer: (offerId: string) => void;
}) {
  const [padalaBase, setPadalaBase] = useState(
    String(Math.round(pricingConfig.defaultDeliveryFee))
  );
  const [padalaExtraPct, setPadalaExtraPct] = useState(
    String(Math.round(pricingConfig.padalaExtraPercentPerKm))
  );
  const [pasabayDiscPct, setPasabayDiscPct] = useState(
    String(Math.round(pricingConfig.pasabayDiscountPercent))
  );
  const [pasuyoBase, setPasuyoBase] = useState(
    String(Math.round(pricingConfig.pasuyoBaseFee))
  );
  const [pasuyoExtraPct, setPasuyoExtraPct] = useState(
    String(Math.round(pricingConfig.pasuyoExtraPercentPerKm))
  );
  const [storeFees, setStoreFees] = useState<Record<string, string>>(() =>
    Object.fromEntries(stores.map((s) => [s.id, String(Math.round(s.deliveryFee))]))
  );

  // Voucher Offer creation state
  const [vTitle, setVTitle] = useState('');
  const [vCategory, setVCategory] = useState('All');
  const [vPointsCost, setVPointsCost] = useState('1.00');
  const [vDesc, setVDesc] = useState(
    'Single-use Free Delivery voucher redeemable with Pabili points.'
  );
  const [vImageData, setVImageData] = useState('');
  const [isProcessingVoucherImg, setIsProcessingVoucherImg] = useState(false);

  const handleVoucherImagePick = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessingVoucherImg(true);
    const encoded = await encodeSquareImageFileToDataUrl(file, 360, 0.8);
    if (encoded) setVImageData(encoded);
    setIsProcessingVoucherImg(false);
    e.target.value = '';
  };

  const parsedPadalaBase = Number(padalaBase);
  const parsedPadalaExtra = Number(padalaExtraPct);
  const parsedPasabayDisc = Number(pasabayDiscPct);
  const parsedPasuyoBase = Number(pasuyoBase);
  const parsedPasuyoExtra = Number(pasuyoExtraPct);

  const isPricingValid =
    Number.isFinite(parsedPadalaBase) &&
    parsedPadalaBase >= 0 &&
    parsedPadalaBase <= 500 &&
    Number.isFinite(parsedPadalaExtra) &&
    parsedPadalaExtra >= 0 &&
    parsedPadalaExtra <= 200 &&
    Number.isFinite(parsedPasabayDisc) &&
    parsedPasabayDisc >= 0 &&
    parsedPasabayDisc <= 80 &&
    Number.isFinite(parsedPasuyoBase) &&
    parsedPasuyoBase >= 0 &&
    parsedPasuyoBase <= 1000 &&
    Number.isFinite(parsedPasuyoExtra) &&
    parsedPasuyoExtra >= 0 &&
    parsedPasuyoExtra <= 200;

  const parsedVoucherPts = Number(vPointsCost);
  const isVoucherValid =
    vTitle.trim().length >= 3 &&
    vCategory.trim().length >= 2 &&
    Number.isFinite(parsedVoucherPts) &&
    parsedVoucherPts > 0 &&
    parsedVoucherPts <= 100;

  const pasabayOn = pricingConfig.pasabayEnabled !== false;
  const pasuyoOn = pricingConfig.pasuyoEnabled !== false;

  const buildNextConfig = (): DeliveryPricingConfig => ({
    defaultDeliveryFee: Math.round(parsedPadalaBase),
    padalaExtraPercentPerKm: Math.round(parsedPadalaExtra),
    pasabayDiscountPercent: Math.round(parsedPasabayDisc),
    pasuyoBaseFee: Math.round(parsedPasuyoBase),
    pasuyoExtraPercentPerKm: Math.round(parsedPasuyoExtra),
    pasabayEnabled: pasabayOn,
    pasuyoEnabled: pasuyoOn,
  });

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Delivery Pricing &amp; Voucher Management
        </h3>
        <p className="text-xs text-[#4B6882]">
          Delivery rates, toggles &amp; vouchers.
        </p>
      </div>

      {/* Delivery Methods ON / OFF Controls */}
      <div className="bg-white rounded-[20px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-3">
        <div>
          <h4 className="font-display text-base font-bold text-[#0F2438]">
            Delivery Method Availability
          </h4>
          <p className="text-xs text-[#4B6882]">
            Toggle checkout availability.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5">
          <div className="rounded-xl p-3 bg-[#F3F9FF] border border-[#BDDDF4] flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0F2438]">Pasabay (Batch Route)</p>
              <p className={`text-[11px] font-semibold ${pasabayOn ? 'text-emerald-700' : 'text-red-600'}`}>
                {pasabayOn ? 'ON — Available to Customers' : 'OFF — Disabled in Checkout'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleDeliveryMethodEnabled('PASABAY', !pasabayOn)}
              className={`w-12 h-6.5 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                pasabayOn ? 'bg-[#0284C7]' : 'bg-slate-300'
              }`}
              aria-label="Toggle Pasabay delivery method"
            >
              <div
                className={`w-5.5 h-5.5 rounded-full bg-white shadow transition-transform ${
                  pasabayOn ? 'translate-x-5.5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="rounded-xl p-3 bg-[#F3F9FF] border border-[#BDDDF4] flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0F2438]">Pasuyo (Dedicated Express)</p>
              <p className={`text-[11px] font-semibold ${pasuyoOn ? 'text-emerald-700' : 'text-red-600'}`}>
                {pasuyoOn ? 'ON — Available to Customers' : 'OFF — Disabled in Checkout'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleDeliveryMethodEnabled('PASUYO', !pasuyoOn)}
              className={`w-12 h-6.5 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                pasuyoOn ? 'bg-[#0284C7]' : 'bg-slate-300'
              }`}
              aria-label="Toggle Pasuyo delivery method"
            >
              <div
                className={`w-5.5 h-5.5 rounded-full bg-white shadow transition-transform ${
                  pasuyoOn ? 'translate-x-5.5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 3 Delivery Modes Pricing Card */}
      <div className="bg-white rounded-[20px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-3.5">
        <h4 className="font-display text-base font-bold text-[#0F2438]">
          3 Delivery Tiers Configuration
        </h4>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="bg-[#F3F9FF] rounded-xl p-3 border border-[#BDDDF4] space-y-1.5">
            <label className="block text-xs font-bold text-[#0F2438]">
              Padala Base Rate (0 – 2.5 km) ₱
            </label>
            <input
              type="number"
              min={0}
              max={500}
              value={padalaBase}
              onChange={(e) => setPadalaBase(e.target.value)}
              className="w-full rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-sm font-semibold"
            />
            <p className="text-[11px] text-[#4B6882]">
              Standard delivery within 2.5 km.
            </p>
          </div>

          <div className="bg-[#F3F9FF] rounded-xl p-3 border border-[#BDDDF4] space-y-1.5">
            <label className="block text-xs font-bold text-[#0F2438]">
              Padala Extra KM Surcharge (% per km &gt; 2.5km)
            </label>
            <input
              type="number"
              min={0}
              max={200}
              value={padalaExtraPct}
              onChange={(e) => setPadalaExtraPct(e.target.value)}
              className="w-full rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-sm font-semibold"
            />
            <p className="text-[11px] text-[#4B6882]">
              Adds {padalaExtraPct || 0}% of base rate per extra km.
            </p>
          </div>

          <div className="bg-[#F3F9FF] rounded-xl p-3 border border-[#BDDDF4] space-y-1.5">
            <label className="block text-xs font-bold text-[#0F2438]">
              Pasabay Batch Route Discount (%)
            </label>
            <input
              type="number"
              min={0}
              max={80}
              value={pasabayDiscPct}
              onChange={(e) => setPasabayDiscPct(e.target.value)}
              className="w-full rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-sm font-semibold"
            />
            <p className="text-[11px] text-[#4B6882]">
              Discount given when customers share a batch route.
            </p>
          </div>

          <div className="bg-[#F3F9FF] rounded-xl p-3 border border-[#BDDDF4] space-y-1.5">
            <label className="block text-xs font-bold text-[#0F2438]">
              Pasuyo Dedicated Full Fare (0 – 3.0 km) ₱
            </label>
            <input
              type="number"
              min={0}
              max={1000}
              value={pasuyoBase}
              onChange={(e) => setPasuyoBase(e.target.value)}
              className="w-full rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-sm font-semibold"
            />
            <p className="text-[11px] text-[#4B6882]">
              Measures Rider Base → Merchant → Customer distance.
            </p>
          </div>

          <div className="bg-[#F3F9FF] rounded-xl p-3 border border-[#BDDDF4] space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-bold text-[#0F2438]">
              Pasuyo Extra KM Surcharge (% per km &gt; 3.0km)
            </label>
            <input
              type="number"
              min={0}
              max={200}
              value={pasuyoExtraPct}
              onChange={(e) => setPasuyoExtraPct(e.target.value)}
              className="w-full rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            disabled={!isPricingValid}
            onClick={() => onUpdatePricingConfig(buildNextConfig(), false)}
            className="flex-1 py-2.5 px-4 rounded-xl border border-[#0284C7] text-[#0284C7] hover:bg-[#E0F2FE] text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            Save Pricing Tiers
          </button>
          <button
            type="button"
            disabled={!isPricingValid}
            onClick={() => {
              onUpdatePricingConfig(buildNextConfig(), true);
              setStoreFees(
                Object.fromEntries(
                  stores.map((s) => [s.id, String(Math.round(parsedPadalaBase))])
                )
              );
            }}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            Save &amp; Apply Padala Base to All Stores
          </button>
        </div>
      </div>

      {/* Customer Free Delivery Voucher Offers */}
      <div className="bg-white rounded-[20px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-3">
        <div>
          <h4 className="font-display text-base font-bold text-[#0F2438] flex items-center gap-1.5">
            <Gift className="w-4.5 h-4.5 text-[#0284C7]" />
            Free Delivery Voucher Offers (Customer Points Shop)
          </h4>
          <p className="text-xs text-[#4B6882]">
            Redeemable with Pabili Rewards (+0.05 pts/order).
          </p>
        </div>

        <div className="bg-[#F3F9FF] rounded-2xl p-3 border border-[#BDDDF4] space-y-2.5">
          <div className="grid sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={vTitle}
              onChange={(e) => setVTitle(e.target.value)}
              placeholder="Voucher title (e.g., Free Drinks Delivery)"
              className="rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-xs sm:col-span-2"
            />
            <input
              type="text"
              value={vCategory}
              onChange={(e) => setVCategory(e.target.value)}
              placeholder="Category (All or Drinks)"
              className="rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-2">
            <input
              type="number"
              step="0.05"
              min="0.1"
              max="100"
              value={vPointsCost}
              onChange={(e) => setVPointsCost(e.target.value)}
              placeholder="Points cost (e.g., 1.0)"
              className="rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-xs font-semibold"
            />
            <input
              type="text"
              value={vDesc}
              onChange={(e) => setVDesc(e.target.value)}
              placeholder="Short description"
              className="rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-xs sm:col-span-2"
            />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white rounded-xl p-2.5 border border-[#BDDDF4]">
            <div className="flex items-center gap-3 min-w-0">
              {vImageData ? (
                <img
                  src={vImageData}
                  alt="Voucher square preview"
                  className="w-14 h-14 aspect-square rounded-xl object-cover border border-[#BDDDF4] shrink-0"
                />
              ) : (
                <div className="w-14 h-14 aspect-square rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                  <ImageIcon className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0F2438]">
                  Square Voucher Picture (1:1 Optional)
                </p>
                <p className="text-[11px] text-[#4B6882]">
                  Automatic center-cropped to 1:1 square for Customer Voucher tab.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <label className="px-3 py-1.5 rounded-xl bg-[#E0F2FE] hover:bg-[#D9EEFC] text-[#0284C7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <ImagePlus className="w-3.5 h-3.5" />
                {isProcessingVoucherImg
                  ? 'Cropping...'
                  : vImageData
                  ? 'Change Photo'
                  : 'Upload 1:1 Photo'}
                <input
                  type="file"
                  accept="image/*"
                  disabled={isProcessingVoucherImg}
                  onChange={handleVoucherImagePick}
                  className="hidden"
                />
              </label>
              {vImageData && (
                <button
                  type="button"
                  onClick={() => setVImageData('')}
                  className="px-2.5 py-1.5 rounded-xl border border-[#BDDDF4] text-xs font-semibold text-[#4B6882] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={!isVoucherValid || isProcessingVoucherImg}
            onClick={() => {
              onCreateVoucherOffer({
                title: vTitle.trim(),
                category: vCategory.trim(),
                pointsCost: Number(parsedVoucherPts.toFixed(2)),
                description: vDesc.trim(),
                imageData: vImageData || '',
              });
              setVTitle('');
              setVImageData('');
            }}
            className="w-full py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            Create Voucher Offer
          </button>
        </div>

        {voucherOffers.length === 0 ? (
          <p className="text-xs text-[#4B6882]">No voucher offers added yet.</p>
        ) : (
          <div className="space-y-2">
            {voucherOffers.map((offer) => (
              <div
                key={offer.id}
                className="rounded-xl p-3 border border-[#BDDDF4]/80 flex items-center justify-between gap-2.5 bg-white"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {offer.imageData ? (
                    <img
                      src={offer.imageData}
                      alt={offer.title}
                      className="w-12 h-12 aspect-square rounded-xl object-cover border border-[#BDDDF4] shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 aspect-square rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[#0F2438] truncate">
                      {offer.title} ({offer.pointsCost.toFixed(2)} pts)
                    </p>
                    <p className="text-[11px] text-[#4B6882]">
                      Category: {offer.category} •{' '}
                      {offer.active ? 'Active' : 'Paused'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleVoucherOffer(offer)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      offer.active
                        ? 'bg-[#E0F2FE] text-[#082F49] border-[#BDDDF4]'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {offer.active ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteVoucherOffer(offer.id)}
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                    aria-label="Delete voucher offer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Per-Store Delivery Fee Overrides */}
      <div className="space-y-2.5">
        <h4 className="font-display text-base font-bold text-[#0F2438]">
          Store Padala Base Overrides ({stores.length})
        </h4>
        {stores.map((store) => {
          const val = storeFees[store.id] ?? String(Math.round(store.deliveryFee));
          const parsed = Number(val);
          const isValid = Number.isFinite(parsed) && parsed >= 0 && parsed <= 500;
          const isUnchanged = parsed === store.deliveryFee;
          return (
            <div
              key={store.id}
              className="bg-white rounded-[18px] p-3.5 border border-[#BDDDF4]/70 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#0F2438] truncate">
                  {store.name}
                </p>
                <p className="text-xs text-[#4B6882]">
                  {store.barangay} • Current Fee: {formatPeso(store.deliveryFee)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative w-28">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#4B6882]">
                    ₱
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={val}
                    onChange={(e) =>
                      setStoreFees((prev) => ({
                        ...prev,
                        [store.id]: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#BDDDF4] pl-6.5 pr-2.5 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
                <button
                  type="button"
                  disabled={!isValid || isUnchanged}
                  onClick={() => onUpdateStoreFee(store.id, parsed)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  Update Fee
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdminRidersTab({
  riders,
  users,
  reviews,
}: {
  riders: RiderProfile[];
  users: UserProfile[];
  reviews: Review[];
}) {
  const [selectedRider, setSelectedRider] = useState<RiderProfile | null>(null);

  const selectedRiderUser = selectedRider
    ? users.find((u) => u.userId === selectedRider.userId) ?? null
    : null;
  const selectedRiderReviews = selectedRider
    ? reviews.filter((r) => r.riderId === selectedRider.userId)
    : [];
  const selectedRiderRating =
    selectedRiderReviews.length > 0
      ? selectedRiderReviews.reduce((s, r) => s + r.riderRating, 0) /
        selectedRiderReviews.length
      : null;

  return (
    <div className="space-y-2.5">
      <p className="text-xs text-[#4B6882]">
        Tap any Rider card to view their contact number, email, base location pin, and delivery metrics for follow-ups.
      </p>

      {riders.map((rider) => {
        const u = users.find((usr) => usr.userId === rider.userId);
        return (
          <button
            key={rider.id}
            type="button"
            onClick={() => setSelectedRider(rider)}
            className="w-full text-left bg-white hover:bg-[#F3F9FF] rounded-2xl p-4 border border-[#BDDDF4]/70 hover:border-[#0284C7] shadow-xs flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <h4 className="font-display text-base font-bold text-[#0F2438]">
                {rider.riderName} ({rider.vehicleType})
              </h4>
              <p className="text-xs text-[#4B6882]">
                {rider.plateOrTag} • Base: {rider.barangay}
              </p>
              {u?.phone && (
                <p className="text-xs text-[#0284C7] font-semibold mt-0.5">
                  📞 {u.phone}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <p
                className={`text-xs font-bold ${
                  rider.online ? 'text-[#0EA5E9]' : 'text-[#4B6882]'
                }`}
              >
                {rider.online ? 'ONLINE' : 'OFFLINE'}
              </p>
              <p className="text-xs font-semibold text-[#0F2438]">
                {rider.completedDeliveries} trips •{' '}
                {formatPeso(rider.totalEarnings)}
              </p>
              <p className="text-[11px] font-bold text-[#0284C7] mt-0.5">
                Tap for details
              </p>
            </div>
          </button>
        );
      })}

      {/* Rider Details Modal */}
      {selectedRider && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-[#E0F2FE] flex items-center justify-center shrink-0">
                  <Bike className="w-5 h-5 text-[#0284C7]" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0F2438]">
                    {selectedRider.riderName}
                  </h3>
                  <p className="text-xs text-[#4B6882]">
                    {selectedRider.vehicleType} • Plate/Tag:{' '}
                    {selectedRider.plateOrTag}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRider(null)}
                className="p-1.5 rounded-lg hover:bg-[#E6F3FD] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4 text-[#4B6882]" />
              </button>
            </div>

            <div className="bg-[#E0F2FE]/70 border border-[#BDDDF4] rounded-2xl p-3.5 space-y-2 text-xs text-[#082F49]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase text-[#0284C7]">
                    Contact Cellphone (Follow-Up)
                  </p>
                  <p className="text-sm font-bold text-[#0F2438]">
                    {selectedRiderUser?.phone || 'Not provided'}
                  </p>
                </div>
                {selectedRiderUser?.phone && (
                  <a
                    href={`tel:${selectedRiderUser.phone}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold shrink-0"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    Call Rider
                  </a>
                )}
              </div>
              <p className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#0284C7]" />
                {selectedRiderUser?.email || 'No email'}
              </p>
            </div>

            <div className="bg-[#F3F9FF] rounded-2xl p-3.5 space-y-1.5 text-xs text-[#0F2438]">
              <p>
                <strong>Base Barangay:</strong> {selectedRider.barangay}
              </p>
              <p>
                <strong>Base Pin Coordinates:</strong>{' '}
                {(
                  selectedRider.baseLat || selectedRider.currentLat
                ).toFixed(5)}
                ,{' '}
                {(
                  selectedRider.baseLng || selectedRider.currentLng
                ).toFixed(5)}
              </p>
              <p>
                <strong>Status:</strong>{' '}
                <span
                  className={
                    selectedRider.online
                      ? 'text-[#0EA5E9] font-bold'
                      : 'text-slate-600 font-bold'
                  }
                >
                  {selectedRider.online ? 'ONLINE' : 'OFFLINE'}
                </span>
              </p>
              <p>
                <strong>Rating:</strong>{' '}
                {selectedRiderRating !== null
                  ? `★ ${selectedRiderRating.toFixed(1)} (${selectedRiderReviews.length} review${selectedRiderReviews.length === 1 ? '' : 's'})`
                  : 'No ratings yet'}
              </p>
              <p>
                <strong>Completed Trips:</strong>{' '}
                {selectedRider.completedDeliveries} •{' '}
                <strong>Total Earnings:</strong>{' '}
                {formatPeso(selectedRider.totalEarnings)}
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedRider(null)}
                className="px-4 py-2 rounded-xl bg-[#0284C7] text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminReviewsTab({ reviews }: { reviews: Review[] }) {
  return (
    <div className="space-y-3">
      {reviews.map((rev) => (
        <div key={rev.id} className="space-y-1">
          <p className="text-xs font-bold text-[#0284C7] pl-1">
            {rev.storeName}
          </p>
          <ReviewItemCard review={rev} />
        </div>
      ))}
    </div>
  );
}

function AdminAuditLogTab({ logs }: { logs: AdminAuditLog[] }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0F2438]">
            Admin Audit Log ({logs.length})
          </h3>
          <p className="text-xs text-[#4B6882]">
            Append-only record of admin actions.
          </p>
        </div>
        {logs.length > 0 && (
          <button
            type="button"
            onClick={() =>
              exportCsvFile(
                `pabilipo-admin-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
                ['Time', 'Admin Email', 'Action', 'Target', 'Details'],
                logs.map((l) => [
                  l.createdAt ? new Date(l.createdAt).toISOString() : '',
                  l.adminEmail,
                  l.action,
                  l.target,
                  l.details,
                ])
              )
            }
            className="px-3 py-1.5 rounded-xl bg-white border border-[#BDDDF4] hover:bg-[#E6F3FD] text-[#0284C7] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        )}
      </div>

      {logs.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 text-center border border-[#BDDDF4]/70 text-xs text-[#4B6882]">
          No admin activity recorded yet.
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4]/70 shadow-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0284C7] text-[10px] font-bold">
                  {log.action}
                </span>
                <span className="text-[11px] text-[#4B6882]">
                  {log.createdAt
                    ? new Date(log.createdAt).toLocaleString('en-PH', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })
                    : ''}
                </span>
              </div>
              <p className="text-xs font-bold text-[#0F2438]">{log.target}</p>
              <p className="text-[11px] text-[#4B6882]">
                by <strong className="text-[#0F2438]">{log.adminEmail}</strong>
                {log.details ? ` • ${log.details}` : ''}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

