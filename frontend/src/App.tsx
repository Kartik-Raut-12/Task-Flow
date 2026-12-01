import { useQuery } from '@tanstack/react-query';
import { Activity, CheckCircle2, Clock, LogOut, ShieldCheck } from 'lucide-react';
import { Route, Routes } from 'react-router-dom';
import { useAuth } from './features/auth/auth-context';
import { LoginPage } from './features/auth/LoginPage';
import { ProtectedRoute, PublicOnlyRoute } from './features/auth/ProtectedRoute';
import { SignupPage } from './features/auth/SignupPage';
import { fetchHealth } from './lib/api-client';

function AuthenticatedHome() {
  const { user, profile, signOut } = useAuth();
  const { data: health, isLoading, isError } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: false,
  });

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-white">Task-Flow</h1>
              <p className="text-sm text-slate-400">
                Signed in as {profile?.name || user?.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium text-slate-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              User Profile &amp; Isolation
            </span>
            <span className="text-xs text-slate-400">
              Timezone: <span className="text-slate-200">{profile?.settings.timezone ?? 'UTC'}</span>
            </span>
          </div>
          <p className="text-xs text-slate-400">
            User ID: <span className="font-mono text-slate-300">{profile?.id ?? user?.id}</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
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
                {health?.status.toUpperCase()} ({health?.database})
              </span>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<AuthenticatedHome />} />
        <Route path="*" element={<AuthenticatedHome />} />
      </Route>
    </Routes>
  );
}

export default App;
