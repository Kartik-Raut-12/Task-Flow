import { Bell, Menu } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../features/auth/auth-context';
import { ActiveTimerBar } from '../../features/time-tracking/ActiveTimerBar';
import { Badge } from '../ui';

interface TopBarProps {
  onOpenMobileNav: () => void;
}

export function TopBar({ onOpenMobileNav }: TopBarProps) {
  const { profile } = useAuth();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-slate-950/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="inline-flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <ActiveTimerBar />
      </div>

      <div className="flex items-center gap-3">
        <Badge variant="neutral" className="hidden md:inline-flex">
          {profile?.settings.timezone ?? 'UTC'}
        </Badge>

        {/* Notification bell slot (wired in Phase 11) */}
        <Link
          to="/settings"
          aria-label="Notifications and preferences"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <Bell className="h-4 w-4" />
        </Link>
      </div>
    </header>
  );
}
