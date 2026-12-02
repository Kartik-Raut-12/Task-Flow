import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function FinalCtaSection() {
  return (
    <section className="border-t border-slate-200/80 bg-white py-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 px-6 py-14 text-center shadow-xl shadow-indigo-600/20 sm:px-12">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Make Every Minute Count.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-indigo-100 leading-relaxed">
            Bring your tasks, time tracking, and productivity insights together with TaskFlow.
          </p>
          <div className="mt-8 flex justify-center">
            <Link
              to="/signup"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 shadow-md hover:bg-indigo-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Get Started Free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
