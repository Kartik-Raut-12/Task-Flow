import { Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

export function LandingFooter() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <a href="#" className="inline-flex items-center gap-2.5 text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
                <Clock className="h-4 w-4" />
              </span>
              <span className="text-base font-semibold tracking-tight">TaskFlow</span>
            </a>
            <p className="mt-2 text-xs text-slate-500">
              Plan smarter. Track better. Get more done.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-sm">
            <a href="#features" className="text-slate-600 hover:text-slate-950 transition-colors">
              Features
            </a>
            <a href="#faq" className="text-slate-600 hover:text-slate-950 transition-colors">
              FAQ
            </a>
            <Link to="/login" className="text-slate-600 hover:text-slate-950 transition-colors">
              Login
            </Link>
            <Link
              to="/signup"
              className="font-medium text-indigo-600 hover:text-indigo-700 transition-colors"
            >
              Get Started
            </Link>
          </nav>
        </div>

        <div className="mt-8 border-t border-slate-200/80 pt-6 text-xs text-slate-500">
          © {new Date().getFullYear()} TaskFlow. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
