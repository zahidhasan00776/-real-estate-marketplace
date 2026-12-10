import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/StatusBadge';

export function InquiryThreadModal({ inquiry, isOpen, onClose, onSendReply, sending }) {
  const [replyText, setReplyText] = useState('');

  if (!inquiry) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    await onSendReply(inquiry._id, replyText.trim());
    setReplyText('');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={inquiry.subject || 'Inquiry Conversation'}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3.5 text-sm">
          <div>
            <p className="font-bold text-slate-900">
              {inquiry.listing?.title || 'Property Listing'}
            </p>
            <p className="text-xs text-slate-500">
              {inquiry.listing?.location?.city || ''}
              {inquiry.preferredVisitDate
                ? ` • Preferred visit: ${new Date(inquiry.preferredVisitDate).toLocaleDateString()}`
                : ''}
            </p>
          </div>
          <StatusBadge status={inquiry.status} />
        </div>

        <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
          {(inquiry.messages || []).map((msg) => (
            <div key={msg._id} className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-900">
                  {msg.sender?.name || 'User'}{' '}
                  <span className="capitalize text-slate-400">({msg.sender?.role || 'member'})</span>
                </span>
                <span>{new Date(msg.sentAt).toLocaleString()}</span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">{msg.body}</p>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-100 pt-4">
          <textarea
            rows={3}
            required
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Write a reply..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>{sending ? 'Sending...' : 'Send Reply'}</span>
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
