import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { FamilyTreeData } from './types/family';
import { fetchTree, updateTreeSettings } from './api/client';
import { TreeCanvas } from './components/TreeCanvas';
import { ProfileDrawer } from './components/ProfileDrawer';
import { AddPersonModal } from './components/AddPersonModal';

type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'marzoa-lopez-de-pablo-theme';

function getInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [hasManualTheme, setHasManualTheme] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' || saved === 'dark';
    } catch {
      return false;
    }
  });

  const [tree, setTree] = useState<FamilyTreeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);

  const [addModalConfig, setAddModalConfig] = useState<{
    open: boolean;
    linkPersonId?: string | null;
    linkRole?: 'father' | 'mother' | 'child' | 'sibling' | 'spouse' | '';
  }>({ open: false });

  // Sync theme attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Follow browser theme changes automatically unless the user toggled manually
  useEffect(() => {
    if (hasManualTheme) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      setTheme(e.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [hasManualTheme]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      setHasManualTheme(true);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Prevent browser-level pinch-zoom anywhere in the app so the header, drawer,
  // and controls always stay at 100% scale regardless of tree zoom.
  useEffect(() => {
    const preventBrowserPinch = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
      }
    };
    const preventSafariGesture = (e: Event) => {
      e.preventDefault();
    };
    window.addEventListener('wheel', preventBrowserPinch, { passive: false });
    document.addEventListener('gesturestart', preventSafariGesture, { passive: false });
    document.addEventListener('gesturechange', preventSafariGesture, { passive: false });
    document.addEventListener('gestureend', preventSafariGesture, { passive: false });
    return () => {
      window.removeEventListener('wheel', preventBrowserPinch);
      document.removeEventListener('gesturestart', preventSafariGesture);
      document.removeEventListener('gesturechange', preventSafariGesture);
      document.removeEventListener('gestureend', preventSafariGesture);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchTree()
      .then((data) => {
        if (!active) return;
        setTree(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'No se pudo cargar el árbol genealógico.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSetAsRoot = async (personId: string) => {
    try {
      const updated = await updateTreeSettings({ rootPersonId: personId });
      setTree(updated);
    } catch {
      // Handled gracefully
    }
  };

  if (loading) {
    return (
      <div className="w-full h-dvh canvas-dot-grid flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 mx-auto rounded-full border-2 border-[var(--text-accent)]/30 border-t-[var(--text-accent)] animate-spin" />
          <p className="font-heritage text-base text-[var(--text-muted)]">
            Cargando árbol genealógico…
          </p>
        </div>
      </div>
    );
  }

  if (error || !tree) {
    return (
      <div className="w-full h-dvh canvas-dot-grid flex items-center justify-center p-6">
        <div className="max-w-sm rounded-2xl bg-[var(--bg-surface)] border border-[#8c4343] p-5 text-center space-y-3 shadow-xl">
          <p className="font-heritage text-lg text-[var(--text-primary)]">
            Error al conectar con el servidor
          </p>
          <p className="text-sm text-[var(--text-muted)]">{error || 'Datos no disponibles.'}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] px-4 py-2 text-sm font-semibold"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const selectedPerson = selectedPersonId ? tree.people[selectedPersonId] : undefined;

  return (
    <div className="w-full h-dvh flex flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Fixed-scale App Header (name on left, theme icon on right, max-w 1200px centered) */}
      <header className="shrink-0 h-16 bg-[var(--bg-header)] border-b border-[var(--border-subtle)] backdrop-blur-md z-30 select-none">
        <div className="h-full max-w-[1200px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="h-10 w-10 rounded-xl bg-[var(--bg-card-root)] border border-[var(--border-root)] flex items-center justify-center text-[var(--text-accent)] shrink-0 shadow-inner"
            >
              <span className="font-heritage text-lg tracking-tight leading-none font-semibold">ML</span>
            </div>
            <h1 className="font-heritage text-xl sm:text-2xl font-medium tracking-wide text-[var(--text-primary)] truncate">
              {tree.familyName}
            </h1>
          </div>

          {/* Right Header Icons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark' ? 'Cambiar a modo claro (papiro)' : 'Cambiar a modo oscuro'
              }
              title={theme === 'dark' ? 'Modo claro (papiro)' : 'Modo oscuro'}
              className="h-10 w-10 rounded-xl bg-[var(--bg-badge)] border border-[var(--border-default)] hover:border-[var(--border-hover)] text-[var(--text-accent)] hover:bg-[var(--bg-pill-hover)] flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace: Tree Canvas + Always-Right Profile Drawer */}
      <main className="relative flex-1 min-h-0 overflow-hidden">
        <TreeCanvas
          tree={tree}
          selectedPersonId={selectedPersonId}
          onSelectPerson={(personId) => setSelectedPersonId(personId)}
          onQuickAddParent={(personId) => {
            const target = tree.people[personId];
            const nextRole = !target?.fatherId ? 'father' : 'mother';
            setAddModalConfig({ open: true, linkPersonId: personId, linkRole: nextRole });
          }}
          onOpenNewPersonModal={() => setAddModalConfig({ open: true })}
        />

        {selectedPerson && (
          <ProfileDrawer
            tree={tree}
            person={selectedPerson}
            onClose={() => setSelectedPersonId(null)}
            onTreeUpdated={(updated) => setTree(updated)}
            onSelectPerson={(id) => setSelectedPersonId(id)}
            onSetAsRoot={handleSetAsRoot}
            onAddRelative={(personId, role) =>
              setAddModalConfig({ open: true, linkPersonId: personId, linkRole: role })
            }
          />
        )}

        {addModalConfig.open && (
          <AddPersonModal
            tree={tree}
            defaultLinkPersonId={addModalConfig.linkPersonId}
            defaultLinkRole={addModalConfig.linkRole}
            onClose={() => setAddModalConfig({ open: false })}
            onCreated={(person, updatedTree) => {
              setTree(updatedTree);
              setAddModalConfig({ open: false });
              setSelectedPersonId(person.id);
            }}
          />
        )}
      </main>
    </div>
  );
}
