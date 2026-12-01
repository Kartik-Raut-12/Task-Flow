import { History } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { PageHeader } from '../../components/common/PageHeader';

export function TimeLogsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Time Logs"
        description="Inspect, filter, and adjust your completed tracking sessions."
      />

      <EmptyState
        icon={History}
        title="Time Logs Coming in Phase 7"
        description="Session history, date/task filters, and completed session editing will be available here."
      />
    </div>
  );
}
