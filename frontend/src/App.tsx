import { useQuery } from '@tanstack/react-query';
import { Activity, CheckCircle2, Clock, Layers } from 'lucide-react';
import { Route, Routes } from 'react-router-dom';
import { fetchHealth } from './lib/api-client';

function BootstrapHome() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: false,
  });

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">Task-Flow</h1>
            <p className="text-sm text-slate-400">Task management &amp; real-time time tracking</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 mb-6">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium text-slate-300">
              <Activity className="h-4 w-4 text-indigo-400" />
              Backend API Status
            </span>
            {isLoading ? (
              <span className="text-xs font-medium text-slate-400">Checking...</span>
            ) : isError ? (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300 border border-amber-500/30">
                API Offline
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {data?.status.toUpperCase()}
              </span>
            )}
          </div>
          {data && (
            <p className="mt-2 text-xs text-slate-400">
              Database: <span className="text-slate-200">{data.database}</span> · Timestamp:{' '}
              <span className="text-slate-200">{data.timestamp}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Layers className="h-4 w-4 text-slate-500" />
          <span>Phase 1 workspace initialized — React, Vite, Tailwind CSS &amp; Express API.</span>
        </div>
      </div>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="*" element={<BootstrapHome />} />
    </Routes>
  );
}

export default App;
