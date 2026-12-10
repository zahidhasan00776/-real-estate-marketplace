import React from 'react';
import { Flag } from 'lucide-react';
import { AdminListingsPanel } from './AdminListingsPanel';

const FLAGGED_FILTER = { moderationStatus: 'flagged' };

export function AdminFlaggedPage() {
  return (
    <AdminListingsPanel
      title="Flagged Listings"
      subtitle="Investigate listings flagged for policy or accuracy review."
      fixedFilter={FLAGGED_FILTER}
      emptyIcon={Flag}
      emptyTitle="No flagged listings"
      emptyDescription="All reviewed listings are currently in good standing."
    />
  );
}
