import { CheckCircle2 } from 'lucide-react';
import { BENEFITS } from './landing-data';

export function BenefitsSection() {
  return (
    <section id="benefits" className="scroll-mt-20 border-t border-slate-200/80 bg-white py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
              Benefits
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Built for calm focus, not busywork
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Most productivity tools separate where you plan from where you track time. TaskFlow
              unifies both so every work session stays intentional and measurable.
            </p>
          </div>

          <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
            {BENEFITS.map((benefit, index) => (
              <div
                key={benefit.title}
                className={`rounded-2xl border border-slate-200/90 bg-slate-50/70 p-5 ${
                  index === BENEFITS.length - 1 ? 'sm:col-span-2' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                  <div>
                    <h3 className="text-sm font-semibold capitalize text-slate-950">
                      {benefit.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                      {benefit.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
