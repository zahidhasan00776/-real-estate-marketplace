import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BrainCircuit,
  Building2,
  CheckCircle2,
  Compass,
  Home,
  MapPin,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { listingService } from '../services/listingService';
import { favouriteService } from '../services/favouriteService';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { SearchForm } from '../components/property/SearchForm';
import { PropertyCard, formatPrice } from '../components/property/PropertyCard';
import { PropertyCardSkeleton } from '../components/common/LoadingSkeleton';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';

const CATEGORY_CARDS = [
  { slug: 'apartment', label: 'Apartments', icon: Building2 },
  { slug: 'house', label: 'Single-Family Houses', icon: Home },
  { slug: 'villa', label: 'Luxury Villas', icon: Sparkles },
  { slug: 'condo', label: 'Condominiums', icon: Building2 },
  { slug: 'townhouse', label: 'Townhouses', icon: Home },
  { slug: 'commercial', label: 'Commercial Spaces', icon: TrendingUp },
];

const WHY_CHOOSE_US = [
  {
    icon: BrainCircuit,
    title: 'AI Search & Indicative Estimates',
    description:
      'Semantic search helps surface relevant listings. Indicative price estimates depend on available listing data and are not certified valuations.',
  },
  {
    icon: Compass,
    title: 'Interactive Map Discovery',
    description:
      'Explore neighborhoods seamlessly using live Leaflet and OpenStreetMap pins with rich property previews.',
  },
  {
    icon: ShieldCheck,
    title: 'Admin Moderation & Listing Security',
    description:
      'Administrators review listings before approval, with owner-scoped access controls for listing management.',
  },
  {
    icon: CheckCircle2,
    title: 'Direct Buyer-Owner Messaging',
    description:
      'Send inquiries, schedule property visits, and track conversation threads directly from your dashboard.',
  },
];

