import * as Dialog from '@radix-ui/react-dialog';
import { roleLabels } from '@eiscms/shared';
import {
  Activity,
  BarChart3,
  BookMarked,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  FileChartColumn,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  UserCog,
  Users,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Brand } from '../features/session';
import { formatDate, useRecord, type Profile } from '../lib/api';
import { Button, cn } from './ui';

type NavItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  access?: 'admin' | 'assessment' | 'teacher';
};
const groups: { name: string; items: NavItem[] }[] = [
  { name: 'Workspace', items: [{ label: 'Overview', path: '/', icon: LayoutDashboard }] },
  {
    name: 'Academic management',
    items: [
      { label: 'Students', path: '/students', icon: Users },
      { label: 'Sections', path: '/sections', icon: BookOpen, access: 'admin' },
      { label: 'Subjects', path: '/subjects', icon: BookMarked, access: 'admin' },
      { label: 'Competencies', path: '/competencies', icon: Target, access: 'admin' },
    ],
  },
  {
    name: 'Classroom monitoring',
    items: [
      { label: 'Behavioral observations', path: '/observations', icon: Activity },
      {
        label: 'Formative assessments',
        path: '/assessments',
        icon: ClipboardList,
        access: 'assessment',
      },
    ],
  },
  {
    name: 'Decision support',
    items: [
      { label: 'Learning gaps', path: '/learning-gaps', icon: Target, access: 'assessment' },
      { label: 'Recommendations', path: '/recommendations', icon: Sparkles, access: 'assessment' },
      { label: 'Interventions', path: '/interventions', icon: ListChecks, access: 'assessment' },
      { label: 'Reassessments', path: '/reassessments', icon: ClipboardCheck, access: 'assessment' },
    ],
  },
  {
    name: 'Resources',
    items: [{ label: 'Activity library', path: '/activities', icon: BookMarked, access: 'assessment' }],
  },
  {
    name: 'Reports',
    items: [
      {
        label: 'Academic performance',
        path: '/reports/academic-performance',
        icon: BarChart3,
        access: 'assessment',
      },
      {
        label: 'Intervention timeliness',
        path: '/reports/intervention-timeliness',
        icon: Clock3,
        access: 'assessment',
      },
      {
        label: 'Academic progress',
        path: '/reports/academic-progress',
        icon: FileChartColumn,
        access: 'assessment',
      },
      {
        label: 'Observation report',
        path: '/reports/behavioral-observations',
        icon: FileChartColumn,
        access: 'teacher',
      },
    ],
  },
  {
    name: 'Administration',
    items: [
      { label: 'Users and assignments', path: '/users', icon: UserCog, access: 'admin' },
      { label: 'Educational rules', path: '/rules', icon: Settings2, access: 'admin' },
      { label: 'System settings', path: '/settings', icon: Waves, access: 'admin' },
      { label: 'Audit log', path: '/audit', icon: ShieldCheck, access: 'admin' },
    ],
  },
];

export function Workspace({
  profile,
  signOut,
  children,
}: {
  profile: Profile;
  signOut: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const logo = useRecord<string | null>('/school-logo');
  const { pathname } = useLocation();
  const visible = groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        ({ access }) =>
          access === undefined ||
          (access === 'admin' && profile.role === 'administrator') ||
          (access === 'assessment' && profile.role !== 'subject_teacher') ||
          (access === 'teacher' && profile.role === 'subject_teacher'),
      ),
    }))
    .filter((group) => group.items.length);
  const matching = visible
    .flatMap((group) => group.items)
    .find(({ path }) => pathname === path || pathname.startsWith(path + '/'));
  const label = matching?.label ?? (pathname.startsWith('/reports') ? 'Reports' : 'Workspace');
  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  const navigation = (
    <nav className="min-h-0 flex-1 overflow-auto px-3.5 pb-5" aria-label="Workspace navigation">
      {visible.map(({ name, items }) => (
        <div key={name} className="mb-4 last:mb-0">
          <p className="px-3 pb-1.5 text-[.67rem] font-bold tracking-[.075em] text-muted uppercase">
            {name}
          </p>
          {items.map(({ label, icon: Icon, path }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  'nav-link flex min-h-8 items-center gap-2.5 rounded-lg px-3 py-1.5 text-[.8rem] leading-tight font-medium text-muted',
                  isActive && 'bg-surface-container font-semibold text-ink',
                )
              }
            >
              <Icon size={15} strokeWidth={1.8} aria-hidden="true" /> {label}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
  const account = (
    <div className="flex items-center gap-2.5 border-t border-line px-4 py-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-container text-xs font-bold text-ink">
        {initials}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold">{profile.name}</p>
        <p className="text-[.67rem] leading-tight text-muted">{roleLabels[profile.role]}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="size-8 min-h-8"
        aria-label="Sign out"
        onClick={signOut}
      >
        <LogOut size={16} />
      </Button>
    </div>
  );

  return (
    <div className="workspace min-h-dvh lg:grid lg:grid-cols-[14.75rem_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-surface focus:p-3"
      >
        Skip to content
      </a>
      <aside className="sidebar sticky top-0 hidden h-dvh flex-col border-r border-line bg-paper lg:flex">
        <Link to="/" className="block px-5 pt-6 pb-6">
          <Brand logo={logo.data} />
        </Link>
        {navigation}
        {account}
      </aside>
      <div className="min-w-0">
        <div className="topbar flex min-h-15 items-center justify-between gap-3 border-b border-line bg-background px-4 sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-2 text-sm text-muted">
            <Dialog.Root open={open} onOpenChange={setOpen}>
              <Dialog.Trigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="mr-1 lg:hidden"
                  aria-label="Open navigation"
                >
                  <Menu size={20} />
                </Button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="modal-overlay" />
                <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(19rem,88vw)] flex-col bg-paper pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] border-r border-line">
                  <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
                  <Dialog.Description className="sr-only">Choose a page or sign out.</Dialog.Description>
                  <div className="flex items-center justify-between gap-3 px-4 py-5">
                    <Brand logo={logo.data} />
                    <Dialog.Close asChild>
                      <Button variant="ghost" size="icon" aria-label="Close navigation">
                        <X size={18} />
                      </Button>
                    </Dialog.Close>
                  </div>
                  {navigation}
                  {account}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <Link to="/" className="hidden truncate sm:inline">
              {profile.settings.school_name}
            </Link>
            <ChevronRight size={13} className="hidden shrink-0 sm:block" aria-hidden="true" />
            <span className="truncate font-semibold text-ink">{label}</span>
          </div>
          {profile.settings.demo ? (
            <span className="shrink-0 rounded-full bg-surface-container px-2.5 py-1 text-xs font-semibold text-text-secondary">
              Demo workspace
            </span>
          ) : (
            <span className="hidden text-xs text-muted sm:block">
              {formatDate(new Date().toISOString(), profile.settings.timezone)}
            </span>
          )}
        </div>
        <main
          id="main-content"
          className="main-content mx-auto w-full max-w-[91rem] px-4 pt-7 pb-10 sm:px-7 lg:px-9 lg:pt-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
