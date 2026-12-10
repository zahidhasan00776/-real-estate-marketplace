import React from 'react';
import { CheckSquare } from 'lucide-react';
import { AdminListingsPanel } from './AdminListingsPanel';

const APPROVAL_FILTER = { status: 'pending' };

export function AdminApprovalsPage() {
  return (
    <AdminListingsPanel
      title="Listing Approval Queue"
      subtitle="Review newly submitted listings before publishing them to buyers."
      fixedFilter={APPROVAL_FILTER}
      emptyIcon={CheckSquare}
      emptyTitle="Approval queue is clear"
      emptyDescription="There are no listings currently awaiting review."
    />
  );
}
