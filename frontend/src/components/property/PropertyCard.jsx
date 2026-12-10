import React from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, Bath, Maximize2, MapPin, Heart, Building2 } from 'lucide-react';

export const formatPrice = (price) => {
  if (!price || typeof price.amount !== 'number') return 'Price on request';
  const currency = (price.currency || 'BDT').toUpperCase();
  const formattedNumber = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(price.amount);

  if (currency === 'BDT') {
    return `৳ ${formattedNumber}`;
  }
  return `${currency} ${formattedNumber}`;
};

export function PropertyCard({
  listing,
  isFavourited = false,
  onToggleFavourite,
  showFavouriteButton = true,
  matchExplanation,
  onExplainMatch,
  matchScore,
}) {
  const primaryImage =
    listing.images?.find((img) => img.isPrimary)?.url || listing.images?.[0]?.url || '';

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <Link to={`/properties/${listing._id}`} className="block h-full w-full">
          {primaryImage ? (
            <img
              src={primaryImage}
              alt={listing.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-brand-900 to-brand-700 text-white/80">
              <Building2 className="h-10 w-10" />
              <span className="mt-2 text-xs font-medium uppercase tracking-wider">
                {listing.propertyCategorySlug || 'Property'}
              </span>
            </div>
          )}
        </Link>

        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span className="rounded-full bg-brand-900/90 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white backdrop-blur-sm">
            For {listing.listingType === 'rent' ? 'Rent' : 'Sale'}
          </span>
          {listing.isFeatured && (
            <span className="rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-slate-900">
              Featured
            </span>
          )}
        </div>

        {showFavouriteButton && onToggleFavourite && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onToggleFavourite(listing._id, isFavourited);
            }}
            aria-label={isFavourited ? 'Remove from favourites' : 'Save to favourites'}
            className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border transition ${
              isFavourited
                ? 'border-rose-200 bg-rose-500 text-white'
                : 'border-white/50 bg-white/90 text-slate-700 hover:bg-white hover:text-rose-500'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavourited ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        {Number.isFinite(matchScore) && <p className="mb-2 text-xs font-bold text-brand-700">Match score: {matchScore.toFixed(1)}</p>}
        {onExplainMatch && <button type="button" onClick={onExplainMatch} className="mb-2 self-start text-xs font-semibold text-brand-700 hover:underline">Why this matches</button>}
        {matchExplanation && <p className="mb-2 rounded-lg bg-brand-50 p-2 text-xs text-brand-900">{matchExplanation}</p>}
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xl font-extrabold tracking-tight text-brand-900">
            {formatPrice(listing.price)}
            {listing.listingType === 'rent' && (
              <span className="text-xs font-medium text-slate-500"> / mo</span>
            )}
          </p>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">
            {listing.propertyCategorySlug || 'property'}
          </span>
        </div>

        <Link
          to={`/properties/${listing._id}`}
          className="mt-2 line-clamp-1 text-base font-bold text-slate-900 transition-colors hover:text-brand-600"
        >
          {listing.title}
        </Link>

        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-500" />
          <span className="truncate">
            {listing.location?.area ? `${listing.location.area}, ` : ''}
            {listing.location?.city}
            {listing.location?.address ? ` • ${listing.location.address}` : ''}
          </span>
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1">
            <BedDouble className="h-4 w-4 text-slate-400" />
            {listing.details?.bedrooms ?? 0} Beds
          </span>
          <span className="inline-flex items-center gap-1">
            <Bath className="h-4 w-4 text-slate-400" />
            {listing.details?.bathrooms ?? 0} Baths
          </span>
          <span className="inline-flex items-center gap-1">
            <Maximize2 className="h-4 w-4 text-slate-400" />
            {listing.details?.areaSqFt ? `${listing.details.areaSqFt.toLocaleString()} sqft` : 'N/A'}
          </span>
        </div>
      </div>
    </article>
  );
}
