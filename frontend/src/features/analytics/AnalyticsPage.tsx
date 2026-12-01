import { useQuery } from '@tanstack/react-query';
import { BarChart3, Calendar, CheckCircle2, ChevronLeft, ChevronRight, Clock, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from '../../components/ui';
import { fetchProductivityAnalytics, fetchWeeklyAnalytics } from '../../lib/api-client';
import { formatDurationHuman } from '../../lib/utils';

const TASK_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;
}

export function AnalyticsPage() {
  const [weekStartDate, setWeekStartDate] = useState<string | undefined>(undefined);
  const [range, setRange] = useState<'7d' | '30d'>('7d');

  const weeklyQuery = useQuery({
    queryKey: ['analytics', 'weekly', weekStartDate ?? 'current'],
    queryFn: () => fetchWeeklyAnalytics(weekStartDate),
  });

  const productivityQuery = useQuery({
    queryKey: ['analytics', 'productivity', range],
    queryFn: () => fetchProductivityAnalytics(range),
  });

  const weekly = weeklyQuery.data;
  const productivity = productivityQuery.data;

  const barData =
    weekly?.dailyBreakdown.map((day) => ({
      ...day,
      hours: Number((day.trackedSeconds / 3600).toFixed(2)),
    })) ?? [];

  const pieData =
    productivity?.byTask.slice(0, 6).map((item) => ({
      name: item.title,
      value: item.trackedSeconds,
      percentage: item.percentage,
    })) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Weekly productivity trends, daily comparisons, and task time distribution."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              aria-label="Previous week"
              disabled={!weekly}
              onClick={() => weekly && setWeekStartDate(shiftDateString(weekly.weekStart, -7))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-200">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>
                {weekly ? `${weekly.weekStart} – ${weekly.weekEnd}` : 'Loading week...'}
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Next week"
              disabled={!weekly}
              onClick={() => weekly && setWeekStartDate(shiftDateString(weekly.weekStart, 7))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            {weekStartDate && (
              <Button variant="ghost" size="sm" onClick={() => setWeekStartDate(undefined)}>
                This Week
              </Button>
            )}
          </div>
        }
      />

      {(weeklyQuery.isError || productivityQuery.isError) && (
        <ErrorBanner
          message="Unable to load analytics data"
          onRetry={() => {
            void weeklyQuery.refetch();
            void productivityQuery.refetch();
          }}
        />
      )}

      {weeklyQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : weekly ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Weekly Total</span>
                <Clock className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="text-2xl font-semibold text-white">
                {formatDurationHuman(weekly.totalTrackedSeconds)}
              </p>
              <p className="text-xs text-slate-500">Timezone: {weekly.timezone}</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Daily Average</span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-semibold text-white">
                {formatDurationHuman(weekly.averageDailySeconds)}
              </p>
              <p className="text-xs text-slate-500">Across 7 days</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Tasks Completed</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-semibold text-white">{weekly.completedTasksCount}</p>
              <p className="text-xs text-slate-500">During selected week</p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Daily Tracked Hours</CardTitle>
          </CardHeader>
          <CardContent>
            {weekly && weekly.totalTrackedSeconds === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No tracked time this week"
                description="Start tracking tasks to visualize your daily time comparison."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="dayLabel" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} unit="h" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '0.75rem',
                        color: '#f8fafc',
                      }}
                      formatter={(_value, _name, item) => [
                        formatDurationHuman(
                          (item.payload as { trackedSeconds: number }).trackedSeconds,
                        ),
                        'Tracked',
                      ]}
                    />
                    <Bar dataKey="hours" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Task Time Distribution</CardTitle>
            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setRange('7d')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  range === '7d'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                7 days
              </button>
              <button
                type="button"
                onClick={() => setRange('30d')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  range === '30d'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                30 days
              </button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {productivity && productivity.byTask.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title={`No activity in the last ${range === '7d' ? '7' : '30'} days`}
                description="Time spent per task and priority distribution will appear here."
              />
            ) : productivity ? (
              <>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {pieData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={TASK_COLORS[idx % TASK_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '0.75rem',
                          color: '#f8fafc',
                        }}
                        formatter={(value) => [formatDurationHuman(Number(value)), 'Tracked']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <ul className="space-y-2">
                  {productivity.byTask.slice(0, 5).map((item, idx) => (
                    <li key={item.taskId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 truncate text-slate-200">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: TASK_COLORS[idx % TASK_COLORS.length] }}
                          />
                          <span className="truncate">{item.title}</span>
                          {item.isTaskDeleted && <Badge variant="neutral">Deleted</Badge>}
                        </span>
                        <span className="font-mono text-slate-400 shrink-0">
                          {formatDurationHuman(item.trackedSeconds)} ({item.percentage}%)
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3 text-center text-xs">
                  <div className="rounded-xl bg-slate-950/60 p-2">
                    <p className="text-rose-400 font-medium">High</p>
                    <p className="mt-0.5 text-slate-200 font-mono">
                      {formatDurationHuman(productivity.byPriority.HIGH)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-950/60 p-2">
                    <p className="text-amber-400 font-medium">Medium</p>
                    <p className="mt-0.5 text-slate-200 font-mono">
                      {formatDurationHuman(productivity.byPriority.MEDIUM)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-950/60 p-2">
                    <p className="text-slate-400 font-medium">Low</p>
                    <p className="mt-0.5 text-slate-200 font-mono">
                      {formatDurationHuman(productivity.byPriority.LOW)}
                    </p>
                  </div>
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
