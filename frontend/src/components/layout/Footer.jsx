import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, Mail, MapPin, ShieldCheck } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-brand-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link to="/" className="flex items-center gap-2.5 text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold tracking-tight">EstateAI</span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              AI-powered real estate discovery, interactive OpenStreetMap search, and transparent
              property workflows for buyers, renters, and property owners.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Marketplace
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/properties" className="hover:text-white">
                  Browse All Properties
                </Link>
              </li>
              <li>
                <Link to="/properties?listingType=sale" className="hover:text-white">
                  Homes for Sale
                </Link>
              </li>
              <li>
                <Link to="/properties?listingType=rent" className="hover:text-white">
                  Apartments for Rent
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white">
                  List Your Property
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Company</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/about" className="hover:text-white">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white">
                  Contact Support
                </Link>
              </li>
              <li>
                <Link to="/status" className="hover:text-white">
                  System Connectivity
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white">
                  Account Sign In
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Platform Trust
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>Verified owner workflows &amp; moderated listings</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>OpenStreetMap &amp; Leaflet spatial discovery</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <Link to="/contact" className="hover:text-white">
                  Send us an inquiry
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-400 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} EstateAI Real Estate Marketplace. All rights reserved.</p>
          <p>React &bull; Express &bull; MongoDB Atlas &bull; FastAPI &bull; Leaflet</p>
        </div>
      </div>
    </footer>
  );
}
