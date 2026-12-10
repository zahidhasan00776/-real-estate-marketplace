import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { inquiryService } from '../../services/inquiryService';
import { useNotification } from '../../context/NotificationContext';
import { StatusBadge } from '../../components/common/StatusBadge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { InquiryThreadModal } from '../../components/common/InquiryThreadModal';

export function BuyerInquiriesPage() {
  const { notify } = useNotification();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedInquiry, setSelectedInquiry] = useState(null);
  const [sending, setSending] = useState(false);

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await inquiryService.listSent();
      setInquiries(res.data?.inquiries || []);
    } catch (err) {
      setError(err.message || 'Unable to load inquiries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  const handleSendReply = async (id, message) => {
    setSending(true);
    try {
      const res = await inquiryService.reply(id, message);
      const updated = res.data.inquiry;
      setInquiries((prev) => prev.map((item) => (item._id === id ? updated : item)));
      setSelectedInquiry(updated);
      notify({ type: 'success', title: 'Reply sent' });
    } catch (err) {
      notify({ type: 'error', title: 'Reply failed', message: err.message });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Inquiries</h1>
        <p className="mt-1 text-sm text-slate-500">
          Follow up with property owners and agents on properties you contacted.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadInquiries} />}

      {loading ? (
        <TableSkeleton rows={4} />
      ) : inquiries.length > 0 ? (
        <div className="space-y-3">
          {inquiries.map((inq) => {
            const lastMsg = inq.messages?.[inq.messages.length - 1];
            return (
              <div
                key={inq._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-bold text-slate-900">
                      {inq.listing?.title || 'Property Listing'}
                    </h2>
                    <StatusBadge status={inq.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Owner: {inq.recipient?.name || 'Property Owner'} &bull;{' '}
                    {inq.messages?.length || 1} message(s)
                  </p>
                  {lastMsg && (
                    <p className="mt-2 truncate text-sm text-slate-600">{lastMsg.body}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedInquiry(inq)}
                    className="rounded-xl bg-brand-900 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
                  >
                    Open Thread
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={MessageSquare}
          title="No inquiries sent yet"
          description="Open any property listing and send an inquiry to start a conversation."
          action={
            <Link
              to="/properties"
              className="rounded-xl bg-brand-900 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Browse Properties
            </Link>
          }
        />
      )}

      <InquiryThreadModal
        inquiry={selectedInquiry}
        isOpen={Boolean(selectedInquiry)}
        onClose={() => setSelectedInquiry(null)}
        onSendReply={handleSendReply}
        sending={sending}
      />
    </div>
  );
}
