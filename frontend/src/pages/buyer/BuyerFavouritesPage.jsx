import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { favouriteService } from '../../services/favouriteService';
import { useNotification } from '../../context/NotificationContext';
import { PropertyCard } from '../../components/property/PropertyCard';
import { PropertyCardSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';

export function BuyerFavouritesPage() {
  const { notify } = useNotification();
  const [favourites, setFavourites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFavourites = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await favouriteService.list();
      setFavourites(res.data?.favourites || []);
    } catch (err) {
      setError(err.message || 'Unable to load saved favourites.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFavourites();
  }, [loadFavourites]);

  const handleRemove = async (listingId) => {
    try {
      await favouriteService.remove(listingId);
      setFavourites((prev) => prev.filter((item) => item.listing?._id !== listingId));
      notify({ type: 'info', title: 'Removed', message: 'Property removed from favourites.' });
    } catch (err) {
      notify({ type: 'error', title: 'Remove failed', message: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Favourite Properties</h1>
        <p className="mt-1 text-sm text-slate-500">
          Properties you saved while browsing the marketplace.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadFavourites} />}

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <PropertyCardSkeleton key={idx} />
          ))}
        </div>
      ) : favourites.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {favourites.map((fav) => (
            <PropertyCard
              key={fav._id}
              listing={fav.listing}
              isFavourited
              onToggleFavourite={() => handleRemove(fav.listing._id)}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Heart}
          title="No favourite properties yet"
          description="Click the heart icon on any property card to bookmark homes here."
          action={
            <Link
              to="/properties"
              className="rounded-xl bg-brand-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
            >
              Browse Properties
            </Link>
          }
        />
      )}
    </div>
  );
}
