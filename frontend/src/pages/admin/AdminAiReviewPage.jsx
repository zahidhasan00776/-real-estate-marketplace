import React from 'react';
import { Flag } from 'lucide-react';
import { AdminListingsPanel } from './AdminListingsPanel';

const AI_REVIEW_FILTER = { aiReviewOnly: 'true' };

export function AdminAiReviewPage() {
  return <AdminListingsPanel title="AI Review Queue" subtitle="Review similarity and price outlier signals. AI flags never change listing status." fixedFilter={AI_REVIEW_FILTER} emptyIcon={Flag} emptyTitle="No AI review flags" emptyDescription="New listing assessments that cross a review threshold will appear here." />;
}
