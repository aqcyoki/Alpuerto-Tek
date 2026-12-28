import React, { useState } from 'react';
import {
  Ban,
  Hourglass,
  Star,
} from 'lucide-react';
import {
  ApprovalStatus,
  DashboardRole,
  DASHBOARD_ROLE_META,
  ORDER_STATUS_META,
  OrderStatus,
  Review,
  TICKET_STATUS_LABELS,
  TicketStatus,
} from '../types/pabili';

export function PendingApprovalBanner({
  approvalStatus,
  roleLabel,
  rejectionReason = '',
}: {
  approvalStatus: ApprovalStatus;
  roleLabel: string;
  rejectionReason?: string;
}) {
  if (approvalStatus === ApprovalStatus.APPROVED) return null;
  const isRejected = approvalStatus === ApprovalStatus.REJECTED;
  return (
    <div
      className={`w-full rounded-2xl p-3.5 flex items-center gap-3 ${
        isRejected
          ? 'bg-red-50 text-red-900 border border-red-200'
          : 'bg-[#E0F2FE] text-[#082F49] border border-[#BDDDF4]'
      }`}
    >
      {isRejected ? (
        <Ban className="w-6 h-6 text-red-600 shrink-0" />
      ) : (
        <Hourglass className="w-6 h-6 text-[#0284C7] shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">
          {isRejected
            ? `Registration Declined (${roleLabel})`
            : `Waiting for Admin Approval (${roleLabel})`}
        </p>
        <p className="text-xs opacity-90 mt-0.5">
          {isRejected
            ? `Reason: ${rejectionReason || 'Please contact Admin via Support.'}. Processes remain locked.`
            : `Nakapasok ka na sa ${roleLabel} dashboard, pero naka-lock muna ang mga process hanggang ma-approve ni Admin ang registration mo.`}
        </p>
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const styles: Record<OrderStatus, string> = {
    [OrderStatus.PLACED]: 'bg-[#E0F2FE] text-[#082F49]',
    [OrderStatus.ACCEPTED_CALL_PENDING]: 'bg-amber-100 text-amber-900',
    [OrderStatus.PREPARING]: 'bg-[#DBEAFE] text-[#1E3A8A]',
    [OrderStatus.READY_FOR_PICKUP]: 'bg-[#2563EB] text-white',
    [OrderStatus.PICKED_UP]: 'bg-[#D9EEFC] text-[#0C3654]',
    [OrderStatus.ON_THE_WAY]: 'bg-[#D9EEFC] text-[#0C3654]',
    [OrderStatus.DELIVERED]: 'bg-[#0EA5E9] text-white',
    [OrderStatus.CANCELLED]: 'bg-red-100 text-red-800',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${styles[status]}`}
    >
      {ORDER_STATUS_META[status].label}
    </span>
  );
}

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const styles: Record<TicketStatus, string> = {
    [TicketStatus.OPEN]: 'bg-red-100 text-red-800',
    [TicketStatus.IN_PROGRESS]: 'bg-[#DBEAFE] text-[#1E3A8A]',
    [TicketStatus.RESOLVED]: 'bg-[#D9EEFC] text-[#0C3654]',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${styles[status]}`}
    >
      {TICKET_STATUS_LABELS[status]}
    </span>
  );
}

export function KpiCard({
  title,
  value,
  icon,
  accentClass = 'bg-[#0284C7]/15 text-[#0284C7]',
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  accentClass?: string;
}) {
  return (
    <div className="bg-white rounded-[18px] p-3.5 border border-[#BDDDF4]/60 shadow-xs">
      <div
        className={`w-8.5 h-8.5 rounded-[10px] flex items-center justify-center ${accentClass}`}
      >
        {icon}
      </div>
      <div className="mt-2.5 font-display text-xl font-bold text-[#0F2438]">
        {value}
      </div>
      <div className="text-xs text-[#4B6882]">{title}</div>
    </div>
  );
}

export function ProductThumbnail({
  imageData,
  alt,
  className = 'w-16 h-16',
}: {
  imageData?: string;
  alt: string;
  className?: string;
}) {
  if (imageData && imageData.trim().length > 0) {
    return (
      <img
        src={imageData}
        alt={alt}
        className={`${className} rounded-[14px] object-contain bg-[#F3F9FF] shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${className} rounded-[14px] bg-[#E0F2FE] flex items-center justify-center shrink-0`}
    >
      <FastfoodFallbackIcon />
    </div>
  );
}

function FastfoodFallbackIcon() {
  return (
    <svg
      className="w-7 h-7 text-[#0284C7]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 11h18M5 11a7 7 0 0 1 14 0M4 15h16a1 1 0 0 1 0 2H4a1 1 0 0 1 0-2ZM6 17v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

export function DashboardBannerImage({
  imageData,
  fallbackSrc,
  alt,
  className = 'w-full h-full object-cover',
}: {
  imageData?: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
}) {
  const src = imageData && imageData.trim().length > 0 ? imageData : fallbackSrc;
  return <img src={src} alt={alt} className={className} />;
}

export function StarRatingSelector({
  rating,
  onRatingChanged,
  label,
}: {
  rating: number;
  onRatingChanged: (value: number) => void;
  label: string;
}) {
  return (
    <div>
      <p className="text-sm font-semibold text-[#0F2438] mb-1">{label}</p>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= rating;
          return (
            <button
              key={star}
              type="button"
              onClick={() => onRatingChanged(star)}
              className="p-1.5 rounded-lg hover:bg-[#E6F3FD] transition-colors cursor-pointer"
              aria-label={`${star} stars`}
            >
              <Star
                className={`w-7 h-7 ${
                  filled
                    ? 'fill-[#2563EB] text-[#2563EB]'
                    : 'text-[#BDDDF4]'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ReviewItemCard({ review }: { review: Review }) {
  const categories = review.categories?.filter(Boolean) ?? [];
  return (
    <div className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4]/60 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-[#0F2438]">
          {review.customerName}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2438]">
          <Star className="w-3.5 h-3.5 fill-[#2563EB] text-[#2563EB]" />
          Food {review.foodRating}/5 • Rider {review.riderRating}/5
        </span>
      </div>
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {categories.map((cat) => (
            <span
              key={cat}
              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E0F2FE] text-[#0284C7]"
            >
              {cat}
            </span>
          ))}
        </div>
      )}
      <p className="text-sm text-[#0F2438] mt-1">{review.comment}</p>
      {review.merchantReply && (
        <div className="mt-2 bg-[#E6F3FD] rounded-xl p-2.5 text-xs text-[#0F2438]">
          <span className="font-semibold">Store reply:</span> {review.merchantReply}
        </div>
      )}
    </div>
  );
}

export function ReportConductDialog({
  targetName,
  targetRole,
  orderId,
  onDismiss,
  onSubmit,
}: {
  targetName: string;
  targetRole: DashboardRole;
  orderId: string;
  onDismiss: () => void;
  onSubmit: (reason: string, details: string) => void;
}) {
  const reasonOptions =
    targetRole === DashboardRole.CUSTOMER
      ? ['PRANK_ORDER', 'FAKE_ADDRESS', 'NO_SHOW', 'HARASSMENT']
      : targetRole === DashboardRole.RIDER
      ? ['NO_SHOW', 'RUDE_OR_SCAM', 'MISSING_ORDER', 'HARASSMENT']
      : targetRole === DashboardRole.MERCHANT
      ? ['FAKE_STORE_OR_SCAM', 'WRONG_OR_MISSING_ITEMS', 'RUDE_CONDUCT']
      : ['MISCONDUCT'];

  const [selectedReason, setSelectedReason] = useState(reasonOptions[0]);
  const [details, setDetails] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Report {DASHBOARD_ROLE_META[targetRole].label}: {targetName}
        </h3>
        <p className="text-xs text-red-600">
          If Admin approves this report, {targetName}&apos;s email and cellphone number will be banned in Pabili Po.
        </p>
        <div>
          <p className="text-xs font-bold text-[#0F2438] mb-1.5">Reason</p>
          <div className="flex flex-wrap gap-1.5">
            {reasonOptions.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => setSelectedReason(reason)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  selectedReason === reason
                    ? 'bg-[#0284C7] text-white border-[#0284C7]'
                    : 'bg-[#F3F9FF] text-[#4B6882] border-[#BDDDF4]'
                }`}
              >
                {reason.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Describe what happened (Order #{orderId.slice(-6)})
          </label>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={3}
            placeholder="Share details for Town Admin review..."
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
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
            disabled={details.trim().length < 3}
            onClick={() => onSubmit(selectedReason, details)}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-red-600 text-white disabled:opacity-40 cursor-pointer"
          >
            Submit Report to Admin
          </button>
        </div>
      </div>
    </div>
  );
}
