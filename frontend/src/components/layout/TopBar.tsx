import { Menu } from 'lucide-react';
import { useAuth } from '../../features/auth/auth-context';
import { NotificationBell } from '../../features/reminders/NotificationBell';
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

        <NotificationBell />
      </div>
    </header>
  );
}
