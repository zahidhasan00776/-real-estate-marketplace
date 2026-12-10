import React from 'react';
import { Building2 } from 'lucide-react';
import { AdminListingsPanel } from './AdminListingsPanel';

const ALL_FILTER = {};

export function AdminPropertiesPage() {
  return (
    <AdminListingsPanel
      title="Property Management"
      subtitle="View and moderate all property listings across the marketplace."
      fixedFilter={ALL_FILTER}
      emptyIcon={Building2}
      emptyTitle="No properties found"
      emptyDescription="Listings created by owners and agents will appear here."
    />
  );
}
