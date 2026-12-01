import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowRight, CheckCircle2, Clock, ListChecks } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '../../components/ui';
import { fetchHealth } from '../../lib/api-client';
import { useAuth } from '../auth/auth-context';

export function DashboardPage() {
  const { user, profile } = useAuth();
  const { data: health, isLoading, isError } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: false,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Welcome back, ${profile?.name || user?.email || 'there'}. Here is your workspace overview.`}
        actions={
          <Link to="/tasks">
            <Button size="sm">
              Go to Tasks
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Tracked Today</p>
              <p className="mt-1 text-2xl font-semibold text-white">0m</p>
              <p className="mt-1 text-xs text-slate-500">
                Daily goal: {profile?.settings.dailyGoalMinutes ?? 240} min
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Active Tasks</p>
              <p className="mt-1 text-2xl font-semibold text-white">0</p>
              <p className="mt-1 text-xs text-slate-500">Ready for Phase 5</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <ListChecks className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="sm:col-span-2 lg:col-span-1">
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">API Connectivity</p>
              <div className="mt-2">
                {isLoading ? (
                  <Badge variant="neutral">Checking...</Badge>
                ) : isError ? (
                  <Badge variant="amber">API Offline</Badge>
                ) : (
                  <Badge variant="emerald">
                    <CheckCircle2 className="h-3 w-3" />
                    {health?.status.toUpperCase()} · {health?.database}
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Timezone: {profile?.settings.timezone ?? 'UTC'}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-300 border border-slate-700">
              <Activity className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-400">
            Daily productivity breakdown, today&apos;s tracked tasks, and recent sessions will
            appear here once task management and time tracking are enabled in Phases 5–8.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
