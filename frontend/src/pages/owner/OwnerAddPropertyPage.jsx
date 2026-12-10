import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listingService } from '../../services/listingService';
import { useNotification } from '../../context/NotificationContext';
import { PropertyForm } from '../../components/property/PropertyForm';
import { ErrorBanner } from '../../components/common/ErrorBanner';

export function OwnerAddPropertyPage() {
  const { notify } = useNotification();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (payload) => {
    setSubmitting(true);
    setError('');
    try {
      await listingService.create(payload);
      notify({
        type: 'success',
        title: 'Property created',
        message: 'Your listing has been saved to MongoDB.',
      });
      navigate('/dashboard/owner/listings');
    } catch (err) {
      setError(err.message || 'Unable to create listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Add New Property</h1>
        <p className="mt-1 text-sm text-slate-500">
          Provide property details, pricing, amenities, and map coordinates.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <PropertyForm
        onSubmit={handleCreate}
        submitting={submitting}
        submitLabel="Create Property Listing"
      />
    </div>
  );
}
