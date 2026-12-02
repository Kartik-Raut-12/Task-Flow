import {
  BarChart3,
  CheckSquare,
  Clock,
  History,
  LayoutDashboard,
  Settings,
  Square,
} from 'lucide-react';
import { useState } from 'react';
import { PREVIEW_TASKS, PREVIEW_TIME_LOGS, PREVIEW_WEEKLY_BARS } from './landing-data';

type PreviewTab = 'Dashboard' | 'Tasks' | 'Time Logs' | 'Analytics';

const PREVIEW_NAV: Array<{ label: PreviewTab; icon: typeof LayoutDashboard }> = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Tasks', icon: CheckSquare },
  { label: 'Time Logs', icon: History },
  { label: 'Analytics', icon: BarChart3 },
];

export function ProductPreviewSection() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('Dashboard');

  return (
    <section className="py-20 bg-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center mb-12">
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
            Product Preview
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            A workspace designed for clarity
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Explore how TaskFlow connects your task board, live timer, session logs, and weekly
            productivity chart in one unified interface.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xl shadow-slate-900/5">
          <div className="grid md:grid-cols-12">
            {/* Sidebar */}
            <aside className="md:col-span-3 border-b md:border-b-0 md:border-r border-slate-200 bg-white p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 px-2 mb-6">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                    <Clock className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-semibold text-slate-900">TaskFlow</span>
                </div>

                <div className="flex md:flex-col gap-1 overflow-x-auto">
                  {PREVIEW_NAV.map(({ label, icon: Icon }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setActiveTab(label)}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                        activeTab === label
                          ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{label}</span>
                    </button>
                  ))}
                  <div className="hidden md:flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-400">
                    <Settings className="h-4 w-4 shrink-0" />
                    <span>Settings</span>
                  </div>
                </div>
              </div>

              <div className="hidden md:block border-t border-slate-100 pt-3 px-2">
                <p className="text-xs font-medium text-slate-800">Alex Morgan</p>
                <p className="text-[11px] text-slate-400">Asia/Kolkata · Goal 4h/day</p>
              </div>
            </aside>

            {/* Main Workspace Area */}
            <div className="md:col-span-9 p-5 sm:p-6 space-y-5">
              {/* Top Active Timer Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    {activeTab} Overview
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Synced with PostgreSQL UTC timestamps
                  </p>
                </div>

                <div className="inline-flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-medium text-emerald-900">
                    Follow up with UI Designer
                  </span>
                  <span className="font-mono text-xs font-semibold text-emerald-700">00:42:18</span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-0.5 text-[11px] font-medium text-white">
                    <Square className="h-2.5 w-2.5 fill-current" />
                    Stop
                  </span>
                </div>
              </div>

              {/* Grid: Task Overview + Productivity Chart */}
              <div className="grid gap-5 lg:grid-cols-2">
                {/* Task Overview */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Task Overview
                    </h3>
                    <span className="text-[11px] font-medium text-indigo-600">Updated live</span>
                  </div>
                  <div className="space-y-2">
                    {PREVIEW_TASKS.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">{t.title}</p>
                          <p className="text-[11px] text-slate-500">
                            {t.status} · {t.priority}
                          </p>
                        </div>
                        <span className="font-mono text-slate-600 shrink-0">{t.tracked}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Productivity Chart */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Weekly Productivity Chart
                    </h3>
                    <span className="text-[11px] font-semibold text-slate-700">27.7h total</span>
                  </div>
                  <div className="flex h-36 items-end justify-between gap-2 pt-2">
                    {PREVIEW_WEEKLY_BARS.map((bar) => (
                      <div
                        key={bar.day}
                        className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                      >
                        <span className="text-[10px] font-mono text-slate-400">{bar.hours}h</span>
                        <div className="w-full max-w-[28px] flex-1 flex items-end">
                          <div
                            className="w-full rounded-t-md bg-gradient-to-t from-indigo-600 to-violet-500 transition-all"
                            style={{ height: `${bar.heightPct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-500">{bar.day}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Time Logs */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Time Logs
                  </h3>
                  <span className="text-[11px] text-slate-400">Non-overlapping sessions</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {PREVIEW_TIME_LOGS.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                    >
                      <span className="font-medium text-slate-800">{log.task}</span>
                      <div className="flex items-center gap-4">
                        <span className="text-slate-500">{log.window}</span>
                        <span className="font-mono font-semibold text-indigo-600">
                          {log.duration}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
