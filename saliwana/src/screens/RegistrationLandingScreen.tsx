import { useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Headset,
  Hourglass,
  MapPin,
  UserPlus,
} from 'lucide-react';
import {
  ApprovalStatus,
  APPROVAL_STATUS_LABELS,
  BanRecord,
  SupportTicket,
  UserProfile,
} from '../types/pabili';
import { SupportTicketsHub } from './SupportChatScreen';

export function UnregisteredAccountNoticeScreen({
  displayName,
  email,
  onBackToLandingRegister,
}: {
  displayName: string;
  email: string;
  onBackToLandingRegister: () => void;
}) {
  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#F3F9FF] flex items-center justify-center p-5">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-sm border border-[#BDDDF4]/70 flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-full bg-[#E0F2FE] flex items-center justify-center mb-3.5">
          <UserPlus className="w-8 h-8 text-[#0284C7]" />
        </div>
        <h2 className="font-display text-xl font-bold text-[#0F2438]">
          Hindi Pa Registered ang Account
        </h2>
        <p className="text-sm text-[#4B6882] mt-2">
          Ang Gmail na {email || displayName} ay wala pang naka-save na registration. Bumalik sa Landing Page (Register tab) para pumili ng role at mag-register nang isang beses.
        </p>
        <button
          type="button"
          onClick={onBackToLandingRegister}
          className="mt-5 w-full h-12 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4.5 h-4.5" />
          Back to Landing Page to Register
        </button>
      </div>
    </div>
  );
}

export function ApprovalGateStatusScreen({
  profile,
  banRecord,
  tickets,
  onCreateTicket,
  onOpenTicket,
  onSignOut,
}: {
  profile: UserProfile;
  banRecord: BanRecord | null;
  tickets: SupportTicket[];
  onCreateTicket: (category: string, subject: string, initialMessage: string) => void;
  onOpenTicket: (ticket: SupportTicket) => void;
  onSignOut: () => void;
}) {
  const status = banRecord ? ApprovalStatus.BANNED : profile.approvalStatus;
  const [showSupport, setShowSupport] = useState(false);

  if (showSupport) {
    return (
      <div className="max-w-3xl mx-auto p-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowSupport(false)}
          className="px-4 py-2 rounded-xl border border-[#BDDDF4] bg-white text-sm font-semibold text-[#0284C7] hover:bg-[#E0F2FE] cursor-pointer"
        >
          ← Back to Account Status
        </button>
        <SupportTicketsHub
          tickets={tickets}
          isAdminMode={false}
          onCreateTicket={onCreateTicket}
          onOpenTicket={onOpenTicket}
        />
      </div>
    );
  }

  const isBanned = status === ApprovalStatus.BANNED;
  const isRejected = status === ApprovalStatus.REJECTED;
  const isDanger = isBanned || isRejected;

  const title =
    status === ApprovalStatus.BANNED
      ? 'Account Banned in Pabili Po'
      : status === ApprovalStatus.REJECTED
      ? 'Registration Declined'
      : 'Waiting for Admin Approval';

  const body =
    status === ApprovalStatus.BANNED
      ? `Your email and cellphone number have been permanently banned following an Admin-approved misconduct/pranker report.\n\nReason: ${
          banRecord?.reason || profile.rejectionOrBanReason || 'Verified violation of Pabili Po rules.'
        }`
      : status === ApprovalStatus.REJECTED
      ? `Your ${profile.registeredRole} registration was declined by the Dingalan Town Admin.\n\nReason: ${
          profile.rejectionOrBanReason || 'Please contact support or sign out to re-register from the landing page.'
        }`
      : `Salamat sa pag-register bilang ${profile.registeredRole}! Naghihintay na lang ito ng approval ng Admin. Pagka-approve, diretso nang bubukas ang ${profile.registeredRole} dashboard mo.`;

  return (
    <div className="max-w-lg mx-auto p-5">
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#BDDDF4]/70 flex flex-col items-center text-center">
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center mb-3.5 ${
            isDanger ? 'bg-red-100' : 'bg-[#E0F2FE]'
          }`}
        >
          {isDanger ? (
            <Ban className="w-8.5 h-8.5 text-red-600" />
          ) : (
            <Hourglass className="w-8.5 h-8.5 text-[#0284C7]" />
          )}
        </div>

        <h2
          className={`font-display text-xl font-bold ${
            isDanger ? 'text-red-700' : 'text-[#0F2438]'
          }`}
        >
          {title}
        </h2>
        <p className="text-sm text-[#4B6882] mt-2 whitespace-pre-line">{body}</p>

        <div className="w-full mt-4 bg-[#E6F3FD] rounded-2xl p-3.5 text-left space-y-1 text-xs text-[#0F2438]">
          <p className="font-bold text-sm">
            Role: {profile.registeredRole} ({APPROVAL_STATUS_LABELS[status]})
          </p>
          <p>Name: {profile.displayName}</p>
          <p>Email: {profile.email}</p>
          <p>Cellphone: {profile.phone}</p>
          {profile.fullAddress && <p>Address: {profile.fullAddress}</p>}
          {profile.insideDingalan && (
            <p className="inline-flex items-center gap-1 text-[#0284C7] font-semibold pt-0.5">
              <MapPin className="w-3.5 h-3.5" />
              Dingalan Pin: {profile.pinLat.toFixed(4)}, {profile.pinLng.toFixed(4)} ({profile.barangay})
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowSupport(true)}
          className="mt-4 w-full h-11 rounded-xl border border-[#BDDDF4] bg-white hover:bg-[#E0F2FE] text-sm font-semibold text-[#0284C7] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Headset className="w-4 h-4" />
          Message Admin / Support Chatbox
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="mt-2 w-full h-11 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-sm font-semibold text-red-600 cursor-pointer"
        >
          Back to Landing Page / Sign Out
        </button>
      </div>
    </div>
  );
}
