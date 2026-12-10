import React, { useEffect, useState } from 'react';
import { Search, MapPin, SlidersHorizontal, ChevronDown, ChevronUp } from 'lucide-react';
import { listingService } from '../../services/listingService';

const CATEGORIES = [
  { value: '', label: 'All Property Types' },
  { value: 'apartment', label: 'Apartment' },
  { value: 'house', label: 'House' },
  { value: 'villa', label: 'Villa' },
  { value: 'condo', label: 'Condo' },
  { value: 'townhouse', label: 'Townhouse' },
  { value: 'studio', label: 'Studio' },
  { value: 'commercial', label: 'Commercial' },
];

const AMENITY_FILTER_OPTIONS = [
  'Parking',
  'Elevator',
  'Security System',
  'Balcony',
  'Air Conditioning',
  'Garden',
  'Pool',
  'Fitness Center',
];

export function SearchForm({ initialValues = {}, onSearch, variant = 'hero' }) {
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      initialValues.minPrice ||
        initialValues.maxPrice ||
        initialValues.bathrooms ||
        initialValues.minArea ||
        initialValues.maxArea ||
        initialValues.amenities
    )
  );
  const [managedCategories, setManagedCategories] = useState([]);
  const [managedAmenities, setManagedAmenities] = useState([]);

  useEffect(() => {
    Promise.all([listingService.getTaxonomies('property_type'), listingService.getTaxonomies('amenity')])
      .then(([categories, amenities]) => {
        setManagedCategories((categories.data?.items || []).map((item) => ({ value: item.slug, label: item.name })));
        setManagedAmenities((amenities.data?.items || []).map((item) => item.name));
      }).catch(() => {});
  }, []);

  const categoryOptions = managedCategories.length ? [{ value: '', label: 'All Property Types' }, ...managedCategories] : CATEGORIES;
  const amenityOptions = managedAmenities.length ? managedAmenities : AMENITY_FILTER_OPTIONS;

  const initialAmenities = initialValues.amenities
    ? String(initialValues.amenities)
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  const [values, setValues] = useState({
    search: initialValues.search || '',
    city: initialValues.city || '',
    listingType: initialValues.listingType || '',
    category: initialValues.category || '',
    bedrooms: initialValues.bedrooms || '',
    bathrooms: initialValues.bathrooms || '',
    minPrice: initialValues.minPrice || '',
    maxPrice: initialValues.maxPrice || '',
    minArea: initialValues.minArea || '',
    maxArea: initialValues.maxArea || '',
    amenities: initialAmenities,
  });

  const toggleAmenity = (item) => {
    setValues((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(item)
        ? prev.amenities.filter((a) => a !== item)
        : [...prev.amenities, item],
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch({
      ...values,
      amenities: values.amenities.join(','),
    });
  };

  if (variant === 'hero') {
    return (
      <form
        onSubmit={handleSubmit}
        className="w-full rounded-2xl border border-white/20 bg-white p-3 shadow-2xl sm:p-4"
      >
        <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
          {[
            { value: '', label: 'All' },
            { value: 'sale', label: 'Buy' },
            { value: 'rent', label: 'Rent' },
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => setValues((prev) => ({ ...prev, listingType: tab.value }))}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                values.listingType === tab.value
                  ? 'bg-brand-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <MapPin className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={values.search}
              onChange={(e) => setValues((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Location, neighborhood, or keyword (e.g., Gulshan, Dhanmondi)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-3 text-sm text-slate-900 focus:border-brand-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={values.category}
              onChange={(e) => setValues((prev) => ({ ...prev, category: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-900 focus:border-brand-500 focus:bg-white focus:outline-none"
            >
              {categoryOptions.map((cat) => (
                <option key={cat.label} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={values.bedrooms}
              onChange={(e) => setValues((prev) => ({ ...prev, bedrooms: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-900 focus:border-brand-500 focus:bg-white focus:outline-none"
            >
              <option value="">Any Beds</option>
              <option value="1">1+ Bed</option>
              <option value="2">2+ Beds</option>
              <option value="3">3+ Beds</option>
              <option value="4">4+ Beds</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              <Search className="h-4 w-4" />
              <span>Search</span>
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={values.search}
            onChange={(e) => setValues((prev) => ({ ...prev, search: e.target.value }))}
            placeholder="Keyword, area, address..."
            className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        <input
          type="text"
          value={values.city}
          onChange={(e) => setValues((prev) => ({ ...prev, city: e.target.value }))}
          placeholder="City / Location"
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
        />

        <select
          value={values.listingType}
          onChange={(e) => setValues((prev) => ({ ...prev, listingType: e.target.value }))}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
        >
          <option value="">Sale or Rent</option>
          <option value="sale">For Sale</option>
          <option value="rent">For Rent</option>
        </select>

        <select
          value={values.category}
          onChange={(e) => setValues((prev) => ({ ...prev, category: e.target.value }))}
          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
        >
          {categoryOptions.map((cat) => (
            <option key={cat.label} value={cat.value}>
              {cat.label}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            <span>More</span>
          </button>

          <button
            type="submit"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filter</span>
          </button>
        </div>
      </div>

      {showAdvanced && (
        <div className="space-y-4 border-t border-slate-100 pt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="number"
              min="0"
              value={values.minPrice}
              onChange={(e) => setValues((prev) => ({ ...prev, minPrice: e.target.value }))}
              placeholder="Min Price (BDT)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
            <input
              type="number"
              min="0"
              value={values.maxPrice}
              onChange={(e) => setValues((prev) => ({ ...prev, maxPrice: e.target.value }))}
              placeholder="Max Price (BDT)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
            <select
              value={values.bedrooms}
              onChange={(e) => setValues((prev) => ({ ...prev, bedrooms: e.target.value }))}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="">Bedrooms (Any)</option>
              <option value="1">1+ Beds</option>
              <option value="2">2+ Beds</option>
              <option value="3">3+ Beds</option>
              <option value="4">4+ Beds</option>
              <option value="5">5+ Beds</option>
            </select>
            <select
              value={values.bathrooms}
              onChange={(e) => setValues((prev) => ({ ...prev, bathrooms: e.target.value }))}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="">Bathrooms (Any)</option>
              <option value="1">1+ Baths</option>
              <option value="2">2+ Baths</option>
              <option value="3">3+ Baths</option>
              <option value="4">4+ Baths</option>
            </select>
            <input
              type="number"
              min="0"
              value={values.minArea}
              onChange={(e) => setValues((prev) => ({ ...prev, minArea: e.target.value }))}
              placeholder="Min Area (sqft)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
            <input
              type="number"
              min="0"
              value={values.maxArea}
              onChange={(e) => setValues((prev) => ({ ...prev, maxArea: e.target.value }))}
              placeholder="Max Area (sqft)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Amenities:</span>
            {amenityOptions.map((item) => {
              const active = values.amenities.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAmenity(item)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </form>
  );
}
