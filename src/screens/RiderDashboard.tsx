import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Bike,
  Camera,
  CheckCircle2,
  Clock,
  Coins,
  Crosshair,
  Layers,
  MapPin,
  MessageCircle,
  Pencil,
  PhoneCall,
  Tag,
} from 'lucide-react';
import {
  DashboardBannerImage,
  KpiCard,
  PendingApprovalBanner,
  ReportConductDialog,
  StatusBadge,
} from '../components/CommonComponents';
import { OrderDeliveryChatModal } from '../components/OrderDeliveryChat';
import {
  DingalanMapPinPicker,
  LiveTrackingMapCard,
} from '../components/DingalanMapComponents';
import { encodeImageFileToDataUrl } from '../data/pabiliStore';
import { DingalanBarangay, DingalanGeo } from '../geo/dingalanGeo';
import {
  ApprovalStatus,
  DashboardRole,
  formatPeso,
  Order,
  OrderStatus,
  ORDER_STATUS_META,
  RiderProfile,
  SupportTicket,
} from '../types/pabili';
import { SupportTicketsHub } from './SupportChatScreen';

export function RiderDashboard({
  defaultRiderName,
  approvalStatus,
  rejectionReason = '',
  bannerImageData,
  barangays = DingalanGeo.BARANGAYS,
  riderProfile,
  offeredJobs,
  assignedOrders,
  tickets,
  onSaveRiderProfile,
  onToggleOnline,
  onClaimJob,
  onDeclineJobOffer,
  onUpdateTracking,
  onReportUser,
  onCreateTicket,
  onOpenTicket,
}: {
  defaultRiderName: string;
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  bannerImageData?: string;
  barangays?: DingalanBarangay[];
  riderProfile: RiderProfile | null;
  offeredJobs: Order[];
  assignedOrders: Order[];
  tickets: SupportTicket[];
  onSaveRiderProfile: (
    riderName: string,
    vehicleType: string,
    plateOrTag: string,
    barangay: string,
    baseLat: number,
    baseLng: number
  ) => void;
  onToggleOnline: (online: boolean) => void;
  onClaimJob: (order: Order, riderProfile: RiderProfile) => Promise<boolean>;
  onDeclineJobOffer: (order: Order) => void;
  onUpdateTracking: (
    order: Order,
    newStatus: OrderStatus,
    progress: number,
    lat: number,
    lng: number,
    note: string,
    deliveryProofImage?: string
  ) => void;
  onReportUser: (
    targetUid: string,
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
  // Default to Jobs tab (1) so incoming orders are seen immediately in Jobs
  const [selectedTab, setSelectedTab] = useState<0 | 1 | 2 | 3>(1);
  const [hasInitializedTab, setHasInitializedTab] = useState(false);
  const [showVehicleDialog, setShowVehicleDialog] = useState(false);
  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    order: Order;
    targetUid: string;
    role: DashboardRole;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const displayRider: RiderProfile = riderProfile ?? {
    id: '',
    userId: '',
    riderName: defaultRiderName.trim() || 'Ka-Rider',
    vehicleType: 'Motorcycle',
    plateOrTag: 'Pending Verification',
    barangay: 'Dingalan, Aurora',
    baseLat: DingalanGeo.CENTER_LAT,
    baseLng: DingalanGeo.CENTER_LNG,
    online: false,
    currentLat: DingalanGeo.CENTER_LAT,
    currentLng: DingalanGeo.CENTER_LNG,
    completedDeliveries: 0,
    totalEarnings: 0,
    createdAt: 0,
    updatedAt: 0,
  };

  const activeTrips = assignedOrders.filter(
    (o) =>
      Boolean(o.riderId) &&
      Boolean(displayRider.userId) &&
      o.riderId === displayRider.userId &&
      o.status !== OrderStatus.DELIVERED &&
      o.status !== OrderStatus.CANCELLED
  );
  const activeTrip =
    activeTrips.find((o) => o.id === selectedActiveId) ?? activeTrips[0] ?? null;

  const completedTrips = assignedOrders.filter(
    (o) => o.status === OrderStatus.DELIVERED
  );

  // Live offers currently assigned to this rider (strictly unaccepted jobs)
  const liveOfferedJobs = offeredJobs.filter(
    (o) =>
      !o.riderId &&
      Boolean(displayRider.userId) &&
      o.offeredRiderId === displayRider.userId
  );

  // Switch once to Active Trip on initial load if rider already has an accepted delivery
  useEffect(() => {
    if (hasInitializedTab) return;
    if (activeTrips.length > 0 && liveOfferedJobs.length === 0) {
      setSelectedTab(0);
      setHasInitializedTab(true);
    } else if (liveOfferedJobs.length > 0) {
      setSelectedTab(1);
      setHasInitializedTab(true);
    }
  }, [hasInitializedTab, activeTrips.length, liveOfferedJobs.length]);

  const baseLat =
    displayRider.baseLat && displayRider.baseLat !== 0
      ? displayRider.baseLat
      : displayRider.currentLat;
  const baseLng =
    displayRider.baseLng && displayRider.baseLng !== 0
      ? displayRider.baseLng
      : displayRider.currentLng;

  return (
    <div className="pb-24">
      <div className="max-w-3xl mx-auto">
        {!isAccountApproved && (
          <div className="px-4 pt-3">
            <PendingApprovalBanner
              approvalStatus={approvalStatus}
              roleLabel="Rider"
              rejectionReason={rejectionReason}
            />
          </div>
        )}

        {/* Rider Status & KPI Card */}
        <div className="px-4 pt-3 pb-3">
        <div className="bg-white rounded-[18px] overflow-hidden border border-[#BDDDF4]/70 shadow-xs">
          <div className="relative aspect-video w-full overflow-hidden bg-[#082F49]">
            <DashboardBannerImage
              imageData={bannerImageData}
              fallbackSrc="/assets/images/img_rider_banner.jpg"
              alt="Rider dashboard banner"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/65 via-black/30 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 px-4 sm:px-5 pb-3 sm:pb-4 pt-4">
              <h2 className="font-hero text-[clamp(1.7rem,5vw,2.6rem)] font-extrabold tracking-[-0.02em] leading-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)] truncate">
                Ride safe,{' '}
                <span className="text-[#7DD3FC]">
                  {displayRider.riderName?.trim().split(/\s+/)[0] ||
                    displayRider.riderName ||
                    'Rider'}
                  !
                </span>
              </h2>
            </div>
          </div>
          <div className="p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#0F2438] truncate">
                  {displayRider.riderName} • {displayRider.vehicleType}
                </h2>
                <p className="text-xs text-[#4B6882] truncate">
                  Plate/Tag: {displayRider.plateOrTag} • Base: {displayRider.barangay}
                </p>
                <p className="text-[11px] text-[#0284C7] font-semibold flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3 shrink-0" />
                  Base Pin: {baseLat.toFixed(4)}, {baseLng.toFixed(4)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={!isAccountApproved || !riderProfile}
                  onClick={() => setShowVehicleDialog(true)}
                  className="p-2 rounded-xl hover:bg-[#E6F3FD] text-[#0F2438] disabled:opacity-40 cursor-pointer"
                  aria-label="Edit Vehicle & Base Pin"
                  title="Edit Vehicle & Base Pin"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <span
                  className={`text-xs font-bold ${
                    displayRider.online ? 'text-[#0EA5E9]' : 'text-[#4B6882]'
                  }`}
                >
                  {displayRider.online ? 'ONLINE' : 'OFFLINE'}
                </span>
                <button
                  type="button"
                  disabled={!isAccountApproved || !riderProfile}
                  onClick={() =>
                    riderProfile && onToggleOnline(!displayRider.online)
                  }
                  className={`w-12 h-6.5 rounded-full transition-colors p-0.5 cursor-pointer disabled:opacity-40 ${
                    displayRider.online ? 'bg-[#0284C7]' : 'bg-slate-300'
                  }`}
                  aria-label="Toggle rider online status"
                >
                  <div
                    className={`w-5.5 h-5.5 rounded-full bg-white shadow transition-transform ${
                      displayRider.online ? 'translate-x-5.5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <KpiCard
                title="Sideline Earnings"
                value={formatPeso(displayRider.totalEarnings)}
                icon={<Coins className="w-4.5 h-4.5" />}
                accentClass="bg-[#0EA5E9]/15 text-[#0EA5E9]"
              />
              <KpiCard
                title="Trips Delivered"
                value={String(displayRider.completedDeliveries)}
                icon={<CheckCircle2 className="w-4.5 h-4.5" />}
                accentClass="bg-[#0284C7]/15 text-[#0284C7]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* New Job Offer Alert when viewing another tab */}
      {selectedTab !== 1 && liveOfferedJobs.length > 0 && (
        <div className="px-4 pb-3">
          <div className="bg-[#0284C7] text-white rounded-2xl p-3 flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <BellRing className="w-4.5 h-4.5 shrink-0" />
              <p className="text-xs font-bold truncate">
                {liveOfferedJobs.length} new job offer
                {liveOfferedJobs.length === 1 ? '' : 's'}!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedTab(1)}
              className="px-3 py-1.5 rounded-xl bg-white text-[#0284C7] text-xs font-bold shrink-0 cursor-pointer"
            >
              Open Jobs
            </button>
          </div>
        </div>
      )}
      </div>

      {/* Smooth Frosted Sticky Tabs */}
      <div className="sticky-tab-bar">
        <div className="max-w-3xl mx-auto px-1 sm:px-4 grid grid-cols-4">
          {(
            [
              {
                idx: 0 as const,
                label: 'Active Trip',
                badge: activeTrips.length,
              },
              { idx: 1 as const, label: 'Jobs', badge: liveOfferedJobs.length },
              { idx: 2 as const, label: 'History', badge: 0 },
              { idx: 3 as const, label: 'Support', badge: 0 },
            ] as const
          ).map((tab) => {
            const isActive = selectedTab === tab.idx;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setSelectedTab(tab.idx)}
                className={`py-3 px-1.5 text-xs sm:text-sm font-semibold border-b-2 transition-all duration-200 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-[#0284C7] text-[#0284C7] bg-[#E0F2FE]/45'
                    : 'border-transparent text-[#4B6882] hover:text-[#0F2438] hover:bg-[#F3F9FF]'
                }`}
              >
                <span className="truncate">{tab.label}</span>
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
          <div className="space-y-3">

            {activeTrips.length > 1 && (
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 space-y-2">
                <p className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Layers className="w-4 h-4" />
                  Pasabay Batch Delivery ({activeTrips.length} stops on this route)
                </p>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {activeTrips.map((trip, idx) => (
                    <button
                      key={trip.id}
                      type="button"
                      onClick={() => setSelectedActiveId(trip.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border cursor-pointer ${
                        activeTrip?.id === trip.id
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-indigo-800 border-indigo-200'
                      }`}
                    >
                      Stop #{idx + 1}: {trip.customerName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <ActiveTripTab
              key={activeTrip?.id ?? 'none'}
              activeTrip={activeTrip}
              offeredCount={liveOfferedJobs.length}
              isAccountApproved={isAccountApproved}
              onGoToJobs={() => setSelectedTab(1)}
              onUpdateTracking={onUpdateTracking}
              onReportPranker={(order) =>
                setReportTarget({
                  order,
                  targetUid: order.customerId,
                  role: DashboardRole.CUSTOMER,
                })
              }
              onReportMerchant={(order) =>
                setReportTarget({
                  order,
                  targetUid: order.storeOwnerId,
                  role: DashboardRole.MERCHANT,
                })
              }
            />
          </div>
        )}

        {selectedTab === 1 && (
          <OfferedJobsTab
            rider={displayRider}
            jobs={liveOfferedJobs}
            activeTrips={activeTrips}
            nowMs={nowMs}
            isAccountApproved={isAccountApproved}
            onClaimJob={(order) => {
              if (riderProfile && isAccountApproved) {
                void onClaimJob(order, riderProfile).then((claimed) => {
                  if (claimed) {
                    setSelectedActiveId(order.id);
                    setHasInitializedTab(true);
                    setSelectedTab(0);
                  }
                });
              }
            }}
            onDeclineJobOffer={onDeclineJobOffer}
          />
        )}

        {selectedTab === 2 && (
          <RiderHistoryTab
            completedTrips={completedTrips}
            isAccountApproved={isAccountApproved}
            onReportPranker={(order) =>
              setReportTarget({
                order,
                targetUid: order.customerId,
                role: DashboardRole.CUSTOMER,
              })
            }
          />
        )}

        {selectedTab === 3 && (
          <SupportTicketsHub
            tickets={tickets}
            isAdminMode={false}
            onCreateTicket={onCreateTicket}
            onOpenTicket={onOpenTicket}
          />
        )}
      </div>

      {showVehicleDialog && isAccountApproved && riderProfile && (
        <VehicleDetailsDialog
          rider={riderProfile}
          barangays={barangays}
          onDismiss={() => setShowVehicleDialog(false)}
          onSave={(name, vehicle, plate, barangay, bLat, bLng) => {
            onSaveRiderProfile(name, vehicle, plate, barangay, bLat, bLng);
            setShowVehicleDialog(false);
          }}
        />
      )}

      {reportTarget && (
        <ReportConductDialog
          targetName={
            reportTarget.role === DashboardRole.CUSTOMER
              ? reportTarget.order.customerName
              : reportTarget.order.storeName
          }
          targetRole={reportTarget.role}
          orderId={reportTarget.order.id}
          onDismiss={() => setReportTarget(null)}
          onSubmit={(reason, details) => {
            const targetName =
              reportTarget.role === DashboardRole.CUSTOMER
                ? reportTarget.order.customerName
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
    </div>
  );
}

function ActiveTripTab({
  activeTrip,
  offeredCount,
  isAccountApproved,
  onGoToJobs,
  onUpdateTracking,
  onReportPranker,
  onReportMerchant,
}: {
  activeTrip: Order | null;
  offeredCount: number;
  isAccountApproved: boolean;
  onGoToJobs: () => void;
  onUpdateTracking: (
    order: Order,
    newStatus: OrderStatus,
    progress: number,
    lat: number,
    lng: number,
    note: string,
    deliveryProofImage?: string
  ) => void;
  onReportPranker: (order: Order) => void;
  onReportMerchant: (order: Order) => void;
}) {
  const [sliderProgress, setSliderProgress] = useState(
    activeTrip ? Math.min(1, Math.max(0.1, activeTrip.riderProgress)) : 0.3
  );
  const [statusNote, setStatusNote] = useState(activeTrip?.trackingNote ?? '');
  const [proofImageData, setProofImageData] = useState<string>(
    activeTrip?.deliveryProofImage ?? ''
  );
  const [isProcessingProof, setIsProcessingProof] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);

  if (!activeTrip) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center border border-[#BDDDF4]/70">
        <Bike className="w-12 h-12 text-[#0EA5E9] mx-auto mb-2.5" />
        <p className="font-display text-base font-bold text-[#0F2438]">
          {isAccountApproved
            ? 'No active delivery right now'
            : 'Delivery controls are locked until Admin approval'}
        </p>
        <p className="text-xs text-[#4B6882] mt-1">
          Incoming delivery offers appear in the Jobs tab until you accept them.
        </p>
        <button
          type="button"
          onClick={onGoToJobs}
          className="mt-3 px-4 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-bold cursor-pointer"
        >
          {offeredCount > 0 ? `View Jobs (${offeredCount})` : 'View Jobs'}
        </button>
      </div>
    );
  }

  const merchantSubsidy = activeTrip.merchantDeliverySubsidy ?? 0;
  const voucherDiscount = activeTrip.voucherDiscount ?? 0;
  const hasVoucher = Boolean(activeTrip.voucherId || voucherDiscount > 0);
  const totalRiderDeliveryFee =
    activeTrip.deliveryFee + merchantSubsidy + voucherDiscount;
  const isAwaitingMerchantReady =
    activeTrip.status === OrderStatus.PLACED ||
    activeTrip.status === OrderStatus.ACCEPTED_CALL_PENDING ||
    activeTrip.status === OrderStatus.PREPARING;

  const handleBroadcastGps = () => {
    if (isAwaitingMerchantReady) return;
    const interpolatedLat =
      activeTrip.storeLat +
      (activeTrip.customerLat - activeTrip.storeLat) * sliderProgress;
    const interpolatedLng =
      activeTrip.storeLng +
      (activeTrip.customerLng - activeTrip.storeLng) * sliderProgress;

    const nextStatus =
      ORDER_STATUS_META[activeTrip.status].stepIndex <
      ORDER_STATUS_META[OrderStatus.ON_THE_WAY].stepIndex
        ? OrderStatus.ON_THE_WAY
        : activeTrip.status;

    const commit = (lat: number, lng: number) => {
      onUpdateTracking(
        activeTrip,
        nextStatus,
        sliderProgress,
        lat,
        lng,
        statusNote.trim() ||
          `Live GPS shared (${Math.round(sliderProgress * 100)}%)`
      );
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => commit(pos.coords.latitude, pos.coords.longitude),
        () => commit(interpolatedLat, interpolatedLng),
        { enableHighAccuracy: true, timeout: 4000 }
      );
    } else {
      commit(interpolatedLat, interpolatedLng);
    }
  };

  const handleProofCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessingProof(true);
    const encoded = await encodeImageFileToDataUrl(file, 480, 0.78);
    if (encoded) setProofImageData(encoded);
    setIsProcessingProof(false);
    e.target.value = '';
  };

  return (
    <div className="space-y-3.5">
      <LiveTrackingMapCard order={activeTrip} />

      <div className="bg-white rounded-[20px] p-4 border border-[#BDDDF4]/70 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#0F2438]">
            Real-Time Rider Controls
          </h3>
          {activeTrip.deliveryMethod && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#E0F2FE] text-[#082F49] text-[11px] font-bold">
              {activeTrip.deliveryMethod}
              {typeof activeTrip.distanceKm === 'number'
                ? ` • ${activeTrip.distanceKm.toFixed(1)} km`
                : ''}
            </span>
          )}
        </div>

        <div className="text-xs text-[#0F2438] space-y-1">
          <p>
            Customer: <strong>{activeTrip.customerName}</strong> • Collect from
            Customer: <strong>{formatPeso(activeTrip.totalAmount)}</strong> (
            {activeTrip.paymentMethod})
          </p>
          <p className="text-[#4B6882]">Order: {activeTrip.itemsSummary}</p>
        </div>

        {/* Quick Call & Ephemeral Chat (5 messages each) */}
        <div className="grid grid-cols-2 gap-2">
          {activeTrip.customerPhone ? (
            <a
              href={`tel:${activeTrip.customerPhone.replace(/[^0-9+]/g, '')}`}
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Call Customer
            </a>
          ) : (
            <span className="py-2.5 px-3 rounded-xl bg-slate-100 text-slate-400 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
              <PhoneCall className="w-3.5 h-3.5" />
              No Phone
            </span>
          )}
          <button
            type="button"
            disabled={!isAccountApproved || !activeTrip.riderId}
            onClick={() => setShowChatModal(true)}
            className="py-2.5 px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Chat Customer
          </button>
        </div>

        {showChatModal && activeTrip.riderId && (
          <OrderDeliveryChatModal
            orderId={activeTrip.id}
            counterpartName={activeTrip.customerName}
            currentUserId={activeTrip.riderId}
            currentUserName={activeTrip.riderName || 'Rider'}
            senderRole="RIDER"
            onClose={() => setShowChatModal(false)}
          />
        )}

        {isAwaitingMerchantReady && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 text-xs text-amber-950">
            <p className="font-bold flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              Delivery Confirmed
              {activeTrip.batchRouteName ? ` (${activeTrip.batchRouteName})` : ''}
            </p>
            <p className="text-[11px] text-amber-900 mt-0.5">
              {activeTrip.status === OrderStatus.PLACED
                ? `Waiting for ${activeTrip.storeName} to accept & call customer.`
                : activeTrip.status === OrderStatus.ACCEPTED_CALL_PENDING
                ? `${activeTrip.storeName} is calling customer to confirm.`
                : `Kitchen preparing — unlocks when Ready for Pickup.`}
            </p>
          </div>
        )}

        {/* Customer Voucher Notice — Claim Delivery Fee from Admin */}
        {hasVoucher && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-950 space-y-0.5">
            <p className="font-bold flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-amber-700 shrink-0" />
              Voucher Order — Claim from Admin:{' '}
              <span className="text-sm">
                {voucherDiscount > 0 ? formatPeso(voucherDiscount) : 'Delivery Fee'}
              </span>
            </p>
            <p className="text-[11px] text-amber-900">
              Customer used a Free Delivery Voucher. Collect only the food total
              from the customer and claim the delivery fee from Admin.
            </p>
          </div>
        )}

        {/* Merchant Category Promo Share Notice */}
        {merchantSubsidy > 0 && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950 space-y-0.5">
            <p className="font-bold flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-emerald-700" />
              Collect Delivery Share from Merchant:{' '}
              <span className="text-sm">{formatPeso(merchantSubsidy)}</span>
            </p>
            <p className="text-[11px] text-emerald-800">
              Store promo share: <strong>{formatPeso(merchantSubsidy)}</strong>.
              Total Rider Fee: <strong>{formatPeso(totalRiderDeliveryFee)}</strong>.
            </p>
          </div>
        )}

        {/* Follow-up Alerts from Customer or Merchant */}
        {activeTrip.merchantFollowUpAt && (
          <div className="bg-[#E0F2FE] text-[#082F49] rounded-xl p-2.5 text-xs flex items-start gap-2">
            <BellRing className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Merchant Pickup Follow-Up:</span>{' '}
              {activeTrip.merchantFollowUpNote ||
                'Merchant requested immediate pickup.'}
            </div>
          </div>
        )}
        {activeTrip.customerFollowUpTarget === 'RIDER' &&
          activeTrip.customerFollowUpAt && (
            <div className="bg-[#DBEAFE] text-[#1E3A8A] rounded-xl p-2.5 text-xs flex items-start gap-2">
              <BellRing className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Customer Follow-Up:</span>{' '}
                {activeTrip.customerFollowUpNote ||
                  'Customer is checking on their delivery.'}
              </div>
            </div>
          )}

        <div>
          <div className="flex items-center justify-between text-xs font-bold text-[#0F2438] mb-1">
            <span>Route Progress</span>
            <span className="text-[#0284C7]">
              {Math.round(sliderProgress * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.02}
            disabled={!isAccountApproved}
            value={sliderProgress}
            onChange={(e) => setSliderProgress(Number(e.target.value))}
            className="w-full accent-[#0284C7] cursor-pointer"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Live Status Note (e.g. Near Dingalan Plaza)
          </label>
          <input
            type="text"
            disabled={!isAccountApproved}
            value={statusNote}
            onChange={(e) => setStatusNote(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
        </div>

        <button
          type="button"
          disabled={!isAccountApproved || isAwaitingMerchantReady}
          onClick={handleBroadcastGps}
          className="w-full py-2.5 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <Crosshair className="w-4 h-4" />
          Broadcast Live GPS &amp; Progress
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!isAccountApproved || isAwaitingMerchantReady}
            onClick={() => {
              const lat =
                activeTrip.storeLat +
                (activeTrip.customerLat - activeTrip.storeLat) * 0.35;
              const lng =
                activeTrip.storeLng +
                (activeTrip.customerLng - activeTrip.storeLng) * 0.35;
              setSliderProgress(0.35);
              onUpdateTracking(
                activeTrip,
                OrderStatus.PICKED_UP,
                0.35,
                lat,
                lng,
                `Picked up food from ${activeTrip.storeName}`
              );
            }}
            className="py-2 rounded-xl border border-[#BDDDF4] text-xs font-bold text-[#0F2438] hover:bg-[#E6F3FD] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Picked Up
          </button>
          <button
            type="button"
            disabled={!isAccountApproved || isAwaitingMerchantReady}
            onClick={() => {
              const lat =
                activeTrip.storeLat +
                (activeTrip.customerLat - activeTrip.storeLat) * 0.72;
              const lng =
                activeTrip.storeLng +
                (activeTrip.customerLng - activeTrip.storeLng) * 0.72;
              setSliderProgress(0.72);
              onUpdateTracking(
                activeTrip,
                OrderStatus.ON_THE_WAY,
                0.72,
                lat,
                lng,
                `On the way to ${activeTrip.deliveryAddress}`
              );
            }}
            className="py-2 rounded-xl border border-[#BDDDF4] text-xs font-bold text-[#0F2438] hover:bg-[#E6F3FD] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            On The Way
          </button>
        </div>

        {/* Required Delivery Proof Photo BEFORE Complete & Mark Delivered */}
        <div className="bg-[#F3F9FF] rounded-2xl p-3 border border-[#BDDDF4] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#0F2438]">
                Delivery Proof Photo (Required)*
              </p>
              <p className="text-[11px] text-[#4B6882]">
                Picturan muna ang na-deliver na order bago i-complete.
              </p>
            </div>
            <label
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold shrink-0 ${
                !isAccountApproved ||
                isProcessingProof ||
                isAwaitingMerchantReady
                  ? 'opacity-40 cursor-not-allowed pointer-events-none'
                  : 'cursor-pointer'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              {isProcessingProof
                ? 'Loading...'
                : proofImageData
                ? 'Retake Photo'
                : 'Take / Upload Proof'}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={
                  !isAccountApproved ||
                  isProcessingProof ||
                  isAwaitingMerchantReady
                }
                onChange={handleProofCapture}
                className="hidden"
              />
            </label>
          </div>

          {proofImageData && (
            <div className="flex items-center gap-3 bg-white rounded-xl p-2 border border-[#BDDDF4]/70">
              <img
                src={proofImageData}
                alt="Delivery proof preview"
                className="w-16 h-16 rounded-lg object-cover shrink-0"
              />
              <div className="text-xs">
                <p className="font-bold text-[#0EA5E9]">
                  ✓ Proof photo ready
                </p>
                <p className="text-[#4B6882]">
                  Mase-save ito sa iyong Delivery History pagka-complete.
                </p>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={
            !isAccountApproved ||
            !proofImageData ||
            isProcessingProof ||
            isAwaitingMerchantReady
          }
          onClick={() =>
            onUpdateTracking(
              activeTrip,
              OrderStatus.DELIVERED,
              1.0,
              activeTrip.customerLat,
              activeTrip.customerLng,
              `Delivered safely to ${activeTrip.customerName}!`,
              proofImageData
            )
          }
          className="w-full py-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {isAwaitingMerchantReady
            ? 'Waiting for Merchant — Ready for Pickup'
            : `Complete & Mark Delivered (+${formatPeso(totalRiderDeliveryFee)})`}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!isAccountApproved}
            onClick={() => onReportPranker(activeTrip)}
            className="py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Report Pranker
          </button>
          <button
            type="button"
            disabled={!isAccountApproved}
            onClick={() => onReportMerchant(activeTrip)}
            className="py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
          >
            Report Store
          </button>
        </div>
      </div>
    </div>
  );
}

function OfferedJobsTab({
  rider,
  jobs,
  activeTrips,
  nowMs,
  isAccountApproved,
  onClaimJob,
  onDeclineJobOffer,
}: {
  rider: RiderProfile;
  jobs: Order[];
  activeTrips: Order[];
  nowMs: number;
  isAccountApproved: boolean;
  onClaimJob: (order: Order) => void;
  onDeclineJobOffer: (order: Order) => void;
}) {
  if (jobs.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#4B6882] border border-[#BDDDF4]/70 space-y-1">
        <p className="font-semibold text-[#0F2438]">
          {!isAccountApproved
            ? 'Receiving delivery offers unlocks once Admin approves your Rider registration.'
            : !rider.online
            ? 'Go ONLINE to receive sequential delivery offers.'
            : activeTrips.length > 0
            ? 'Finish your active trip first to receive new solo delivery offers.'
            : 'No delivery offers assigned to you right now.'}
        </p>
        <p className="text-xs text-[#4B6882]">
          Fair Dispatch: 1 rider at a time.
        </p>
      </div>
    );
  }

  const groupedOffers = (() => {
    const entries: Array<
      | { kind: 'BATCH'; key: string; batchJobs: Order[] }
      | { kind: 'SINGLE'; key: string; job: Order }
    > = [];
    const pasabayMap = new Map<string, Order[]>();

    for (const j of jobs) {
      if (j.deliveryMethod === 'PASABAY' && j.batchGroupKey) {
        const list = pasabayMap.get(j.batchGroupKey) ?? [];
        list.push(j);
        pasabayMap.set(j.batchGroupKey, list);
      } else {
        entries.push({ kind: 'SINGLE', key: j.id, job: j });
      }
    }

    for (const [bKey, bJobs] of pasabayMap.entries()) {
      entries.unshift({ kind: 'BATCH', key: `batch_${bKey}`, batchJobs: bJobs });
    }
    return entries;
  })();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {groupedOffers.map((entry) => {
        if (entry.kind === 'BATCH') {
          const leadJob = entry.batchJobs[0];
          const secondsLeft = leadJob.offerExpiresAt
            ? Math.max(0, Math.ceil((leadJob.offerExpiresAt - nowMs) / 1000))
            : 25;
          const totalBatchRiderFee = entry.batchJobs.reduce(
            (sum, j) =>
              sum +
              j.deliveryFee +
              (j.merchantDeliverySubsidy ?? 0) +
              (j.voucherDiscount ?? 0),
            0
          );
          const totalMerchantSubsidy = entry.batchJobs.reduce(
            (sum, j) => sum + (j.merchantDeliverySubsidy ?? 0),
            0
          );
          const totalVoucherDiscount = entry.batchJobs.reduce(
            (sum, j) => sum + (j.voucherDiscount ?? 0),
            0
          );
          const batchHasVoucher = entry.batchJobs.some(
            (j) => Boolean(j.voucherId || (j.voucherDiscount ?? 0) > 0)
          );
          const isMatchingPasabayBatch =
            Boolean(leadJob.batchGroupKey) &&
            activeTrips.some((t) => t.batchGroupKey === leadJob.batchGroupKey);
          const blockedByOtherActive =
            activeTrips.length > 0 && !isMatchingPasabayBatch;
          const baseLat =
            rider.baseLat && rider.baseLat !== 0
              ? rider.baseLat
              : rider.currentLat;
          const baseLng =
            rider.baseLng && rider.baseLng !== 0
              ? rider.baseLng
              : rider.currentLng;
          const pickupKm = DingalanGeo.haversineKm(
            baseLat,
            baseLng,
            leadJob.storeLat,
            leadJob.storeLng
          );

          return (
            <div
              key={entry.key}
              className="bg-white rounded-[20px] p-3.5 border-2 border-indigo-500 shadow-sm aspect-square flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-1.5 shrink-0">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap">
                    <Layers className="w-3 h-3" />
                    PASABAY BATCH ({entry.batchJobs.length})
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap">
                    <Clock className="w-3 h-3" />
                    {secondsLeft > 0 ? `${secondsLeft}s` : 'Respond'}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-1.5">
                  <h4 className="font-display text-sm font-bold text-[#0F2438] truncate min-w-0">
                    {leadJob.storeName}
                  </h4>
                  <StatusBadge status={leadJob.status} />
                </div>

                <div className="flex flex-wrap items-center gap-1 text-[11px] text-[#4B6882]">
                  {leadJob.batchRouteName && (
                    <span className="font-semibold text-indigo-700 truncate">
                      Route: {leadJob.batchRouteName}
                    </span>
                  )}
                  <span>• {pickupKm.toFixed(1)} km pickup</span>
                  {isMatchingPasabayBatch && (
                    <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                      +Same Route
                    </span>
                  )}
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto my-2 space-y-1.5 pr-0.5">
                {entry.batchJobs.map((stop, idx) => (
                  <div
                    key={stop.id}
                    className="bg-[#F3F9FF] rounded-xl p-2 border border-[#BDDDF4]/80 text-[11px] space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="font-bold text-[#0F2438] truncate">
                        #{idx + 1}: {stop.customerName}
                      </p>
                      <span className="font-bold text-[#0284C7] shrink-0">
                        +
                        {formatPeso(
                          stop.deliveryFee +
                            (stop.merchantDeliverySubsidy ?? 0) +
                            (stop.voucherDiscount ?? 0)
                        )}
                      </span>
                    </div>
                    <p className="text-[#4B6882] truncate">{stop.deliveryAddress}</p>
                    <p className="text-[#0F2438] line-clamp-1">{stop.itemsSummary}</p>
                    {(stop.voucherId || (stop.voucherDiscount ?? 0) > 0) && (
                      <p className="text-[10px] font-bold text-amber-800">
                        Voucher: Claim{' '}
                        {(stop.voucherDiscount ?? 0) > 0
                          ? formatPeso(stop.voucherDiscount ?? 0)
                          : 'DF'}{' '}
                        from Admin
                      </p>
                    )}
                  </div>
                ))}
                {batchHasVoucher && (
                  <div className="bg-amber-50 border border-amber-300 rounded-lg px-2 py-1 text-[10px] text-amber-950 font-semibold">
                    Voucher Order — Claim{' '}
                    <strong>
                      {totalVoucherDiscount > 0
                        ? formatPeso(totalVoucherDiscount)
                        : 'DF'}
                    </strong>{' '}
                    from Admin
                  </div>
                )}
                {totalMerchantSubsidy > 0 && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1 text-[10px] text-emerald-900">
                    Store Promo Share: <strong>{formatPeso(totalMerchantSubsidy)}</strong>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#E6F3FD] space-y-1.5 shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#4B6882] font-semibold">
                    Batch Fee
                  </span>
                  <span className="font-display text-sm font-bold text-indigo-700">
                    {formatPeso(totalBatchRiderFee)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onDeclineJobOffer(leadJob)}
                    className="py-1.5 rounded-xl border border-[#BDDDF4] text-[11px] font-bold text-[#4B6882] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={
                      !isAccountApproved || !rider.online || blockedByOtherActive
                    }
                    onClick={() => onClaimJob(leadJob)}
                    className="py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer truncate px-1.5"
                  >
                    {!isAccountApproved
                      ? 'Locked'
                      : blockedByOtherActive
                      ? 'Finish Active'
                      : !rider.online
                      ? 'Go Online'
                      : entry.batchJobs.length > 1
                      ? `Accept (${entry.batchJobs.length})`
                      : 'Accept Batch'}
                  </button>
                </div>
              </div>
            </div>
          );
        }

        const job = entry.job;
        const secondsLeft = job.offerExpiresAt
          ? Math.max(0, Math.ceil((job.offerExpiresAt - nowMs) / 1000))
          : 25;
        const merchantSubsidy = job.merchantDeliverySubsidy ?? 0;
        const voucherDiscount = job.voucherDiscount ?? 0;
        const hasVoucher = Boolean(job.voucherId || voucherDiscount > 0);
        const riderTotalFee = job.deliveryFee + merchantSubsidy + voucherDiscount;
        const isMatchingPasabayBatch =
          job.deliveryMethod === 'PASABAY' &&
          Boolean(job.batchGroupKey) &&
          activeTrips.some((t) => t.batchGroupKey === job.batchGroupKey);
        const blockedByOtherActive =
          activeTrips.length > 0 && !isMatchingPasabayBatch;

        const baseLat =
          rider.baseLat && rider.baseLat !== 0 ? rider.baseLat : rider.currentLat;
        const baseLng =
          rider.baseLng && rider.baseLng !== 0 ? rider.baseLng : rider.currentLng;
        const pickupKm = DingalanGeo.haversineKm(
          baseLat,
          baseLng,
          job.storeLat,
          job.storeLng
        );
        const dropKm = DingalanGeo.haversineKm(
          job.storeLat,
          job.storeLng,
          job.customerLat,
          job.customerLng
        );
        const methodTag = job.deliveryMethod || 'PADALA';
        const methodBadgeClass =
          methodTag === 'PASUYO'
            ? 'bg-purple-100 text-purple-900'
            : methodTag === 'PASABAY'
            ? 'bg-indigo-100 text-indigo-900'
            : 'bg-[#E0F2FE] text-[#082F49]';

        return (
          <div
            key={job.id}
            className="bg-white rounded-[20px] p-3.5 border-2 border-[#0284C7] shadow-sm aspect-square flex flex-col justify-between overflow-hidden"
          >
            <div className="space-y-1.5 shrink-0">
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${methodBadgeClass}`}
                >
                  {methodTag === 'PADALA'
                    ? 'PADALA (Standard)'
                    : methodTag === 'PASUYO'
                    ? 'PASUYO (Express)'
                    : 'PASABAY (Batch)'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap">
                  <Clock className="w-3 h-3" />
                  {secondsLeft > 0 ? `${secondsLeft}s` : 'Respond'}
                </span>
              </div>

              <div className="flex items-start justify-between gap-1.5">
                <h4 className="font-display text-sm font-bold text-[#0F2438] truncate min-w-0">
                  {job.storeName}
                </h4>
                <StatusBadge status={job.status} />
              </div>

              <p className="text-[11px] text-[#4B6882]">
                Pickup: {pickupKm.toFixed(1)} km • Drop: {dropKm.toFixed(1)} km
              </p>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto my-2 space-y-1.5 pr-0.5 text-xs">
              <div className="bg-[#F3F9FF] rounded-xl p-2 border border-[#BDDDF4]/70 space-y-0.5">
                <p className="text-[11px] font-bold text-[#0F2438] truncate">
                  To: {job.customerName}
                </p>
                <p className="text-[11px] text-[#4B6882] line-clamp-2">
                  {job.deliveryAddress}
                </p>
                <p className="text-[11px] text-[#0F2438] line-clamp-2">
                  {job.itemsSummary}
                </p>
              </div>

              {hasVoucher && (
                <div className="bg-amber-50 border border-amber-300 rounded-lg px-2 py-1.5 text-[10px] text-amber-950 flex items-center gap-1 font-semibold">
                  <Tag className="w-3 h-3 text-amber-700 shrink-0" />
                  <span>
                    Voucher Order — Claim{' '}
                    <strong>
                      {voucherDiscount > 0
                        ? formatPeso(voucherDiscount)
                        : 'DF'}
                    </strong>{' '}
                    from Admin
                  </span>
                </div>
              )}

              {merchantSubsidy > 0 && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1 text-[10px] text-emerald-900">
                  Promo Share from Store: <strong>{formatPeso(merchantSubsidy)}</strong>
                </div>
              )}

              {job.merchantFollowUpAt && (
                <div className="bg-[#E0F2FE] text-[#082F49] rounded-lg px-2 py-1 text-[10px] flex items-center gap-1">
                  <BellRing className="w-3 h-3 text-[#0284C7] shrink-0" />
                  <span className="truncate">
                    {job.merchantFollowUpNote || 'Ready for immediate pickup'}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#E6F3FD] space-y-1.5 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#4B6882] font-semibold">
                  Delivery Fee
                </span>
                <span className="font-display text-sm font-bold text-[#0284C7]">
                  {formatPeso(riderTotalFee)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onDeclineJobOffer(job)}
                  className="py-1.5 rounded-xl border border-[#BDDDF4] text-[11px] font-bold text-[#4B6882] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                >
                  Decline
                </button>
                <button
                  type="button"
                  disabled={
                    !isAccountApproved || !rider.online || blockedByOtherActive
                  }
                  onClick={() => onClaimJob(job)}
                  className="py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer truncate px-1.5"
                >
                  {!isAccountApproved
                    ? 'Locked'
                    : blockedByOtherActive
                    ? 'Finish Active'
                    : !rider.online
                    ? 'Go Online'
                    : job.status === OrderStatus.PLACED
                    ? 'Confirm Delivery'
                    : 'Accept Offer'}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RiderHistoryTab({
  completedTrips,
  isAccountApproved,
  onReportPranker,
}: {
  completedTrips: Order[];
  isAccountApproved: boolean;
  onReportPranker: (order: Order) => void;
}) {
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  if (completedTrips.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#4B6882] border border-[#BDDDF4]/70">
        {isAccountApproved
          ? 'Completed deliveries will appear here.'
          : 'Delivery history unlocks once Admin approves your account.'}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {completedTrips.map((trip) => {
        const riderEarned =
          trip.deliveryFee + (trip.merchantDeliverySubsidy ?? 0);
        return (
          <div
            key={trip.id}
            className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4]/70 shadow-xs space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="font-display text-sm font-bold text-[#0F2438]">
                  {trip.storeName}{' '}
                  {trip.deliveryMethod ? `• ${trip.deliveryMethod}` : ''}
                </h4>
                <p className="text-xs text-[#4B6882]">
                  Customer: {trip.customerName} • {trip.deliveryAddress}
                </p>
              </div>
              <span className="font-display text-base font-bold text-[#0EA5E9] shrink-0">
                +{formatPeso(riderEarned)}
              </span>
            </div>

            {trip.deliveryProofImage && (
              <button
                type="button"
                onClick={() => setPreviewImage(trip.deliveryProofImage ?? null)}
                className="w-full text-left bg-[#F3F9FF] hover:bg-[#E0F2FE] rounded-xl p-2 border border-[#BDDDF4]/70 flex items-center gap-3 cursor-pointer"
              >
                <img
                  src={trip.deliveryProofImage}
                  alt={`Proof for ${trip.customerName}`}
                  className="w-16 h-16 rounded-lg object-cover shrink-0 border border-[#BDDDF4]"
                />
                <div className="text-xs">
                  <p className="font-bold text-[#0284C7]">
                    Delivery Proof Photo Saved
                  </p>
                  <p className="text-[#4B6882]">Tap to view full proof picture</p>
                </div>
              </button>
            )}

            <button
              type="button"
              disabled={!isAccountApproved}
              onClick={() => onReportPranker(trip)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Report Customer
            </button>
          </div>
        );
      })}

      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="bg-white rounded-2xl p-2 max-w-lg w-full">
            <img
              src={previewImage}
              alt="Full delivery proof"
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
            <p className="text-center text-xs font-semibold text-[#4B6882] py-2">
              Tap anywhere to close
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function VehicleDetailsDialog({
  rider,
  barangays,
  onDismiss,
  onSave,
}: {
  rider: RiderProfile;
  barangays: DingalanBarangay[];
  onDismiss: () => void;
  onSave: (
    riderName: string,
    vehicleType: string,
    plateOrTag: string,
    barangay: string,
    baseLat: number,
    baseLng: number
  ) => void;
}) {
  const vehicles = ['Motorcycle', 'E-Bike', 'Bicycle'];
  const [name, setName] = useState(rider.riderName);
  const [vehicle, setVehicle] = useState(rider.vehicleType);
  const [plate, setPlate] = useState(rider.plateOrTag);
  const initialLat =
    rider.baseLat && rider.baseLat !== 0
      ? rider.baseLat
      : rider.currentLat || DingalanGeo.CENTER_LAT;
  const initialLng =
    rider.baseLng && rider.baseLng !== 0
      ? rider.baseLng
      : rider.currentLng || DingalanGeo.CENTER_LNG;
  const [baseLat, setBaseLat] = useState(initialLat);
  const [baseLng, setBaseLng] = useState(initialLng);
  const [barangay, setBarangay] = useState(rider.barangay);
  const [insideDingalan, setInsideDingalan] = useState(
    DingalanGeo.isInsideDingalan(initialLat, initialLng)
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-5 shadow-xl space-y-3 max-h-[90vh] overflow-y-auto">
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Rider Vehicle &amp; Base Pin Location
        </h3>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Rider Display Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {vehicles.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVehicle(v)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                vehicle === v
                  ? 'bg-[#0284C7] text-white border-[#0284C7]'
                  : 'bg-[#F3F9FF] text-[#4B6882] border-[#BDDDF4]'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Plate Number or Bike Tag
          </label>
          <input
            type="text"
            value={plate}
            onChange={(e) => setPlate(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
          />
        </div>

        <DingalanMapPinPicker
          barangays={barangays}
          pinnedLat={baseLat}
          pinnedLng={baseLng}
          pinLabel="Rider Base Location Pin"
          onPinChanged={(lat, lng, nearestBrgy, inside) => {
            setBaseLat(lat);
            setBaseLng(lng);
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
              name.trim().length < 2 ||
              !plate.trim() ||
              barangay.trim().length < 2 ||
              !insideDingalan
            }
            onClick={() =>
              onSave(name, vehicle, plate, barangay, baseLat, baseLng)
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
