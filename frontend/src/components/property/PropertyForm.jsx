import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, MapPin, Save, Star, Trash2, UploadCloud } from 'lucide-react';
import { listingService } from '../../services/listingService';
import { useNotification } from '../../context/NotificationContext';
import { MapPreview } from '../map/MapPreview';
import { StatusBadge } from '../common/StatusBadge';

const AMENITY_OPTIONS = [
  'Air Conditioning',
  'Balcony',
  'Elevator',
  'Fitness Center',
  'Garden',
  'Generator Backup',
  'Hardwood Floors',
  'Laundry',
  'Parking',
  'Pet Friendly',
  'Pool',
  'Security System',
  'Smart Home',
];
const PROPERTY_TYPE_OPTIONS = ['apartment', 'house', 'villa', 'condo', 'townhouse', 'studio', 'commercial'];

export function PropertyForm({ initialData = null, onSubmit, submitting, submitLabel }) {
  const { notify } = useNotification();
  const initialCoords = initialData?.location?.geo?.coordinates || [90.4125, 23.8103];

  const [form, setForm] = useState({
    title: initialData?.title || '',
    description: initialData?.description || '',
    listingType: initialData?.listingType || 'sale',
    propertyCategorySlug: initialData?.propertyCategorySlug || 'apartment',
    priceAmount: initialData?.price?.amount ?? '',
    priceCurrency: initialData?.price?.currency || 'BDT',
    negotiable: initialData?.price?.negotiable || false,
    bedrooms: initialData?.details?.bedrooms ?? 3,
    bathrooms: initialData?.details?.bathrooms ?? 2,
    areaSqFt: initialData?.details?.areaSqFt ?? 1450,
    floorNumber: initialData?.details?.floorNumber ?? '',
    yearBuilt: initialData?.details?.yearBuilt ?? '',
    furnished: initialData?.details?.furnished || 'unfurnished',
    parkingAvailable: initialData?.details?.parkingAvailable ?? false,
    parkingSpaces: initialData?.details?.parkingSpaces ?? 0,
    address: initialData?.location?.address || '',
    area: initialData?.location?.area || '',
    city: initialData?.location?.city || 'Dhaka',
    state: initialData?.location?.state || '',
    country: initialData?.location?.country || 'Bangladesh',
    postalCode: initialData?.location?.postalCode || '',
    lng: initialCoords[0],
    lat: initialCoords[1],
    amenities: initialData?.amenities || [],
    images: initialData?.images || [],
    status: initialData?.status || 'pending',
    isActive: initialData?.isActive ?? true,
    changeSummary: '',
  });

  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [pendingUploadFiles, setPendingUploadFiles] = useState([]);
  const pendingUploadFilesRef = useRef([]);
  const [generatingDescription, setGeneratingDescription] = useState(false);
  const [estimatingPrice, setEstimatingPrice] = useState(false);
  const [priceEstimate, setPriceEstimate] = useState(null);
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [catalog, setCatalog] = useState({ propertyTypes: [], amenities: [], locations: [] });

  useEffect(() => {
    Promise.all(['property_type', 'amenity', 'neighborhood_tag'].map((kind) => listingService.getTaxonomies(kind)))
      .then(([types, amenities, locations]) => setCatalog({
        propertyTypes: types.data?.items || [], amenities: amenities.data?.items || [], locations: locations.data?.items || [],
      }))
      .catch(() => {});
  }, []);

  useEffect(() => () => {
    pendingUploadFilesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
  }, []);

  const toggleAmenity = (item) => {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(item)
        ? prev.amenities.filter((a) => a !== item)
        : [...prev.amenities, item],
    }));
  };

  const generateDescription = async () => {
    setGeneratingDescription(true);
    try {
      const response = await listingService.generateDescription({
        title: form.title, listingType: form.listingType, propertyType: form.propertyCategorySlug,
        bedrooms: Number(form.bedrooms) || 0, bathrooms: Number(form.bathrooms) || 0,
        areaSqFt: Number(form.areaSqFt) || 0, price: Number(form.priceAmount) || 0,
        currency: form.priceCurrency, furnished: form.furnished,
        parkingAvailable: form.parkingAvailable, amenities: form.amenities,
        address: form.address, area: form.area, city: form.city, country: form.country,
      });
      const draft = response.data?.description;
      if (!draft) throw new Error('The AI did not return a description.');
      setForm((previous) => ({ ...previous, description: draft }));
      notify({ type: 'success', title: 'Draft ready', message: 'Review and edit the draft before saving your listing.' });
    } catch (err) {
      notify({ type: 'error', title: 'Could not generate draft', message: err.message || 'AI service unavailable.' });
    } finally {
      setGeneratingDescription(false);
    }
  };

  const estimatePrice = async () => {
    setEstimatingPrice(true);
    try {
      const response = await listingService.estimatePrice({
        listingType: form.listingType,
        propertyCategorySlug: form.propertyCategorySlug,
        price: { amount: Number(form.priceAmount) || 0, currency: form.priceCurrency },
        details: { areaSqFt: Number(form.areaSqFt) || null, bedrooms: Number(form.bedrooms) || null,
          bathrooms: Number(form.bathrooms) || null, furnished: form.furnished,
          parkingSpaces: Number(form.parkingSpaces) || 0, yearBuilt: Number(form.yearBuilt) || null },
        location: { city: form.city },
      });
      setPriceEstimate(response.data);
    } catch (err) {
      notify({ type: 'error', title: 'Price estimate unavailable', message: err.message || 'Add property details or try again later.' });
    } finally {
      setEstimatingPrice(false);
    }
  };

  const handleSelectImageFiles = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const valid = files.filter((file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024);
    if (valid.length !== files.length) {
      notify({ type: 'error', title: 'Some images were skipped', message: 'Choose JPEG, PNG, or WebP images up to 5 MB each.' });
    }
    const available = Math.max(0, 10 - pendingUploadFiles.length);
    const accepted = valid.slice(0, available).map((file) => ({ file, previewUrl: URL.createObjectURL(file) }));
    if (valid.length > available) notify({ type: 'error', title: 'Upload limit reached', message: 'Select up to 10 images per upload batch.' });
    const nextFiles = [...pendingUploadFiles, ...accepted];
    pendingUploadFilesRef.current = nextFiles;
    setPendingUploadFiles(nextFiles);
    e.target.value = '';
  };

  const handleCloudinaryUpload = async () => {
    if (!pendingUploadFiles.length) return;

    setUploadingImages(true);
    setUploadProgress(0);
    try {
      const res = await listingService.uploadImages(pendingUploadFiles.map((item) => item.file), setUploadProgress);
      const uploaded = res.data?.images || [];
      setForm((prev) => {
        const merged = [
          ...prev.images,
          ...uploaded.map((img, idx) => ({
            url: img.url,
            publicId: img.publicId,
            assetId: img.assetId,
            isPrimary: prev.images.length === 0 && idx === 0,
          })),
        ];
        return { ...prev, images: merged };
      });
      notify({
        type: 'success',
        title: 'Images uploaded',
        message: `${uploaded.length} image(s) uploaded to Cloudinary.`,
      });
      pendingUploadFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      pendingUploadFilesRef.current = [];
      setPendingUploadFiles([]);
    } catch (err) {
      notify({
        type: 'error',
        title: 'Cloudinary upload failed',
        message: err.message || 'Check Cloudinary settings or add image URLs manually.',
      });
    } finally {
      setUploadingImages(false);
      setUploadProgress(0);
    }
  };

  const handleRemoveSelectedFile = (index) => {
    const removed = pendingUploadFiles[index];
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    const nextFiles = pendingUploadFiles.filter((_, itemIndex) => itemIndex !== index);
    pendingUploadFilesRef.current = nextFiles;
    setPendingUploadFiles(nextFiles);
  };

  const handleAddManualUrl = () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed) return;
    setForm((prev) => ({
      ...prev,
      images: [
        ...prev.images,
        { url: trimmed, publicId: '', isPrimary: prev.images.length === 0 },
      ],
    }));
    setManualImageUrl('');
  };

  const handleSetPrimary = (index) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img, i) => ({ ...img, isPrimary: i === index })),
    }));
  };

  const handleRemoveImage = async (index) => {
    const selected = form.images[index];
    if (selected?.assetId) {
      setUploadingImages(true);
      try {
        await listingService.removePendingImage(selected.assetId);
      } catch (err) {
        notify({ type: 'error', title: 'Image removal failed', message: err.message || 'Please try again.' });
        setUploadingImages(false);
        return;
      }
      setUploadingImages(false);
    }
    setForm((prev) => {
      const filtered = prev.images.filter((_, i) => i !== index);
      if (filtered.length > 0 && !filtered.some((img) => img.isPrimary)) {
        filtered[0] = { ...filtered[0], isPrimary: true };
      }
      return { ...prev, images: filtered };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      listingType: form.listingType,
      propertyCategorySlug: form.propertyCategorySlug,
      price: {
        amount: Number(form.priceAmount),
        currency: 'BDT',
        negotiable: Boolean(form.negotiable),
      },
      details: {
        bedrooms: Number(form.bedrooms) || 0,
        bathrooms: Number(form.bathrooms) || 0,
        areaSqFt: Number(form.areaSqFt) || 0,
        floorNumber: form.floorNumber === '' ? null : Number(form.floorNumber),
        ...(form.yearBuilt ? { yearBuilt: Number(form.yearBuilt) } : {}),
        furnished: form.furnished,
        parkingAvailable: Boolean(form.parkingAvailable),
        parkingSpaces: form.parkingAvailable ? Number(form.parkingSpaces) || 1 : 0,
      },
      location: {
        address: form.address.trim(),
        area: form.area.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim() || 'Bangladesh',
        postalCode: form.postalCode.trim(),
        coordinates: [Number(form.lng), Number(form.lat)],
      },
      amenities: form.amenities,
      images: form.images,
      ...(initialData
        ? {
            isActive: Boolean(form.isActive),
            ...(form.status !== initialData.status ? { status: form.status } : {}),
            ...(form.changeSummary.trim() ? { changeSummary: form.changeSummary.trim() } : {}),
          }
        : {}),
    };

    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Basic Information</h2>
          {initialData ? (
            <StatusBadge status={initialData.status} />
          ) : (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
              Submitted as Pending Admin Approval
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Property Title</label>
            <input
              type="text"
              required
              minLength={5}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Spacious 3-Bedroom Apartment in Gulshan 2"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Sale or Rent</label>
            <select
              value={form.listingType}
              onChange={(e) => setForm((p) => ({ ...p, listingType: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            >
              <option value="sale">For Sale</option>
              <option value="rent">For Rent</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Property Type</label>
            <select
              value={form.propertyCategorySlug}
              onChange={(e) => setForm((p) => ({ ...p, propertyCategorySlug: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            >
              {(catalog.propertyTypes.length ? catalog.propertyTypes.map((item) => ({ value: item.slug, label: item.name })) : PROPERTY_TYPE_OPTIONS.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>

          <div className="sm:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <label className="block text-xs font-semibold text-slate-700">Description</label>
              <button type="button" disabled={generatingDescription} onClick={generateDescription} className="rounded-lg border border-brand-200 px-3 py-1.5 text-xs font-semibold text-brand-800 disabled:opacity-60">{generatingDescription ? 'Generating…' : 'Generate AI draft'}</button>
            </div>
            <textarea
              required
              minLength={20}
              rows={4}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe the layout, floor view, utilities, security, and nearby landmarks..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Pricing (BDT) &amp; Specifications</h2>
        <div className="mt-3 rounded-xl bg-slate-50 p-3">
          <button type="button" disabled={estimatingPrice} onClick={estimatePrice} className="rounded-lg border border-brand-200 px-3 py-1.5 text-xs font-semibold text-brand-800 disabled:opacity-60">{estimatingPrice ? 'Estimating…' : 'Get indicative price range'}</button>
          {priceEstimate && <div className="mt-2 text-sm text-slate-700"><strong>{priceEstimate.currency} {Number(priceEstimate.range_low).toLocaleString()} – {Number(priceEstimate.range_high).toLocaleString()}</strong><p className="mt-1 text-xs">Indicative estimate only, not a certified valuation. Data: {priceEstimate.data_source === 'synthetic_development' ? 'synthetic development dataset' : 'marketplace listings'}. {priceEstimate.limitations}</p>{priceEstimate.metrics && <p className="mt-1 text-xs text-slate-500">Holdout MAE {priceEstimate.currency} {Number(priceEstimate.metrics.mae).toLocaleString()} · median price-per-area baseline MAE {priceEstimate.currency} {Number(priceEstimate.metrics.median_per_sqft_baseline_mae).toLocaleString()}</p>}</div>}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Price in BDT ({form.listingType === 'rent' ? 'Monthly ৳' : 'Total ৳'})
            </label>
            <input
              type="number"
              required
              min="0"
              value={form.priceAmount}
              onChange={(e) => setForm((p) => ({ ...p, priceAmount: e.target.value }))}
              placeholder="e.g., 12500000"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Bedrooms</label>
            <input
              type="number"
              min="0"
              value={form.bedrooms}
              onChange={(e) => setForm((p) => ({ ...p, bedrooms: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Bathrooms</label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={form.bathrooms}
              onChange={(e) => setForm((p) => ({ ...p, bathrooms: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Area (Sq. Ft.)</label>
            <input
              type="number"
              min="0"
              value={form.areaSqFt}
              onChange={(e) => setForm((p) => ({ ...p, areaSqFt: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Floor Number</label>
            <input
              type="number"
              min="-5"
              max="200"
              value={form.floorNumber}
              onChange={(e) => setForm((p) => ({ ...p, floorNumber: e.target.value }))}
              placeholder="e.g., 5"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Furnishing</label>
            <select
              value={form.furnished}
              onChange={(e) => setForm((p) => ({ ...p, furnished: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            >
              <option value="unfurnished">Unfurnished</option>
              <option value="semi-furnished">Semi-Furnished</option>
              <option value="furnished">Furnished</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-6 border-t border-slate-100 pt-4">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.negotiable}
              onChange={(e) => setForm((p) => ({ ...p, negotiable: e.target.checked }))}
              className="rounded border-slate-300 text-brand-600"
            />
            <span>Price Negotiable</span>
          </label>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.parkingAvailable}
              onChange={(e) => setForm((p) => ({ ...p, parkingAvailable: e.target.checked }))}
              className="rounded border-slate-300 text-brand-600"
            />
            <span>Parking Available</span>
          </label>

          {form.parkingAvailable && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-700">Spaces:</label>
              <input
                type="number"
                min="1"
                value={form.parkingSpaces || 1}
                onChange={(e) => setForm((p) => ({ ...p, parkingSpaces: e.target.value }))}
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1 text-sm"
              />
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Location &amp; OpenStreetMap Pin</h2>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <MapPin className="h-3.5 w-3.5 text-brand-600" />
            Click on map to set coordinates
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Street Address</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="Road 71, House 14, Gulshan 2"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Neighborhood / Area</label>
            <input
              type="text"
              value={form.area}
              onChange={(e) => setForm((p) => ({ ...p, area: e.target.value }))}
              list="managed-property-locations"
              placeholder="Gulshan 2"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <datalist id="managed-property-locations">{catalog.locations.map((item) => <option key={item._id} value={item.name} />)}</datalist>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">City</label>
            <input
              type="text"
              required
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              placeholder="Dhaka"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Latitude</label>
            <input
              type="number"
              step="any"
              required
              value={form.lat}
              onChange={(e) => setForm((p) => ({ ...p, lat: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Longitude</label>
            <input
              type="number"
              step="any"
              required
              value={form.lng}
              onChange={(e) => setForm((p) => ({ ...p, lng: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="mt-4">
          <MapPreview
            center={[Number(form.lat) || 23.8103, Number(form.lng) || 90.4125]}
            zoom={12}
            markers={[
              {
                lat: Number(form.lat) || 23.8103,
                lng: Number(form.lng) || 90.4125,
                title: form.title || 'Selected Property Location',
              },
            ]}
            onSelectCoordinates={([lng, lat]) => setForm((p) => ({ ...p, lng, lat }))}
            className="h-64 w-full"
          />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Amenities &amp; Property Images</h2>

        <div className="mt-4 flex flex-wrap gap-2">
          {(catalog.amenities.length ? catalog.amenities.map((item) => item.name) : AMENITY_OPTIONS).map((item) => {
            const active = form.amenities.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggleAmenity(item)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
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

        {/* Cloudinary Multi-Image Upload */}
        <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-brand-400 hover:bg-brand-50/40">
            <UploadCloud className="h-8 w-8 text-brand-600" />
            <span className="mt-2 text-sm font-semibold text-slate-800">
              {uploadingImages ? `Uploading images to Cloudinary... ${uploadProgress}%` : 'Select Property Images'}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              JPEG, PNG, or WebP up to 5 MB each (max 10 per upload)
            </span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              disabled={uploadingImages}
              onChange={handleSelectImageFiles}
              className="hidden"
            />
          </label>

          {pendingUploadFiles.length > 0 && (
            <div className="space-y-3 rounded-xl border border-brand-100 bg-brand-50/40 p-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {pendingUploadFiles.map((item, index) => (
                  <div key={`${item.file.name}-${index}`} className="relative overflow-hidden rounded-lg border bg-white">
                    <img src={item.previewUrl} alt={`Selected upload ${index + 1}`} className="h-24 w-full object-cover" />
                    <button type="button" disabled={uploadingImages} onClick={() => handleRemoveSelectedFile(index)} className="absolute right-1 top-1 rounded-full bg-white/95 p-1 text-rose-600 shadow" title="Remove selected image">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <p className="truncate px-2 py-1 text-xs text-slate-600">{item.file.name}</p>
                  </div>
                ))}
              </div>
              <button type="button" disabled={uploadingImages} onClick={handleCloudinaryUpload} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {uploadingImages ? `Uploading ${uploadProgress}%` : `Upload ${pendingUploadFiles.length} selected image${pendingUploadFiles.length === 1 ? '' : 's'}`}
              </button>
            </div>
          )}

          {/* Optional Direct URL Input */}
          <div className="flex gap-2">
            <input
              type="url"
              value={manualImageUrl}
              onChange={(e) => setManualImageUrl(e.target.value)}
              placeholder="Or add an existing image URL (https://...)"
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <button
              type="button"
              onClick={handleAddManualUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ImagePlus className="h-4 w-4" />
              <span>Add URL</span>
            </button>
          </div>

          {form.images.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-4">
              {form.images.map((img, idx) => (
                <div
                  key={`${img.url}-${idx}`}
                  className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                >
                  <img src={img.url} alt={`Property ${idx + 1}`} className="h-32 w-full object-cover" />
                  <div className="flex items-center justify-between bg-white px-2.5 py-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(idx)}
                      className={`inline-flex items-center gap-1 font-semibold ${
                        img.isPrimary ? 'text-amber-600' : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${img.isPrimary ? 'fill-current' : ''}`} />
                      <span>{img.isPrimary ? 'Primary' : 'Set Primary'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="text-rose-600 hover:text-rose-700"
                      title="Remove image"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {initialData && (
          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Listing Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              >
                {initialData.status === 'approved' && <option value="approved">Approved</option>}
                {initialData.status === 'rejected' && <option value="rejected">Rejected</option>}
                <option value="pending">Pending Review</option>
                <option value="rented">Rented</option>
                <option value="sold">Sold</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Visibility</label>
              <select
                value={form.isActive ? 'active' : 'paused'}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.value === 'active' }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              >
                <option value="active">Active</option>
                <option value="paused">Paused (Hidden from Public)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Change Summary</label>
              <input
                type="text"
                value={form.changeSummary}
                onChange={(e) => setForm((p) => ({ ...p, changeSummary: e.target.value }))}
                placeholder="Updated price or photos"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting || uploadingImages || pendingUploadFiles.length > 0}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{submitting ? 'Saving...' : submitLabel}</span>
        </button>
      </div>
    </form>
  );
}
