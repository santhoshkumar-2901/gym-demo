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
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C8102E] font-display text-lg tracking-wider text-white">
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
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-xs font-semibold tracking-wide transition-all ${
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
          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-white/50">{user.gymSlug}</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Native-Style Mobile App Top Bar */}
        <header className="sticky top-0 z-30 border-b border-black/8 bg-[#FFFFFF]/90 px-4 py-3 backdrop-blur-lg lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C8102E] font-display text-base text-white shadow-sm">
                R
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-lg leading-tight uppercase">{title}</p>
                <p className="text-[10px] font-bold tracking-widest text-[#C8102E] uppercase">
                  {roleLabel} · {user.name.split(' ')[0]}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-[#F4F2F0] text-[#070709] active:scale-95 transition-transform"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 pt-5 pb-28 sm:px-8 lg:py-8 lg:pb-10">
          {children}
        </main>

        {/* Native-Style Fixed Mobile Bottom Tab Bar */}
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-[#FFFFFF]/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-lg lg:hidden"
          aria-label="Mobile bottom navigation"
        >
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex min-h-[52px] min-w-[68px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-[10px] font-bold tracking-wide transition-all active:scale-95 ${
                    active ? 'text-[#C8102E]' : 'text-[#6E6A68]'
                  }`}
                >
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                      active ? 'bg-[#C8102E]/12 text-[#C8102E]' : ''
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
