import {
  BarChart3,
  Bell,
  CheckSquare,
  Clock,
  LayoutDashboard,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

export interface FeatureItem {
  title: string;
  description: string;
  icon: LucideIcon;
  accent: string;
}

export const FEATURES: FeatureItem[] = [
  {
    title: 'Smart Task Management',
    description:
      'Create, search, filter by status or priority, and manage due dates across Pending, In Progress, and Completed stages without losing historical time records.',
    icon: CheckSquare,
    accent: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  },
  {
    title: 'Real-Time Time Tracking',
    description:
      'Start and stop a single focused timer on any active task. Elapsed time is backed by UTC database timestamps so your timer stays accurate across page reloads.',
    icon: Clock,
    accent: 'bg-violet-50 text-violet-600 border-violet-100',
  },
  {
    title: 'AI-Powered Task Suggestions',
    description:
      'Turn quick notes like "follow up with designer" into a clear title and actionable description using Gemini AI, ready to review before saving.',
    icon: Sparkles,
    accent: 'bg-fuchsia-50 text-fuchsia-600 border-fuchsia-100',
  },
  {
    title: 'Daily Productivity Dashboard',
    description:
      'See today’s total tracked time, daily goal progress, active task counts, and recent work sessions calibrated to your personal IANA timezone.',
    icon: LayoutDashboard,
    accent: 'bg-sky-50 text-sky-600 border-sky-100',
  },
  {
    title: 'Productivity Analytics',
    description:
      'Compare daily tracked hours across the week and inspect task-wise and priority-based time distribution across 7-day or 30-day windows.',
    icon: BarChart3,
    accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  },
  {
    title: 'Task Reminders',
    description:
      'Schedule task reminders with quick presets and receive timely in-app notifications with unread badge counts and one-click mark-read controls.',
    icon: Bell,
    accent: 'bg-amber-50 text-amber-600 border-amber-100',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Create Your Tasks.',
    description:
      'Add tasks in seconds with priorities and due dates—or type a quick note and let AI draft a structured title and description.',
  },
  {
    step: '02',
    title: 'Start Tracking.',
    description:
      'Click Start on any task to run a live timer. TaskFlow automatically moves Pending tasks to In Progress and saves every session to your time logs.',
  },
  {
    step: '03',
    title: 'Understand Your Productivity.',
    description:
      'Check your Daily Dashboard and weekly Analytics to see where your hours went, hit daily goals, and refine your work habits.',
  },
] as const;

export const BENEFITS = [
  {
    title: 'Better time management',
    description:
      'Know exactly how long deliverables take by linking every work session directly to its task.',
  },
  {
    title: 'Improved focus',
    description:
      'One active timer at a time keeps your attention anchored on a single priority instead of context-switching.',
  },
  {
    title: 'Organized tasks',
    description:
      'Filter by status, priority, or keyword and schedule reminders so nothing slips through the cracks.',
  },
  {
    title: 'Productivity insights',
    description:
      'Timezone-accurate daily and weekly summaries reveal patterns across days, priorities, and tasks.',
  },
  {
    title: 'Consistent work habits',
    description:
      'Configurable daily focus goals and visual progress bars turn steady deep work into a repeatable routine.',
  },
] as const;

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQS: FaqItem[] = [
  {
    question: 'What is TaskFlow?',
    answer:
      'TaskFlow is a full-stack task management and real-time time-tracking workspace. It brings together organized task lists, persistent start/stop session timers, editable time logs, task reminders, and daily and weekly productivity analytics in one place.',
  },
  {
    question: 'Can I track time on individual tasks?',
    answer:
      'Yes. Every active (non-completed) task has a Start and Stop control. TaskFlow enforces one active timer at a time to prevent overlapping sessions, stores UTC start/end timestamps in PostgreSQL, and totals your tracked time per task.',
  },
  {
    question: 'How does AI task generation work?',
    answer:
      'Inside the Create Task modal, you can enter a short natural-language note and click "Refine with AI". Our backend sends your prompt to Google Gemini and returns a suggested title and description for you to review or edit before saving.',
  },
  {
    question: 'Can I view daily productivity?',
    answer:
      'Yes. The Daily Dashboard displays your total time tracked for the day, progress toward your daily goal, pending/in-progress/completed counts, tasks worked on, and recent sessions—all calculated in your configured timezone.',
  },
  {
    question: 'Can I access TaskFlow on mobile?',
    answer:
      'Yes. TaskFlow features a fully responsive layout with a collapsible mobile navigation drawer, touch-friendly controls, and adaptive cards and charts that work smoothly across desktop, tablet, and mobile screens.',
  },
];

export const PREVIEW_TASKS = [
  {
    id: 'prev-1',
    title: 'Follow up with UI Designer',
    status: 'In Progress' as const,
    priority: 'High' as const,
    tracked: '1h 45m',
    isTracking: true,
  },
  {
    id: 'prev-2',
    title: 'Finalize Q4 sprint roadmap',
    status: 'Pending' as const,
    priority: 'Medium' as const,
    tracked: '45m',
    isTracking: false,
  },
  {
    id: 'prev-3',
    title: 'Review API security checklist',
    status: 'Completed' as const,
    priority: 'High' as const,
    tracked: '2h 10m',
    isTracking: false,
  },
];

export const PREVIEW_TIME_LOGS = [
  {
    id: 'log-1',
    task: 'Follow up with UI Designer',
    window: '09:30 AM – 10:45 AM',
    duration: '01:15:00',
  },
  {
    id: 'log-2',
    task: 'Review API security checklist',
    window: '11:00 AM – 12:10 PM',
    duration: '01:10:00',
  },
  {
    id: 'log-3',
    task: 'Finalize Q4 sprint roadmap',
    window: '02:00 PM – 02:45 PM',
    duration: '00:45:00',
  },
];

export const PREVIEW_WEEKLY_BARS = [
  { day: 'Mon', hours: 4.2, heightPct: 70 },
  { day: 'Tue', hours: 5.5, heightPct: 92 },
  { day: 'Wed', hours: 3.8, heightPct: 63 },
  { day: 'Thu', hours: 6.0, heightPct: 100 },
  { day: 'Fri', hours: 4.6, heightPct: 77 },
  { day: 'Sat', hours: 2.1, heightPct: 35 },
  { day: 'Sun', hours: 1.5, heightPct: 25 },
];
