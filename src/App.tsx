import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  Calculator,
  CalendarCheck,
  LayoutGrid,
  Menu,
  Package,
  Settings as SettingsIcon,
  Sprout,
  SunMedium,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { errorText, today, type Garden, type GardenSettings } from './model';
import { tasks } from './care-engine';
import { CloudStore, LocalStore, OfflineError, type GardenStore } from './data/store';
import { api } from './data/api';
import { Brand, BrandMark } from './ui/Brand';
import { TodayPage } from './pages/TodayPage';
import { PlantsPage } from './pages/PlantsPage';
import { JournalPage } from './pages/JournalPage';
import { SettingsPage, type Theme } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';
import { CareDialog, type CareRequest } from './pages/CareDialog';
import { CareCalendar } from './CareCalendar';
import { Planner } from './Planner';
import { UnitsContext } from './ui/LengthField';
import { GardenRecords } from './GardenRecords';
import { Inventory } from './Inventory';
import { Calculator as CalculatorPage } from './Calculator';

type Route = { page: string; id?: string };
const PAGES: { id: string; label: string; icon: LucideIcon; lede?: string }[] = [
  { id: 'today', label: 'Today', icon: SunMedium },
  { id: 'plants', label: 'Plants', icon: Sprout },
  {
    id: 'care',
    label: 'Care plan',
    icon: CalendarCheck,
    lede: 'Recurring reminders for watering, feeding and sprays. Reminders are prompts to check, not automatic instructions.',
  },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  {
    id: 'layout',
    label: 'Layout',
    icon: LayoutGrid,
    lede: 'Map your rooftop: add spots like the parapet or water-tank corner, then place each pot where it actually stands.',
  },
  {
    id: 'growth',
    label: 'Growth & harvest',
    icon: TrendingUp,
    lede: 'Track height over time and what each plant gives back.',
  },
  {
    id: 'inventory',
    label: 'Inventory',
    icon: Package,
    lede: 'Everything you buy or own for the garden. Add a purchase once: the stock and the spending are recorded together.',
  },
  {
    id: 'tools',
    label: 'Calculator',
    icon: Calculator,
    lede: 'Work out sprays, feeds, pot sizes and soil mixes before you pour or pot.',
  },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];
const MOBILE_TABS = ['today', 'plants', 'journal', 'inventory', 'more'];

const parseHash = (): Route => {
  const [page, id] = window.location.hash.replace(/^#\/?/, '').split('/');
  return {
    page: PAGES.some((p) => p.id === page) || page === 'more' ? page : 'today',
    id: id ? decodeURIComponent(id) : undefined,
  };
};

function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const on = () => setRoute(parseHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  /** Open a page. keepPlace leaves the scroll position alone, e.g. when a phone sheet opens over a list. */
  const go = useCallback((page: string, id?: string, keepPlace = false) => {
    window.location.hash = `/${page}${id ? '/' + encodeURIComponent(id) : ''}`;
    if (keepPlace) return;
    document.getElementById('main')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);
  return [route, go] as const;
}

function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('theme') as Theme) || 'system');
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#16120e' : '#213629');
    };
    apply();
    localStorage.setItem('theme', theme);
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  return [theme, setTheme] as const;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="auth-panel" style={{ minHeight: '100vh' }}>
        <div className="card" style={{ maxWidth: 480 }}>
          <BrandMark />
          <h2 style={{ margin: '12px 0 8px' }}>Something went wrong</h2>
          <p className="muted" style={{ marginBottom: 16 }}>
            Your data is safe. Reload the page; if this keeps happening, export a backup from Settings and
            report the message below.
          </p>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{this.state.error.message}</pre>
          <button className="btn" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}

function Splash({ text = 'Opening your garden…' }: { text?: string }) {
  return (
    <div className="auth-panel" style={{ minHeight: '100vh' }} role="status">
      <div style={{ textAlign: 'center' }}>
        <BrandMark className="brand-mark" />
        <p className="muted" style={{ marginTop: 12 }}>
          {text}
        </p>
      </div>
    </div>
  );
}

