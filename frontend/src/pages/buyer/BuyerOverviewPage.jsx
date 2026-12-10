import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, BookmarkCheck, MessageSquare, ArrowRight, Compass } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { favouriteService } from '../../services/favouriteService';
import { savedSearchService } from '../../services/savedSearchService';
import { inquiryService } from '../../services/inquiryService';
import { StatCardSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PropertyCard } from '../../components/property/PropertyCard';

export function BuyerOverviewPage() {
  const { user } = useAuth();
  const [favourites, setFavourites] = useState([]);
  const [searches, setSearches] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [favRes, searchRes, inqRes] = await Promise.all([
        favouriteService.list(),
        savedSearchService.list(),
        inquiryService.listSent(),
      ]);
      setFavourites(favRes.data?.favourites || []);
      setSearches(searchRes.data?.savedSearches || []);
      setInquiries(inqRes.data?.inquiries || []);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your saved homes, search alerts, and property inquiries in one place.
          </p>
        </div>

        <Link
          to="/properties"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <Compass className="h-4 w-4" />
          <span>Browse Properties</span>
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <div className="grid gap-5 sm:grid-cols-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, idx) => <StatCardSkeleton key={idx} />)
        ) : (
          <>
            <Link
              to="/dashboard/buyer/favourites"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-300"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-600">Saved Favourites</span>
                <Heart className="h-5 w-5 text-rose-500" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{favourites.length}</p>
              <p className="mt-1 text-xs text-brand-600">View saved properties &rarr;</p>
            </Link>

            <Link
              to="/dashboard/buyer/saved-searches"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-300"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-600">Saved Searches</span>
                <BookmarkCheck className="h-5 w-5 text-brand-600" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{searches.length}</p>
              <p className="mt-1 text-xs text-brand-600">Manage search alerts &rarr;</p>
            </Link>

            <Link
              to="/dashboard/buyer/inquiries"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-300"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-600">Sent Inquiries</span>
                <MessageSquare className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{inquiries.length}</p>
              <p className="mt-1 text-xs text-brand-600">Check replies &rarr;</p>
            </Link>
          </>
        )}
      </div>

      {!loading && favourites.length > 0 && (
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Recently Saved Properties</h2>
            <Link
              to="/dashboard/buyer/favourites"
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600"
            >
              <span>See all</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-4 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {favourites.slice(0, 3).map((fav) => (
              <PropertyCard
                key={fav._id}
                listing={fav.listing}
                showFavouriteButton={false}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
