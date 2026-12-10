import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, BrainCircuit, ShieldCheck, Globe2, ArrowRight } from 'lucide-react';

const PILLARS = [
  {
    icon: BrainCircuit,
    title: 'Intelligent Search & Valuation',
    description:
      'Built from the ground up for Mistral LLM natural-language search, Sentence Transformer embeddings, and ML pricing models.',
  },
  {
    icon: Globe2,
    title: 'Open Geospatial Discovery',
    description:
      'Interactive Leaflet and OpenStreetMap maps paired with MongoDB 2dsphere queries deliver fast neighborhood exploration.',
  },
  {
    icon: ShieldCheck,
    title: 'Trust & Moderation',
    description:
      'Role-based dashboards ensure buyers, verified owners/agents, and administrators operate with complete accountability.',
  },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <div className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3.5 py-1 text-xs font-bold text-brand-700">
          <Building2 className="h-3.5 w-3.5" />
          <span>About EstateAI</span>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Reimagining property discovery with transparency and AI.
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600">
          EstateAI connects home buyers, renters, property owners, and real estate agents in one
          unified platform. By combining verified property workflows with modern machine learning and
          interactive maps, we make every step of finding or listing a property effortless.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PILLARS.map(({ icon: Icon, title, description }) => (
            <div key={title} className="rounded-2xl bg-slate-50 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-900 text-white">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3 border-t border-slate-100 pt-8">
          <Link
            to="/properties"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
          >
            <span>Browse Properties</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/contact"
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Contact Our Team
          </Link>
        </div>
      </section>
    </div>
  );
}
