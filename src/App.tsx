import { useEffect, useState } from 'react';
import { Moon, Sun, Upload, X } from 'lucide-react';
import type { FamilyTreeData } from './types/family';
import type { LayoutEdge, SpouseEdge } from './utils/treeLayout';
import { fetchTree, importTreeBackup, updatePerson, updateTreeSettings } from './api/client';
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

  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    peopleCount: number;
    data: unknown;
  } | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importMessage, setImportMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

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

  const handleToggleEdgeProposed = async (edge: LayoutEdge) => {
    if (!tree) return;
    const nextProposed = !edge.linkProposed;
    const payload =
      edge.linkType === 'father'
        ? { fatherLinkProposed: nextProposed }
        : edge.linkType === 'mother'
          ? { motherLinkProposed: nextProposed }
          : { fatherLinkProposed: nextProposed, motherLinkProposed: nextProposed };
    try {
      const res = await updatePerson(edge.childPersonId, payload);
      setTree(res.tree);
    } catch {
      // Handled gracefully
    }
  };

  const handleToggleSpouseProposed = async (se: SpouseEdge) => {
    if (!tree) return;
    const personA = tree.people[se.personAId];
    if (!personA) return;
    const current = new Set(personA.proposedSpouseIds || []);
    if (se.linkProposed) {
      current.delete(se.personBId);
    } else {
      current.add(se.personBId);
    }
    try {
      const res = await updatePerson(se.personAId, { proposedSpouseIds: Array.from(current) });
      setTree(res.tree);
    } catch {
      // Handled gracefully
    }
  };

  const handleRequestImportFile = async (file: File) => {
    setImportMessage(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { people?: Record<string, unknown> };
      if (!parsed || typeof parsed !== 'object' || !parsed.people || typeof parsed.people !== 'object') {
        setImportMessage({
          type: 'err',
          text: 'El archivo seleccionado no es una exportación válida del árbol.',
        });
        return;
      }
      const count = Object.keys(parsed.people).length;
      if (count === 0) {
        setImportMessage({ type: 'err', text: 'El archivo JSON no contiene perfiles.' });
        return;
      }
      setPendingImport({ fileName: file.name, peopleCount: count, data: parsed });
    } catch {
      setImportMessage({
        type: 'err',
        text: 'No se pudo leer el archivo JSON. Comprueba que tenga un formato válido.',
      });
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setImportBusy(true);
    try {
      const res = await importTreeBackup(pendingImport.data);
      setTree(res.tree);
      setSelectedPersonId(null);
      setPendingImport(null);
      setImportMessage({
        type: 'ok',
        text: `Importación completada (${res.importedCount} perfiles cargados).`,
      });
      window.setTimeout(() => {
        setImportMessage((curr) => (curr?.type === 'ok' ? null : curr));
      }, 4500);
    } catch (err) {
      setImportMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al importar el archivo.',
      });
      setPendingImport(null);
    } finally {
      setImportBusy(false);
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
        {importMessage && (
          <div
            role="status"
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium shadow-2xl border backdrop-blur-md ${
              importMessage.type === 'ok'
                ? 'bg-[#1c3329]/95 border-[#4b856b] text-[#d3f5e5]'
                : 'bg-[#361e1e]/95 border-[#8c4343] text-[#f7c8c8]'
            }`}
          >
            <span>{importMessage.text}</span>
            <button
              type="button"
              onClick={() => setImportMessage(null)}
              aria-label="Cerrar aviso"
              className="opacity-80 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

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
          onRequestImportFile={handleRequestImportFile}
          onToggleEdgeProposed={handleToggleEdgeProposed}
          onToggleSpouseProposed={handleToggleSpouseProposed}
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
        {pendingImport && (
          <div
            onClick={() => !importBusy && setPendingImport(null)}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-2xl overflow-hidden heritage-panel"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                  <Upload className="w-5 h-5 text-[var(--text-accent)]" />
                  <h2 className="font-heritage text-xl text-[var(--text-primary)]">
                    Importar copia de seguridad
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={importBusy}
                  onClick={() => setPendingImport(null)}
                  aria-label="Cerrar diálogo"
                  className="h-9 w-9 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                  Se importará el archivo{' '}
                  <strong className="text-[var(--text-primary)]">{pendingImport.fileName}</strong>{' '}
                  con <strong className="text-[var(--text-primary)]">{pendingImport.peopleCount}</strong>{' '}
                  {pendingImport.peopleCount === 1 ? 'perfil' : 'perfiles'}.
                </p>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  Esto sustituirá el árbol actual (se guardará automáticamente una copia previa de
                  seguridad en el volumen).
                </p>
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={importBusy}
                    onClick={() => setPendingImport(null)}
                    className="rounded-xl px-5 py-2.5 text-base text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={importBusy}
                    onClick={handleConfirmImport}
                    className="rounded-xl bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-60 text-[var(--btn-primary-text)] font-semibold px-6 py-2.5 text-base"
                  >
                    {importBusy ? 'Importando...' : 'Sí, importar'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
