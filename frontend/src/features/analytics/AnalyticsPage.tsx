import { BarChart3 } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { PageHeader } from '../../components/common/PageHeader';

export function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Explore weekly productivity summaries and task-wise time distribution."
      />

      <EmptyState
        icon={BarChart3}
        title="Productivity Analytics Coming in Phase 10"
        description="Weekly charts, daily comparisons, and task time distribution visualizations will appear here."
      />
    </div>
  );
}
