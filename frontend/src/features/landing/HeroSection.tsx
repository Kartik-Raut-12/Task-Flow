import { ArrowRight, CheckCircle2, Clock, Play, Sparkles, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDurationHms } from '../../lib/utils';
import { PREVIEW_TASKS } from './landing-data';

export function HeroSection() {
  const [previewRunning, setPreviewRunning] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(2538); // 00:42:18

  useEffect(() => {
    if (!previewRunning) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [previewRunning]);

  return (
    <section className="relative overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-24">
      {/* Subtle indigo/violet ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-32 -z-10 flex justify-center overflow-hidden"
      >
        <div className="h-[420px] w-[760px] rounded-full bg-gradient-to-r from-indigo-200/45 via-violet-200/45 to-sky-100/40 blur-3xl" />
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3.5 py-1 text-xs font-medium text-indigo-700 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>Plan smarter. Track better. Get more done.</span>
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl leading-[1.08]">
            Take Control of Your Time.{' '}
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              Get More Done.
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
            Manage your tasks, track every minute, and understand your productivity with one simple
            workspace. TaskFlow helps you stay focused and make every day count.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              to="/signup"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Get Started Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 hover:text-slate-950 transition-colors"
            >
              Explore Features
            </a>
          </div>
        </div>

        {/* Hero Component-Based Dashboard Preview */}
        <div className="mt-14 rounded-2xl border border-slate-200/90 bg-white/95 p-4 sm:p-6 shadow-2xl shadow-slate-900/5">
          {/* Window chrome + Active Timer bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-5">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              <span className="ml-2 text-xs font-medium text-slate-400">
                TaskFlow Workspace · Today
              </span>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  previewRunning ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                }`}
              />
              <span className="text-xs font-medium text-emerald-900 max-w-[160px] sm:max-w-none truncate">
                Follow up with UI Designer
              </span>
              <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                {formatDurationHms(elapsedSeconds)}
              </span>
              <button
                type="button"
                onClick={() => setPreviewRunning((r) => !r)}
                aria-label={previewRunning ? 'Pause preview timer' : 'Resume preview timer'}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 border border-emerald-200 hover:bg-emerald-100/60 transition-colors"
              >
                {previewRunning ? (
                  <>
                    <Square className="h-2.5 w-2.5 fill-rose-500 text-rose-500" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="h-2.5 w-2.5 fill-emerald-600 text-emerald-600" />
                    Start
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Sample Tasks */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Active Tasks
                </h2>
                <span className="text-xs font-medium text-indigo-600">3 tasks</span>
              </div>

              <div className="space-y-2.5">
                {PREVIEW_TASKS.map((task) => (
                  <div
                    key={task.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                      task.isTracking && previewRunning
                        ? 'border-indigo-200 bg-indigo-50/40'
                        : 'border-slate-200/80 bg-slate-50/50'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-medium text-slate-900">{task.title}</p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            task.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-700'
                              : task.status === 'In Progress'
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-slate-200/80 text-slate-700'
                          }`}
                        >
                          {task.status}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            task.priority === 'High'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {task.priority}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-xs font-mono text-slate-600">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <span>{task.tracked}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Productivity Statistics & Recent Activity */}
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Daily Summary
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">Tracked Today</p>
                  <p className="mt-1 text-xl font-bold text-slate-950">4h 40m</p>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full w-[88%] rounded-full bg-gradient-to-r from-indigo-600 to-violet-600" />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">88% of 5h goal</p>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">Completed Today</p>
                  <p className="mt-1 text-xl font-bold text-slate-950">4</p>
                  <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    On track for week
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Recent Activity
                </p>
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate text-slate-700">Review API security checklist</span>
                  <span className="font-mono text-slate-500 shrink-0">01:10:00</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate text-slate-700">Finalize Q4 sprint roadmap</span>
                  <span className="font-mono text-slate-500 shrink-0">00:45:00</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
