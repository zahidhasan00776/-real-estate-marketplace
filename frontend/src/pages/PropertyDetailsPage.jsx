import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  Calendar,
  Car,
  Check,
  Heart,
  Layers,
  Mail,
  MapPin,
  Maximize2,
  Phone,
  Send,
} from 'lucide-react';
import { listingService } from '../services/listingService';
import { favouriteService } from '../services/favouriteService';
import { inquiryService } from '../services/inquiryService';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { PropertyCard, formatPrice } from '../components/property/PropertyCard';
import { MapPreview } from '../components/map/MapPreview';
import { DetailSkeleton } from '../components/common/LoadingSkeleton';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { StatusBadge } from '../components/common/StatusBadge';

export function PropertyDetailsPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [listing, setListing] = useState(null);
  const [similarListings, setSimilarListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isFavourited, setIsFavourited] = useState(false);
  const [priceEstimate, setPriceEstimate] = useState(null);
  const [estimatingPrice, setEstimatingPrice] = useState(false);
  const [priceEstimateError, setPriceEstimateError] = useState('');

  const [inquiryForm, setInquiryForm] = useState({
    subject: 'Property Viewing Request',
    message: '',
    preferredVisitDate: '',
  });
  const [sendingInquiry, setSendingInquiry] = useState(false);

  const loadListing = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [detailRes, similarRes] = await Promise.all([
        listingService.getById(id),
        listingService.getSimilar(id, 3).catch(() => ({ data: { listings: [] } })),
      ]);
      setListing(detailRes.data?.listing || null);
      setSimilarListings(similarRes.data?.listings || []);
    } catch (err) {
      setError(err.message || 'Unable to load property details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadListing();
  }, [loadListing]);

  useEffect(() => {
    if (!isAuthenticated || !id) return;
    favouriteService
      .list()
      .then((res) => {
        const found = (res.data?.favourites || []).some((f) => f.listing?._id === id);
        setIsFavourited(found);
      })
      .catch(() => {});
  }, [isAuthenticated, id]);

  const handleToggleFavourite = async () => {
    if (!isAuthenticated) {
      notify({ type: 'info', title: 'Sign in required', message: 'Please sign in first.' });
      navigate('/login');
      return;
    }
    try {
      if (isFavourited) {
        await favouriteService.remove(id);
        setIsFavourited(false);
        notify({ type: 'info', title: 'Removed', message: 'Removed from favourites.' });
      } else {
        await favouriteService.add(id);
        setIsFavourited(true);
        notify({ type: 'success', title: 'Saved', message: 'Added to your favourites.' });
      }
    } catch (err) {
      notify({ type: 'error', title: 'Error', message: err.message });
    }
  };

  const handlePriceEstimate = async () => {
    if (!isAuthenticated) {
      notify({ type: 'info', title: 'Sign in required', message: 'Sign in to view an indicative price range.' });
      navigate('/login');
      return;
    }
    setEstimatingPrice(true);
    setPriceEstimateError('');
    try {
      const response = await listingService.estimateListingPrice(listing._id);
      setPriceEstimate(response.data);
    } catch (err) {
      setPriceEstimateError(err.message || 'Price estimate is temporarily unavailable.');
    } finally {
      setEstimatingPrice(false);
    }
  };

  const handleSendInquiry = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      notify({ type: 'info', title: 'Sign in required', message: 'Sign in to contact the owner.' });
      navigate('/login');
      return;
    }

    setSendingInquiry(true);
    try {
      await inquiryService.create({
        listingId: listing._id,
        subject: inquiryForm.subject.trim(),
        message: inquiryForm.message.trim(),
        preferredVisitDate: inquiryForm.preferredVisitDate || undefined,
      });
      setInquiryForm({ subject: 'Property Viewing Request', message: '', preferredVisitDate: '' });
      notify({
        type: 'success',
        title: 'Inquiry sent',
        message: 'Track replies anytime in your Inquiries dashboard.',
      });
    } catch (err) {
      notify({ type: 'error', title: 'Failed to send inquiry', message: err.message });
    } finally {
      setSendingInquiry(false);
    }
  };

  if (loading) return <DetailSkeleton />;

  if (error || !listing) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <ErrorBanner message={error || 'Property not found'} onRetry={loadListing} />
        <Link
          to="/properties"
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to properties
        </Link>
      </div>
    );
  }

  const coords = listing.location?.geo?.coordinates;
  const hasCoords = Array.isArray(coords) && coords.length === 2;
  const isOwnListing = user?._id && (listing.owner?._id === user._id || listing.owner === user._id);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/properties"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Browse</span>
        </Link>

        <div className="flex items-center gap-3">
          <StatusBadge status={listing.status} />
          <button
            type="button"
            onClick={handleToggleFavourite}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition ${
              isFavourited
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavourited ? 'fill-current' : ''}`} />
            <span>{isFavourited ? 'Saved to Favourites' : 'Save Property'}</span>
          </button>
        </div>
      </div>

      {/* Media Header */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-sm">
        {listing.images?.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <img
              src={listing.images[0].url}
              alt={listing.title}
              className="h-80 w-full object-cover sm:h-[420px]"
            />
            {listing.images.length > 1 ? (
              <div className="grid grid-cols-2 gap-2">
                {listing.images.slice(1, 5).map((img, i) => (
                  <img
                    key={i}
                    src={img.url}
                    alt={img.caption || listing.title}
                    className="h-40 w-full object-cover sm:h-[206px]"
                  />
                ))}
              </div>
            ) : (
              <div className="hidden flex-col items-center justify-center bg-gradient-to-br from-brand-900 to-brand-700 p-8 text-white sm:flex">
                <Building2 className="h-12 w-12 opacity-80" />
                <p className="mt-3 text-sm font-semibold capitalize">
                  {listing.propertyCategorySlug} &bull; For {listing.listingType}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex h-72 flex-col items-center justify-center bg-gradient-to-br from-brand-900 to-brand-700 text-white">
            <Building2 className="h-14 w-14 opacity-80" />
            <p className="mt-3 text-sm font-semibold uppercase tracking-wider">
              {listing.propertyCategorySlug || 'Property'}
            </p>
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700">
                  For {listing.listingType === 'rent' ? 'Rent' : 'Sale'} &bull;{' '}
                  {listing.propertyCategorySlug}
                </span>
                <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  {listing.title}
                </h1>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 text-brand-600" />
                  {listing.location?.address}
                  {listing.location?.area ? `, ${listing.location.area}` : ''},{' '}
                  {listing.location?.city}, {listing.location?.country}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-3xl font-extrabold text-brand-900">
                  {formatPrice(listing.price)}
                  {listing.listingType === 'rent' && (
                    <span className="text-sm font-medium text-slate-500"> / mo</span>
                  )}
                </p>
                {listing.price?.negotiable && (
                  <span className="text-xs font-semibold text-emerald-600">Price negotiable</span>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-brand-100 bg-brand-50/50 p-4">
              <button type="button" onClick={handlePriceEstimate} disabled={estimatingPrice} className="rounded-lg bg-brand-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{estimatingPrice ? 'Estimating…' : 'View indicative price range'}</button>
              <p className="mt-2 text-xs text-slate-600">A model generated indicator, not a certified valuation.</p>
              {priceEstimate && <div className="mt-2 text-sm text-slate-800"><strong>{priceEstimate.currency} {Number(priceEstimate.range_low).toLocaleString()} – {Number(priceEstimate.range_high).toLocaleString()}</strong><p className="mt-1 text-xs text-slate-600">Data source: {priceEstimate.data_source === 'synthetic_development' ? 'synthetic development data' : 'marketplace listings'}. {priceEstimate.limitations}</p></div>}
              {priceEstimateError && <p role="alert" className="mt-2 text-xs text-rose-700">{priceEstimateError}</p>}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 border-y border-slate-100 py-5 sm:grid-cols-5">
              <div className="flex items-center gap-2.5">
                <BedDouble className="h-5 w-5 text-brand-600" />
                <div>
                  <p className="text-sm font-bold text-slate-900">{listing.details?.bedrooms ?? 0}</p>
                  <p className="text-xs text-slate-500">Bedrooms</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Bath className="h-5 w-5 text-brand-600" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {listing.details?.bathrooms ?? 0}
                  </p>
                  <p className="text-xs text-slate-500">Bathrooms</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Maximize2 className="h-5 w-5 text-brand-600" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {listing.details?.areaSqFt?.toLocaleString() || 'N/A'}
                  </p>
                  <p className="text-xs text-slate-500">Sq. Ft.</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Layers className="h-5 w-5 text-brand-600" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {listing.details?.floorNumber ?? 'N/A'}
                  </p>
                  <p className="text-xs text-slate-500">Floor</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Car className="h-5 w-5 text-brand-600" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {listing.details?.parkingAvailable
                      ? `${listing.details?.parkingSpaces || 1} Space(s)`
                      : 'None'}
                  </p>
                  <p className="text-xs text-slate-500">Parking</p>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="text-lg font-bold text-slate-900">About This Property</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {listing.description}
              </p>
            </div>

            {listing.amenities?.length > 0 && (
              <div className="mt-8">
                <h2 className="text-lg font-bold text-slate-900">Amenities &amp; Features</h2>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {listing.amenities.map((amenity) => (
                    <span
                      key={amenity}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {hasCoords && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Neighborhood Location</h2>
              <MapPreview
                center={[coords[1], coords[0]]}
                zoom={14}
                markers={[
                  {
                    lat: coords[1],
                    lng: coords[0],
                    title: listing.title,
                    subtitle: `${formatPrice(listing.price)} • ${listing.location.address}`,
                  },
                ]}
                className="h-80 w-full"
              />
            </div>
          )}
        </div>

        {/* Contact Owner Sidebar */}
        <aside className="space-y-6">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Owner / Agent Information</h2>
            {listing.owner && (
              <div className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-4 text-sm">
                <p className="font-bold text-slate-900">{listing.owner.name}</p>
                {listing.owner.agency?.companyName && (
                  <p className="text-xs font-medium text-brand-700">
                    {listing.owner.agency.companyName}
                  </p>
                )}
                {listing.owner.phone && (
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {listing.owner.phone}
                  </p>
                )}
                {listing.owner.email && (
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    {listing.owner.email}
                  </p>
                )}
              </div>
            )}

            {isOwnListing ? (
              <div className="mt-5 space-y-3">
                <p className="text-sm text-slate-600">This is your property listing.</p>
                <Link
                  to={`/dashboard/owner/listings/${listing._id}/edit`}
                  className="block w-full rounded-xl bg-brand-900 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-800"
                >
                  Edit This Listing
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSendInquiry} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Subject</label>
                  <input
                    type="text"
                    required
                    value={inquiryForm.subject}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, subject: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Preferred Visit Date (Optional)
                  </label>
                  <div className="relative mt-1">
                    <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="date"
                      value={inquiryForm.preferredVisitDate}
                      onChange={(e) =>
                        setInquiryForm((p) => ({ ...p, preferredVisitDate: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Message</label>
                  <textarea
                    required
                    minLength={5}
                    rows={4}
                    value={inquiryForm.message}
                    onChange={(e) =>
                      setInquiryForm((p) => ({ ...p, message: e.target.value }))
                    }
                    placeholder="Hi, I am interested in scheduling a viewing for this property..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sendingInquiry}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  <span>{sendingInquiry ? 'Sending...' : 'Send Inquiry'}</span>
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>

      {/* Similar Properties */}
      {similarListings.length > 0 && (
        <section className="mt-14 border-t border-slate-200 pt-10">
          <h2 className="text-2xl font-extrabold text-slate-900">Similar Properties</h2>
          <p className="mt-1 text-sm text-slate-500">
            Comparable approved listings you may also like
          </p>
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {similarListings.map((item) => (
              <PropertyCard key={item._id} listing={item} showFavouriteButton={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