/** Chooses local or cloud storage and gates the app behind sign-in when cloud sync is configured. */
export function Root() {
  const [store, setStore] = useState<GardenStore | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);

  const open = useCallback(async () => {
    const session = await api.session();
    if (!session) {
      // No API reachable. Offline with a synced copy from an earlier visit: use it.
      const cloud = new CloudStore();
      setStore(localStorage.getItem('vaatika.cloud') ? cloud : new LocalStore());
    } else if (!session.enabled) setStore(new LocalStore());
    else if (!session.signedIn) setNeedsLogin(true);
    else {
      setNeedsLogin(false);
      setStore(new CloudStore());
    }
  }, []);
  useEffect(() => {
    void open();
  }, [open]);

  if (needsLogin) return <LoginPage onSignedIn={open} />;
  if (!store) return <Splash />;
  return (
    <Ledger
      key={store.mode}
      store={store}
      signOut={
        store instanceof CloudStore
          ? async () => {
              await store.sync().catch(() => undefined);
              await api.logout();
              store.clear();
              window.location.reload();
            }
          : undefined
      }
    />
  );
}

type Sync = 'local' | 'saved' | 'saving' | 'offline' | 'error';

function Ledger({ store, signOut }: { store: GardenStore; signOut?: () => void }) {
  const [data, setData] = useState<{ garden: Garden; settings: GardenSettings } | null>(null);
  const [loadError, setLoadError] = useState('');
  const [sync, setSync] = useState<Sync>(
    store.mode === 'cloud' ? (store.offline ? 'offline' : 'saved') : 'local',
  );
  const [syncError, setSyncError] = useState('');
  const [care, setCare] = useState<CareRequest | null>(null);
  const [route, go] = useRoute();
  const [theme, setTheme] = useTheme();
  const latest = useRef<Garden | null>(null);

  useEffect(() => {
    store.load().then(
      (d) => {
        if (store.offline) setSync('offline');
        latest.current = d.garden;
        setData(d);
      },
      (e) => setLoadError(errorText(e)),
    );
  }, [store]);

  const persist = useCallback(
    (next: Garden) => {
      setSync((s) => (s === 'local' ? 'local' : 'saving'));
      store.save(next).then(
        () => latest.current === next && setSync(store.mode === 'cloud' ? 'saved' : 'local'),
        (e) => {
          setSync(e instanceof OfflineError ? 'offline' : 'error');
          setSyncError(errorText(e));
        },
      );
    },
    [store],
  );
  // Back online: push whatever was saved on this device meanwhile.
  useEffect(() => {
    if (store.mode !== 'cloud') return;
    const retry = () => latest.current && persist(latest.current);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [store, persist]);
  const save = useCallback(
    (next: Garden) => {
      latest.current = next;
      setData((d) => (d ? { ...d, garden: next } : d));
      persist(next);
    },
    [persist],
  );
  const saveSettings = useCallback(
    (settings: GardenSettings) => {
      setData((d) => (d ? { ...d, settings } : d));
      store.saveSettings(settings).catch((e) => {
        setSync(e instanceof OfflineError ? 'offline' : 'error');
        setSyncError(errorText(e));
      });
    },
    [store],
  );
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (sync === 'saving' || sync === 'error') e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [sync]);

  if (loadError) return <Splash text={`Could not load your garden: ${loadError}`} />;
  if (!data) return <Splash />;
  const { garden: g, settings } = data;
  const dueCount = tasks(g, today(), 0).filter((t) => t.due <= today()).length;
  const page = PAGES.find((p) => p.id === route.page);
  const syncLabel = {
    local: 'Saved on this device',
    saved: 'Synced',
    saving: 'Saving…',
    offline: 'Offline, will sync',
    error: 'Not saved',
  }[sync];

  const nav = (ids: string[], className = 'nav-item') =>
    ids.map((id) => {
      const p = PAGES.find((x) => x.id === id) || { id: 'more', label: 'More', icon: Menu };
      const Icon = p.icon;
      return (
        <button
          key={id}
          className={className}
          aria-current={route.page === id ? 'page' : undefined}
          onClick={() => go(id)}
        >
          <Icon aria-hidden="true" />
          <span>{p.label}</span>
          {id === 'today' && dueCount > 0 && className === 'nav-item' && (
            <span className="nav-count">{dueCount}</span>
          )}
        </button>
      );
    });

  return (
    <UnitsContext.Provider value={settings.units ?? 'metric'}>
      <div className="shell">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <nav className="sidebar" aria-label="Main">
          <Brand />
          {nav(PAGES.map((p) => p.id))}
          <div className="sidebar-foot">
            <span className="sync" data-state={sync} role="status">
              {syncLabel}
            </span>
            <span>{settings.name}</span>
          </div>
        </nav>
        <main id="main" className="main content" tabIndex={-1}>
          <div className="mobile-head">
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BrandMark className="brand-mark" />
              <span className="brand-name" style={{ fontSize: 22 }}>
                Vaatika
              </span>
            </span>
            <span className="sync muted" data-state={sync} style={{ fontSize: 12 }}>
              {syncLabel}
            </span>
          </div>
          {sync === 'error' && (
            <div className="banner" role="alert">
              <span>Your last change was not saved: {syncError}</span>
              <button className="btn-sm" onClick={() => latest.current && persist(latest.current)}>
                Try again
              </button>
            </div>
          )}
          {route.page === 'today' && (
            <TodayPage
              garden={g}
              settings={settings}
              saveSettings={saveSettings}
              save={save}
              logCare={setCare}
              go={go}
            />
          )}
          {route.page === 'plants' && (
            <PlantsPage
              garden={g}
              save={save}
              selectedId={route.id}
              select={(id) => go('plants', id, window.innerWidth <= 980)}
              logCare={setCare}
              store={store}
            />
          )}
          {route.page === 'journal' && <JournalPage garden={g} save={save} logCare={setCare} />}
          {route.page === 'settings' && (
            <SettingsPage
              garden={g}
              settings={settings}
              saveSettings={saveSettings}
              save={save}
              theme={theme}
              setTheme={setTheme}
              store={store}
              signOut={signOut}
            />
          )}
          {route.page === 'more' && (
            <>
              <h1 className="page-title" style={{ marginBottom: 16 }}>
                More
              </h1>
              <div className="stack">
                {nav(['care', 'layout', 'growth', 'tools', 'settings'], 'btn btn-quiet')}
              </div>
            </>
          )}
          {page?.lede && !(route.page === 'tools' && route.id) && (
            <div className="page-head">
              <div>
                <p className="eyebrow">{settings.name}</p>
                <h1 className="page-title">{page.label}</h1>
                <p className="lede">{page.lede}</p>
              </div>
            </div>
          )}
          {route.page === 'care' && (
            <CareCalendar
              garden={g}
              save={save}
              prepare={(ids, activity, productId) => setCare({ plantIds: ids, activity, productId })}
            />
          )}
          {route.page === 'layout' && <Planner garden={g} save={save} openPlant={(id) => go('plants', id)} />}
          {route.page === 'growth' && <GardenRecords garden={g} save={save} />}
          {route.page === 'inventory' && <Inventory garden={g} save={save} />}
          {route.page === 'tools' && (
            <CalculatorPage garden={g} save={save} tool={route.id} open={(id) => go('tools', id)} />
          )}
          <CareDialog garden={g} request={care} onClose={() => setCare(null)} save={save} />
        </main>
        <nav className="tabbar" aria-label="Main">
          {nav(MOBILE_TABS)}
        </nav>
      </div>
    </UnitsContext.Provider>
  );
}