export function HomePage() {
  const { isAuthenticated, user } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [featured, setFeatured] = useState([]);
  const [recent, setRecent] = useState([]);
  const [locations, setLocations] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({});
  const [favouriteIds, setFavouriteIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHomepageData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [featRes, recRes, locRes, catRes] = await Promise.all([
        listingService.getFeatured(3),
        listingService.getRecent(6),
        listingService.getPopularLocations(),
        listingService.getCategories(),
      ]);

      setFeatured(featRes.data?.listings || []);
      setRecent(recRes.data?.listings || []);
      setLocations(locRes.data?.locations || []);

      const countsMap = {};
      (catRes.data?.categories || []).forEach((c) => {
        countsMap[c.slug] = c.count;
      });
      setCategoryCounts(countsMap);
    } catch (err) {
      setError(err.message || 'Could not load marketplace listings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHomepageData();
  }, [loadHomepageData]);

  useEffect(() => {
    if (!isAuthenticated) {
      setFavouriteIds(new Set());
      return;
    }
    favouriteService
      .list()
      .then((res) => {
        const ids = new Set((res.data?.favourites || []).map((f) => f.listing?._id));
        setFavouriteIds(ids);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const handleHeroSearch = (values) => {
    const params = new URLSearchParams();
    Object.entries(values).forEach(([key, val]) => {
      if (val) params.set(key, val);
    });
    navigate(`/properties?${params.toString()}`);
  };

  const handleToggleFavourite = async (listingId, currentlyFav) => {
    if (!isAuthenticated) {
      notify({
        type: 'info',
        title: 'Sign in required',
        message: 'Please sign in to save properties to your favourites.',
      });
      navigate('/login');
      return;
    }

    try {
      if (currentlyFav) {
        await favouriteService.remove(listingId);
        setFavouriteIds((prev) => {
          const next = new Set(prev);
          next.delete(listingId);
          return next;
        });
        notify({ type: 'info', title: 'Removed', message: 'Removed from favourites.' });
      } else {
        await favouriteService.add(listingId);
        setFavouriteIds((prev) => new Set(prev).add(listingId));
        notify({ type: 'success', title: 'Saved', message: 'Property added to favourites.' });
      }
    } catch (err) {
      notify({ type: 'error', title: 'Action failed', message: err.message });
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 py-16 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-blue-100 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Real Estate Discovery
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Find a home that fits your life, backed by intelligent insights.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-blue-100 sm:text-lg">
              Browse verified properties for sale or rent, inspect neighborhoods on live maps, and
              connect directly with property owners and agents.
            </p>
          </div>

          <div className="mt-8 max-w-5xl">
            <SearchForm variant="hero" onSearch={handleHeroSearch} />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-16 px-4 py-14 sm:px-6 lg:px-8">
        {error && <ErrorBanner message={error} onRetry={loadHomepageData} />}

        {/* Featured Properties */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                Handpicked Showcase
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                Featured Properties
              </h2>
            </div>
            <Link
              to="/properties?featured=true"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
            >
              <span>View all featured</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, idx) => <PropertyCardSkeleton key={idx} />)
            ) : featured.length > 0 ? (
              featured.map((listing) => (
                <PropertyCard
                  key={listing._id}
                  listing={listing}
                  isFavourited={favouriteIds.has(listing._id)}
                  onToggleFavourite={handleToggleFavourite}
                />
              ))
            ) : (
              <div className="md:col-span-2 lg:col-span-3">
                <EmptyState
                  icon={Building2}
                  title="No published properties yet"
                  description="Property owners can sign in and publish listings to showcase them here."
                  action={
                    <Link
                      to={user?.role === 'owner' ? '/dashboard/owner/listings/new' : '/register'}
                      className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
                    >
                      List a Property
                    </Link>
                  }
                />
              </div>
            )}
          </div>
        </section>

        {/* Property Categories */}
        <section>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Explore by Type
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Property Categories
            </h2>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
            {CATEGORY_CARDS.map(({ slug, label, icon: Icon }) => (
              <Link
                key={slug}
                to={`/properties?category=${slug}`}
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900">{label}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {categoryCounts[slug] ?? 0} approved
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Recently Added Properties */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                Fresh on the Market
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                Recently Added Properties
              </h2>
            </div>
            <Link
              to="/properties"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
            >
              <span>Browse all properties</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, idx) => <PropertyCardSkeleton key={idx} />)
            ) : recent.length > 0 ? (
              recent.map((listing) => (
                <PropertyCard
                  key={listing._id}
                  listing={listing}
                  isFavourited={favouriteIds.has(listing._id)}
                  onToggleFavourite={handleToggleFavourite}
                />
              ))
            ) : (
              <div className="md:col-span-2 lg:col-span-3">
                <EmptyState
                  icon={Home}
                  title="Recently added listings will appear here"
                  description="Once listings are published and approved, the latest homes appear automatically."
                />
              </div>
            )}
          </div>
        </section>

        {/* Popular Locations */}
        <section>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Top Markets
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Popular Locations
            </h2>
          </div>

          {locations.length > 0 ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {locations.map((loc) => (
                <Link
                  key={loc.city}
                  to={`/properties?city=${encodeURIComponent(loc.city)}`}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {loc.count} {loc.count === 1 ? 'listing' : 'listings'}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{loc.city}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Avg. {formatPrice({ amount: loc.avgPrice, currency: 'BDT' })}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState
                icon={MapPin}
                title="Location insights populate as listings grow"
                description="Cities with active published listings are aggregated live from MongoDB."
              />
            </div>
          )}
        </section>

        {/* Why Choose Us */}
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Why Choose EstateAI
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Built for clarity, speed, and trust
            </h2>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_CHOOSE_US.map(({ icon: Icon, title, description }) => (
              <div key={title} className="rounded-2xl bg-slate-50 p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-900 text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Call to Action */}
        <section className="rounded-3xl bg-gradient-to-r from-brand-900 to-brand-700 p-8 text-white shadow-lg sm:p-12">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-extrabold sm:text-3xl">
                Ready to buy, rent, or showcase your property?
              </h2>
              <p className="mt-2 text-sm text-blue-100 sm:text-base">
                Create an account in seconds to save favourites, configure search alerts, or publish
                verified listings.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/properties"
                className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-brand-900 transition hover:bg-blue-50"
              >
                Explore Properties
              </Link>
              <Link
                to={isAuthenticated ? '/dashboard/owner/listings/new' : '/register'}
                className="rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
              >
                {isAuthenticated ? 'Add a Listing' : 'Create Free Account'}
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
