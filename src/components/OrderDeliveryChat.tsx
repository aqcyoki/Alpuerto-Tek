import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  doc,
  writeBatch,
} from 'firebase/firestore';
import { MessageCircle, Send, X } from 'lucide-react';
import { db, tsToMs } from '../firebase';

export interface DeliveryChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'RIDER' | 'CUSTOMER';
  text: string;
  createdAt: number;
}

const MAX_MESSAGES_PER_SIDE = 5;

const RIDER_SLOTS = ['r1', 'r2', 'r3', 'r4', 'r5'] as const;
const CUSTOMER_SLOTS = ['c1', 'c2', 'c3', 'c4', 'c5'] as const;

/**
 * Deletes all ephemeral delivery chat messages for a finished or cancelled order.
 * Safe to call best-effort; Firestore rules also block reads once the order ends.
 */
export async function purgeOrderDeliveryChat(orderId: string): Promise<void> {
  if (!orderId) return;
  try {
    const snap = await getDocs(
      query(collection(db, 'orders', orderId, 'deliveryChat'), limit(12))
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (err) {
    console.warn('Delivery chat cleanup skipped:', err);
  }
}

export function OrderDeliveryChatModal({
  orderId,
  counterpartName,
  currentUserId,
  currentUserName,
  senderRole,
  onClose,
}: {
  orderId: string;
  counterpartName: string;
  currentUserId: string;
  currentUserName: string;
  senderRole: 'RIDER' | 'CUSTOMER';
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<DeliveryChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'orders', orderId, 'deliveryChat'),
      orderBy('createdAt', 'asc'),
      limit(10)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || ''),
            senderRole: (data.senderRole === 'RIDER' ? 'RIDER' : 'CUSTOMER') as
              | 'RIDER'
              | 'CUSTOMER',
            text: String(data.text || ''),
            createdAt: tsToMs(data.createdAt),
          };
        });
        setMessages(list);
      },
      () => {
        setErrorMsg('Chat closed.');
      }
    );
    return () => unsub();
  }, [orderId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const mySlots = senderRole === 'RIDER' ? RIDER_SLOTS : CUSTOMER_SLOTS;
  const usedIds = new Set(messages.map((m) => m.id));
  const nextSlotId = mySlots.find((s) => !usedIds.has(s)) ?? null;
  const mySentCount = messages.filter((m) => m.senderRole === senderRole).length;
  const remaining = Math.max(0, MAX_MESSAGES_PER_SIDE - mySentCount);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim().slice(0, 300);
    if (!text || !nextSlotId || sending) return;
    setSending(true);
    setErrorMsg('');
    try {
      await setDoc(doc(db, 'orders', orderId, 'deliveryChat', nextSlotId), {
        id: nextSlotId,
        senderId: currentUserId,
        senderName: (currentUserName.trim() || senderRole).slice(0, 120),
        senderRole,
        text,
        createdAt: serverTimestamp(),
      });
      setDraft('');
    } catch {
      setErrorMsg('Could not send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md max-h-[80vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#BDDDF4]/70 flex items-center justify-between gap-2 bg-[#F3F9FF]">
          <div className="flex items-center gap-2 min-w-0">
            <MessageCircle className="w-4.5 h-4.5 text-[#0284C7] shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#0F2438] truncate">
                {counterpartName}
              </p>
              <p className="text-[11px] text-[#4B6882]">
                {remaining > 0
                  ? `${remaining}/${MAX_MESSAGES_PER_SIDE} chats left • clears after delivery`
                  : '5/5 limit reached'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-[#E0F2FE] text-[#4B6882] cursor-pointer"
            aria-label="Close chat"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2 min-h-[200px] bg-white">
          {messages.length === 0 ? (
            <p className="text-xs text-[#4B6882] text-center py-8">
              Send a quick message about the delivery.
            </p>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderRole === senderRole;
              return (
                <div
                  key={msg.id}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      isMine
                        ? 'bg-[#0284C7] text-white rounded-br-sm'
                        : 'bg-[#E6F3FD] text-[#0F2438] rounded-bl-sm'
                    }`}
                  >
                    <p className="break-words">{msg.text}</p>
                    {msg.createdAt > 0 && (
                      <p
                        className={`text-[9px] mt-1 ${
                          isMine ? 'text-[#E0F2FE]' : 'text-[#4B6882]'
                        }`}
                      >
                        {new Date(msg.createdAt).toLocaleTimeString('en-PH', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {errorMsg && (
          <p className="px-4 py-1.5 text-[11px] font-semibold text-red-600 bg-red-50 border-t border-red-100">
            {errorMsg}
          </p>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="p-3 border-t border-[#BDDDF4]/70 bg-[#F8FBFF] flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={300}
            disabled={!nextSlotId || sending}
            placeholder={
              nextSlotId ? 'Type message...' : '5/5 chat limit reached'
            }
            className="flex-1 rounded-xl border border-[#BDDDF4] bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#0284C7] disabled:bg-slate-100 disabled:text-slate-400"
          />
          <button
            type="submit"
            disabled={!draft.trim() || !nextSlotId || sending}
            className="p-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white disabled:opacity-40 cursor-pointer shrink-0"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
