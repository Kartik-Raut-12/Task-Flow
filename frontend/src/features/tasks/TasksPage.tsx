import { CheckSquare } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { PageHeader } from '../../components/common/PageHeader';

export function TasksPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Create, organize, and track time on your tasks."
      />

      <EmptyState
        icon={CheckSquare}
        title="Task Management Coming in Phase 5"
        description="This view will host task CRUD, status filters, search, AI title/description suggestions, and one-click Start/Stop timers."
      />
    </div>
  );
}
