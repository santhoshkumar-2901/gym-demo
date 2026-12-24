import { ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { AuthUser } from '../lib/api';

export interface NavItem<T extends string> {
  id: T;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardShellProps<T extends string> {
  user: AuthUser;
  gymDisplayName?: string;
  roleLabel: string;
  navItems: NavItem<T>[];
  activeTab: T;
  onSelectTab: (tab: T) => void;
  onLogout: () => void;
  children: ReactNode;
}

export function DashboardShell<T extends string>({
  user,
  gymDisplayName,
  roleLabel,
  navItems,
  activeTab,
  onSelectTab,
  onLogout,
  children,
}: DashboardShellProps<T>) {
  const title = gymDisplayName || user.gymName;

  return (
    <div className="min-h-screen bg-[#F4F2F0] text-[#070709] lg:flex">
      {/* Desktop Obsidian Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-white/10 lg:bg-[#070709] lg:text-white">
        <div>
          <div className="flex items-center gap-3 border-b border-white/10 px-6 py-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#C8102E] font-display text-lg tracking-wider text-white">
              R
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-xl tracking-wide uppercase">{title}</p>
              <p className="text-[10px] font-bold tracking-[0.2em] text-[#C8102E] uppercase">
                {roleLabel}
              </p>
            </div>
          </div>

          <nav className="space-y-1 p-3" aria-label={`${roleLabel} navigation`}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-md px-3.5 text-left text-xs font-semibold tracking-wide transition-all ${
                    active
                      ? 'bg-[#C8102E] text-white shadow-sm'
                      : 'text-white/65 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center justify-between gap-2 rounded-md bg-white/5 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-white/50">{user.gymSlug}</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header & Scrollable Pill Nav */}
        <header className="sticky top-0 z-30 border-b border-black/8 bg-[#F4F2F0]/90 backdrop-blur-md lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#C8102E] font-display text-base text-white">
                R
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-lg uppercase">{title}</p>
                <p className="text-[10px] font-bold tracking-widest text-[#C8102E] uppercase">{roleLabel}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-black/10 bg-white px-3 text-xs font-semibold text-[#070709]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
          <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3" aria-label="Mobile navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#070709] text-white'
                      : 'bg-white text-[#6E6A68] border border-black/8'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
