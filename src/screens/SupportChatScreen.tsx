import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Headset, Plus, Send } from 'lucide-react';
import { TicketStatusBadge } from '../components/CommonComponents';
import {
  DashboardRole,
  SupportMessage,
  SupportTicket,
  TicketStatus,
} from '../types/pabili';

export function SupportTicketsHub({
  tickets,
  isAdminMode,
  onCreateTicket,
  onOpenTicket,
}: {
  tickets: SupportTicket[];
  isAdminMode: boolean;
  onCreateTicket: (category: string, subject: string, initialMessage: string) => void;
  onOpenTicket: (ticket: SupportTicket) => void;
}) {
  const [showNewTicketDialog, setShowNewTicketDialog] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0F2438]">
            {isAdminMode ? 'Tech Support Ticket Inbox' : 'Technical Support Chat'}
          </h3>
          <p className="text-xs text-[#4B6882]">
            {isAdminMode
              ? 'Reply live to customers, merchants, and riders'
              : 'Create a ticket and chat directly with town tech support'}
          </p>
        </div>
        {!isAdminMode && (
          <button
            type="button"
            onClick={() => setShowNewTicketDialog(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Ticket
          </button>
        )}
      </div>

      {tickets.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center border border-[#BDDDF4]/70">
          <Headset className="w-11 h-11 text-[#0284C7] mx-auto mb-2" />
          <p className="text-sm font-bold text-[#0F2438]">No support tickets yet</p>
          <p className="text-xs text-[#4B6882] mt-1">
            Need help with an order, rider GPS, or store menu? Tap New Ticket!
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {tickets.map((ticket) => (
            <button
              key={ticket.id}
              type="button"
              onClick={() => onOpenTicket(ticket)}
              className="w-full text-left bg-white hover:bg-[#F3F9FF] rounded-[18px] p-4 border border-[#BDDDF4]/70 shadow-xs transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#0F2438] truncate">
                  {ticket.subject}
                </span>
                <TicketStatusBadge status={ticket.status} />
              </div>
              <p className="text-xs font-semibold text-[#0284C7] mt-1">
                {ticket.category} • {ticket.userName} ({ticket.userRole})
              </p>
              <p className="text-xs text-[#4B6882] mt-1 line-clamp-2">
                {ticket.lastMessage}
              </p>
            </button>
          ))}
        </div>
      )}

      {showNewTicketDialog && (
        <NewTicketDialog
          onDismiss={() => setShowNewTicketDialog(false)}
          onCreate={(cat, subj, msg) => {
            onCreateTicket(cat, subj, msg);
            setShowNewTicketDialog(false);
          }}
        />
      )}
    </div>
  );
}

export function TicketChatboxOverlay({
  ticket,
  messages,
  currentUserId,
  isAdminMode,
  onBack,
  onSendMessage,
  onUpdateStatusAdmin,
}: {
  ticket: SupportTicket;
  messages: SupportMessage[];
  currentUserId: string;
  isAdminMode: boolean;
  onBack: () => void;
  onSendMessage: (text: string) => void;
  onUpdateStatusAdmin: (status: TicketStatus) => void;
}) {
  const [messageText, setMessageText] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setMessageText('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F3F9FF] flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-[#BDDDF4] px-4 py-3 shadow-xs">
        <div className="max-w-3xl mx-auto space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl hover:bg-[#E6F3FD] text-[#0F2438] cursor-pointer"
              aria-label="Close chat"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-bold text-[#0F2438] truncate">
                {ticket.subject}
              </h3>
              <p className="text-xs text-[#4B6882]">
                {ticket.category} • {ticket.userName} ({ticket.userRole})
              </p>
            </div>
            <TicketStatusBadge status={ticket.status} />
          </div>

          {isAdminMode && (
            <div className="flex gap-2 pl-10">
              <button
                type="button"
                onClick={() => onUpdateStatusAdmin(TicketStatus.IN_PROGRESS)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  ticket.status === TicketStatus.IN_PROGRESS
                    ? 'bg-[#0284C7] text-white border-[#0284C7]'
                    : 'bg-white text-[#4B6882] border-[#BDDDF4]'
                }`}
              >
                In Progress
              </button>
              <button
                type="button"
                onClick={() => onUpdateStatusAdmin(TicketStatus.RESOLVED)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                  ticket.status === TicketStatus.RESOLVED
                    ? 'bg-[#0EA5E9] text-white border-[#0EA5E9]'
                    : 'bg-white text-[#4B6882] border-[#BDDDF4]'
                }`}
              >
                Mark Resolved
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-3xl mx-auto space-y-2.5">
          {messages.map((msg) => {
            const isMine =
              msg.senderId === currentUserId &&
              ((isAdminMode && msg.senderRole === DashboardRole.ADMIN) ||
                (!isAdminMode && msg.senderRole !== DashboardRole.ADMIN));
            const bubbleBg = isMine
              ? 'bg-[#E0F2FE] text-[#082F49]'
              : msg.senderRole === DashboardRole.ADMIN
              ? 'bg-[#D9EEFC] text-[#0C3654]'
              : 'bg-white text-[#0F2438] border border-[#BDDDF4]/70';

            return (
              <div
                key={msg.id}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[80%] sm:max-w-[340px] rounded-2xl p-3 shadow-xs ${bubbleBg}`}>
                  <p className="text-[11px] font-bold text-[#0284C7]">
                    {msg.senderName} • {msg.senderRole}
                  </p>
                  <p className="text-sm mt-0.5 whitespace-pre-wrap">{msg.text}</p>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="bg-white border-t border-[#BDDDF4] px-4 py-3"
      >
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <input
            type="text"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 rounded-full border border-[#BDDDF4] px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
          <button
            type="submit"
            disabled={!messageText.trim()}
            className="w-11 h-11 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
            aria-label="Send message"
          >
            <Send className="w-4.5 h-4.5" />
          </button>
        </div>
      </form>
    </div>
  );
}

function NewTicketDialog({
  onDismiss,
  onCreate,
}: {
  onDismiss: () => void;
  onCreate: (category: string, subject: string, message: string) => void;
}) {
  const categories = ['Order Issue', 'Rider Tracking', 'Store & Menu', 'App Bug', 'Payouts'];
  const [selectedCategory, setSelectedCategory] = useState(categories[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
        <h3 className="font-display text-lg font-bold text-[#0F2438]">
          Open Tech Support Ticket
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#0284C7] text-white border-[#0284C7]'
                  : 'bg-[#F3F9FF] text-[#4B6882] border-[#BDDDF4]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Subject (e.g., Delayed rider GPS)
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#4B6882] mb-1">
            Describe the issue...
          </label>
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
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
            disabled={subject.trim().length < 2 || !message.trim()}
            onClick={() => onCreate(selectedCategory, subject, message)}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-[#0284C7] text-white disabled:opacity-40 cursor-pointer"
          >
            Submit Ticket
          </button>
        </div>
      </div>
    </div>
  );
}
