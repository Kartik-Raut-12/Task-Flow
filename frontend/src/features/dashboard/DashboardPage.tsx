import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Hourglass,
  ListChecks,
  PlayCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from '../../components/ui';
import { fetchDailyDashboard } from '../../lib/api-client';
import { formatDurationHms, formatDurationHuman } from '../../lib/utils';
import { useAuth } from '../auth/auth-context';

export function DashboardPage() {
  const { user, profile } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard', 'daily', selectedDate || 'today'],
    queryFn: () => fetchDailyDashboard(selectedDate || undefined),
  });

  const goalSeconds = (data?.dailyGoalMinutes ?? profile?.settings.dailyGoalMinutes ?? 240) * 60;
  const trackedSeconds = data?.totalTrackedSeconds ?? 0;
  const goalPct = goalSeconds > 0 ? Math.min(100, Math.round((trackedSeconds / goalSeconds) * 100)) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Dashboard"
        description={`Welcome back, ${profile?.name || user?.email || 'there'}. Summary in ${data?.timezone ?? profile?.settings.timezone ?? 'UTC'}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                aria-label="Dashboard date"
                value={selectedDate || data?.date || ''}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs text-slate-100 focus:outline-none"
              />
            </div>
            {selectedDate && (
              <Button variant="secondary" size="sm" onClick={() => setSelectedDate('')}>
                Today
              </Button>
            )}
            <Link to="/tasks">
              <Button size="sm">
                Manage Tasks
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        }
      />

      {isError && (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Unable to load daily summary'}
          onRetry={() => void refetch()}
        />
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Tracked ({data.date})</span>
                  <Clock className="h-4 w-4 text-indigo-400" />
                </div>
                <p className="text-2xl font-semibold text-white">
                  {formatDurationHuman(data.totalTrackedSeconds)}
                </p>
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all"
                      style={{ width: `${goalPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {goalPct}% of {data.dailyGoalMinutes}m daily goal
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Completed Today</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="text-2xl font-semibold text-white">
                  {data.taskCounts.completedToday}
                </p>
                <p className="text-xs text-slate-500">
                  {data.taskCounts.totalCompleted} total completed
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">In Progress</span>
                  <PlayCircle className="h-4 w-4 text-indigo-400" />
                </div>
                <p className="text-2xl font-semibold text-white">{data.taskCounts.inProgress}</p>
                <p className="text-xs text-slate-500">Active tasks right now</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Pending</span>
                  <Hourglass className="h-4 w-4 text-amber-400" />
                </div>
                <p className="text-2xl font-semibold text-white">{data.taskCounts.pending}</p>
                <p className="text-xs text-slate-500">Waiting to be started</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Tasks Worked On</CardTitle>
              </CardHeader>
              <CardContent>
                {data.tasksWorkedOn.length === 0 ? (
                  <EmptyState
                    icon={ListChecks}
                    title="No tracked work on this day"
                    description="Start a timer on any task to see your daily focus breakdown here."
                  />
                ) : (
                  <ul className="space-y-3">
                    {data.tasksWorkedOn.map((item) => (
                      <li
                        key={item.taskId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-white">
                              {item.title}
                            </span>
                            {item.isTaskDeleted && <Badge variant="neutral">Deleted</Badge>}
                          </div>
                          <p className="text-xs text-slate-400">
                            {item.sessionsCount}{' '}
                            {item.sessionsCount === 1 ? 'session' : 'sessions'} · {item.status}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold text-indigo-300 shrink-0">
                          {formatDurationHms(item.trackedSecondsToday)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Activity &amp; Completions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.completedTasksToday.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Completed on {data.date}
                    </h3>
                    <ul className="space-y-2">
                      {data.completedTasksToday.map((item) => (
                        <li
                          key={item.taskId}
                          className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          <span className="truncate">{item.title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {data.recentActivity.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No tracking sessions recorded for {data.date}.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Sessions
                    </h3>
                    <ul className="space-y-2">
                      {data.recentActivity.map((act) => (
                        <li
                          key={act.timeLogId}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-200">{act.taskTitle}</p>
                            <p className="text-slate-500">
                              {new Date(act.startedAt).toLocaleTimeString()}
                              {act.endedAt
                                ? ` – ${new Date(act.endedAt).toLocaleTimeString()}`
                                : ' (Active)'}
                            </p>
                          </div>
                          <span className="font-mono text-slate-300 shrink-0">
                            {formatDurationHms(act.clippedSecondsToday)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
