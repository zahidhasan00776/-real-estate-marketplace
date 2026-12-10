import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { listingService } from '../../services/listingService';
import { useNotification } from '../../context/NotificationContext';
import { PropertyForm } from '../../components/property/PropertyForm';
import { DetailSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorBanner } from '../../components/common/ErrorBanner';

export function OwnerEditPropertyPage() {
  const { id } = useParams();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadListing = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listingService.getById(id);
      setListing(res.data?.listing || null);
    } catch (err) {
      setError(err.message || 'Unable to load listing for editing.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadListing();
  }, [loadListing]);

  const handleUpdate = async (payload) => {
    setSubmitting(true);
    setError('');
    try {
      await listingService.update(id, payload);
      notify({
        type: 'success',
        title: 'Listing updated',
        message: 'Changes and version snapshot saved to MongoDB.',
      });
      navigate('/dashboard/owner/listings');
    } catch (err) {
      setError(err.message || 'Unable to update listing.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <DetailSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Edit Property</h1>
        <p className="mt-1 text-sm text-slate-500">
          Every update records a new listing version in MongoDB.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadListing} />}

      {listing && (
        <PropertyForm
          initialData={listing}
          onSubmit={handleUpdate}
          submitting={submitting}
          submitLabel="Save Property Changes"
        />
      )}
    </div>
  );
}
