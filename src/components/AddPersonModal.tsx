import { useEffect, useMemo, useState } from 'react';
import { Link2, Search, UserPlus, X } from 'lucide-react';
import type { FamilyTreeData, Gender, LinkStatus, Person } from '../types/family';
import { createPerson, linkExistingPerson } from '../api/client';
import { formatLifespan, getFullName, getSpouses } from '../utils/treeLayout';

export type RelativeLinkRole = 'father' | 'mother' | 'child' | 'sibling' | 'spouse' | '';
type ModalMode = 'existing' | 'new';

interface AddPersonModalProps {
  tree: FamilyTreeData;
  defaultLinkPersonId?: string | null;
  defaultLinkRole?: RelativeLinkRole;
  onClose: () => void;
  onCreated: (person: Person, tree: FamilyTreeData) => void;
}

export function AddPersonModal({
  tree,
  defaultLinkPersonId = null,
  defaultLinkRole = '',
  onClose,
  onCreated,
}: AddPersonModalProps) {
  const hasCandidates = Object.keys(tree.people).length > 1;
  const initialMode: ModalMode =
    defaultLinkPersonId && defaultLinkRole === 'child' && hasCandidates ? 'existing' : 'new';

  const [mode, setMode] = useState<ModalMode>(initialMode);

  // New-person fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [secondLastName, setSecondLastName] = useState('');
  const [firstSurnameItalic, setFirstSurnameItalic] = useState(false);
  const [secondSurnameItalic, setSecondSurnameItalic] = useState(false);
  const [gender, setGender] = useState<Gender>(
    defaultLinkRole === 'mother' ? 'female' : defaultLinkRole === 'father' ? 'male' : 'male'
  );
  const [status, setStatus] = useState<LinkStatus>('confirmed');
  const [birthDate, setBirthDate] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [deathDate, setDeathDate] = useState('');

  // Existing-person selection fields
  const [existingSearch, setExistingSearch] = useState('');
  const [selectedExistingId, setSelectedExistingId] = useState('');

  // Relationship fields
  const [linkToPersonId, setLinkToPersonId] = useState(defaultLinkPersonId || '');
  const [linkRole, setLinkRole] = useState<Exclude<RelativeLinkRole, ''>>(
    (defaultLinkRole || 'child') as Exclude<RelativeLinkRole, ''>
  );
  const [otherParentId, setOtherParentId] = useState('');
  const [siblingFatherId, setSiblingFatherId] = useState('');
  const [siblingMotherId, setSiblingMotherId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const peopleList = useMemo(
    () =>
      Object.values(tree.people).sort((a, b) =>
        getFullName(a).localeCompare(getFullName(b))
      ),
    [tree.people]
  );

  const allKnownPlaces = useMemo(
    () =>
      Array.from(
        new Set(
          Object.values(tree.people)
            .flatMap((p) => [p.birthPlace?.trim(), p.deathPlace?.trim()])
            .filter((place): place is string => Boolean(place))
        )
      ).sort((a, b) => a.localeCompare(b, 'es')),
    [tree.people]
  );

  const linkedTarget = linkToPersonId ? tree.people[linkToPersonId] : undefined;

  const targetSpouses = useMemo(
    () => (linkedTarget ? getSpouses(tree, linkedTarget) : []),
    [tree, linkedTarget]
  );

  const targetSpouseIds = useMemo(
    () => new Set(targetSpouses.map((s) => s.id)),
    [targetSpouses]
  );

  // Order "other parent" options with the target's spouses at the very top
  const otherParentOptions = useMemo(() => {
    const others = peopleList.filter(
      (p) => p.id !== linkToPersonId && p.id !== selectedExistingId
    );
    const spousesFirst = others.filter((p) => targetSpouseIds.has(p.id));
    const rest = others.filter((p) => !targetSpouseIds.has(p.id));
    return { spousesFirst, rest };
  }, [peopleList, linkToPersonId, selectedExistingId, targetSpouseIds]);

  // Candidate existing people to link
  const existingCandidates = useMemo(() => {
    const query = existingSearch.trim().toLowerCase();
    return peopleList.filter((p) => {
      if (p.id === linkToPersonId) return false;
      if (query) {
        const hay =
          `${p.firstName} ${p.lastName} ${p.secondLastName || ''} ${p.birthPlace || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [peopleList, linkToPersonId, existingSearch]);

  // If user clears linkToPersonId, switch back to "new" mode
  useEffect(() => {
    if (!linkToPersonId && mode === 'existing') {
      setMode('new');
    }
  }, [linkToPersonId, mode]);

  // Sync default parent fields when role or target person changes
  useEffect(() => {
    if (linkRole === 'child' && linkedTarget) {
      // If the target has exactly 1 spouse, pre-select them; if 2+, let the user choose explicitly
      const spouses = getSpouses(tree, linkedTarget);
      setOtherParentId(spouses.length === 1 ? spouses[0].id : '');
    } else {
      setOtherParentId('');
    }

    if (linkRole === 'sibling' && linkedTarget) {
      setSiblingFatherId(linkedTarget.fatherId || '');
      setSiblingMotherId(linkedTarget.motherId || '');
    } else {
      setSiblingFatherId('');
      setSiblingMotherId('');
    }
  }, [linkRole, linkToPersonId, linkedTarget, tree]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'existing') {
      if (!linkToPersonId) {
        setError('Selecciona una persona destino para el vínculo.');
        return;
      }
      if (!selectedExistingId) {
        setError('Selecciona una persona existente de la lista o cambia a "Crear nueva persona".');
        return;
      }
      setSubmitting(true);
      try {
        const result = await linkExistingPerson({
          existingPersonId: selectedExistingId,
          linkToPersonId,
          linkRole,
          otherParentId: linkRole === 'child' && otherParentId ? otherParentId : undefined,
        });
        onCreated(result.person, result.tree);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al vincular la persona.');
        setSubmitting(false);
      }
      return;
    }

    if (!firstName.trim() && !lastName.trim() && !secondLastName.trim()) {
      setError('Introduce al menos un nombre o apellido.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await createPerson({
        firstName,
        lastName,
        secondLastName,
        firstSurnameItalic,
        secondSurnameItalic,
        gender,
        status,
        birthDate,
        birthPlace,
        deathDate,
        fatherId: linkRole === 'sibling' ? siblingFatherId || null : undefined,
        motherId: linkRole === 'sibling' ? siblingMotherId || null : undefined,
        linkToPersonId: linkToPersonId || undefined,
        linkRole: linkToPersonId && linkRole ? linkRole : undefined,
        otherParentId: linkRole === 'child' && otherParentId ? otherParentId : undefined,
      });
      onCreated(result.person, result.tree);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la persona.');
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]';
  const labelClass = 'block text-[15px] font-medium text-[var(--text-muted)] mb-1.5';

  const roleActionLabel: Record<Exclude<RelativeLinkRole, ''>, string> = {
    child: 'hijo/a',
    sibling: 'hermano/a',
    father: 'padre',
    mother: 'madre',
    spouse: 'pareja',
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-2xl overflow-hidden heritage-panel"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            {mode === 'existing' ? (
              <Link2 className="w-5 h-5 text-[var(--text-accent)]" />
            ) : (
              <UserPlus className="w-5 h-5 text-[var(--text-accent)]" />
            )}
            <h2 className="font-heritage text-2xl text-[var(--text-primary)]">
              {mode === 'existing'
                ? `Vincular ${roleActionLabel[linkRole]}`
                : 'Añadir persona al árbol'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diálogo"
            className="h-10 w-10 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 max-h-[84dvh] overflow-y-auto drawer-scroll"
        >
          {error && (
            <div className="rounded-xl bg-[#361e1e] border border-[#8c4343] px-4 py-2.5 text-sm text-[#f0b4b4]">
              {error}
            </div>
          )}

          {/* Mode Toggle: Link existing person vs Create new person */}
          {linkToPersonId && hasCandidates && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--bg-tab-track)] p-1 border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  setMode('existing');
                  setError(null);
                }}
                className={`rounded-lg py-2.5 px-3 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                  mode === 'existing'
                    ? 'bg-[var(--bg-tab-active)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Link2 className="w-4 h-4" />
                Seleccionar existente
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('new');
                  setError(null);
                }}
                className={`rounded-lg py-2.5 px-3 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                  mode === 'new'
                    ? 'bg-[var(--bg-tab-active)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Crear nueva persona
              </button>
            </div>
          )}

          {/* EXISTING PERSON PICKER MODE */}
          {mode === 'existing' ? (
            <div className="space-y-3.5">
              <div>
                <label className={labelClass}>
                  Elegir persona existente para vincular como {roleActionLabel[linkRole]}
                </label>
                <div className="relative mb-2">
                  <Search className="w-4.5 h-4.5 text-[var(--text-faint)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={existingSearch}
                    onChange={(e) => setExistingSearch(e.target.value)}
                    placeholder="Buscar por nombre o lugar..."
                    className={`${inputClass} pl-10`}
                  />
                </div>

                <div className="max-h-52 overflow-y-auto drawer-scroll rounded-xl border border-[var(--border-input)] bg-[var(--bg-input)] divide-y divide-[var(--border-subtle)]">
                  {existingCandidates.length === 0 ? (
                    <div className="p-4 text-center text-sm text-[var(--text-muted)] space-y-2">
                      <p>No hay personas que coincidan con la búsqueda.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('new');
                          if (existingSearch.trim()) setFirstName(existingSearch.trim());
                        }}
                        className="text-[var(--text-accent)] font-medium hover:underline"
                      >
                        + Crear nueva persona en su lugar
                      </button>
                    </div>
                  ) : (
                    existingCandidates.map((p) => {
                      const isSelected = selectedExistingId === p.id;
                      const lifespan = formatLifespan(p);
                      const isAlreadyChild =
                        linkRole === 'child' &&
                        (p.fatherId === linkToPersonId || p.motherId === linkToPersonId);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedExistingId(p.id)}
                          className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? 'bg-[var(--bg-card-selected)] text-[var(--text-primary)]'
                              : 'hover:bg-[var(--bg-pill-hover)]/60 text-[var(--text-secondary)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-heritage text-base font-medium text-[var(--text-primary)] truncate">
                              {getFullName(p)}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] truncate">
                              {[lifespan, p.birthPlace].filter(Boolean).join(' · ') || 'Sin fechas'}
                            </div>
                          </div>
                          <div className="shrink-0 flex items-center gap-1.5">
                            {isAlreadyChild && (
                              <span className="rounded-full bg-[var(--bg-badge)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                                Ya vinculado
                              </span>
                            )}
                            {isSelected && (
                              <span className="h-2.5 w-2.5 rounded-full bg-[var(--text-accent)]" />
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* CREATE NEW PERSON FORM */
            <>
              <div>
                <label className={labelClass}>Nombre *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ej. Manuel"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Primer apellido</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Ej. Marzoa"
                      className={`${inputClass} ${firstSurnameItalic ? 'italic' : ''}`}
                    />
                    <button
                      type="button"
                      onClick={() => setFirstSurnameItalic((v) => !v)}
                      title="Poner primer apellido en cursiva"
                      aria-label="Primer apellido en cursiva"
                      aria-pressed={firstSurnameItalic}
                      className={`h-12 w-11 shrink-0 rounded-xl border font-heritage italic text-lg font-semibold transition-colors ${
                        firstSurnameItalic
                          ? 'bg-[var(--btn-primary-bg)] border-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                          : 'bg-[var(--bg-input)] border-[var(--border-input)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      I
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Segundo apellido</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={secondLastName}
                      onChange={(e) => setSecondLastName(e.target.value)}
                      placeholder="Ej. López de Pablo"
                      className={`${inputClass} ${secondSurnameItalic ? 'italic' : ''}`}
                    />
                    <button
                      type="button"
                      onClick={() => setSecondSurnameItalic((v) => !v)}
                      title="Poner segundo apellido en cursiva"
                      aria-label="Segundo apellido en cursiva"
                      aria-pressed={secondSurnameItalic}
                      className={`h-12 w-11 shrink-0 rounded-xl border font-heritage italic text-lg font-semibold transition-colors ${
                        secondSurnameItalic
                          ? 'bg-[var(--btn-primary-bg)] border-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                          : 'bg-[var(--bg-input)] border-[var(--border-input)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      I
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Género</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className={inputClass}
                  >
                    <option value="male">Masculino</option>
                    <option value="female">Femenino</option>
                    <option value="other">Otro / Sin definir</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Estado</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as LinkStatus)}
                    className={inputClass}
                  >
                    <option value="confirmed">Confirmado</option>
                    <option value="proposed">Propuesta</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Nacimiento</label>
                  <input
                    type="text"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    placeholder="Ej. 1985, 1890-1895, antes de 1900..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Fallecimiento</label>
                  <input
                    type="text"
                    value={deathDate}
                    onChange={(e) => setDeathDate(e.target.value)}
                    placeholder="Texto libre (vacío si vive)"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Lugar de nacimiento</label>
                <input
                  type="text"
                  list="modal-birth-places"
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  placeholder="Ej. Lugo, Galicia"
                  className={inputClass}
                />
                <datalist id="modal-birth-places">
                  {allKnownPlaces.map((place) => (
                    <option key={place} value={place} />
                  ))}
                </datalist>
              </div>
            </>
          )}

          {/* Relationship linking */}
          <div className="pt-3.5 border-t border-[var(--border-subtle)] space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Vínculo con</label>
                <select
                  value={linkToPersonId}
                  onChange={(e) => setLinkToPersonId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">— Sin vincular —</option>
                  {peopleList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {getFullName(p)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Es su...</label>
                <select
                  value={linkRole}
                  disabled={!linkToPersonId}
                  onChange={(e) => setLinkRole(e.target.value as Exclude<RelativeLinkRole, ''>)}
                  className={`${inputClass} disabled:opacity-40`}
                >
                  <option value="child">Hijo / Hija</option>
                  <option value="sibling">Hermano / Hermana</option>
                  <option value="father">Padre</option>
                  <option value="mother">Madre</option>
                  <option value="spouse">Pareja / Cónyuge</option>
                </select>
              </div>
            </div>

            {/* Optional co-parent selector when adding a child (highlights target's spouses first!) */}
            {linkToPersonId && linkRole === 'child' && (
              <div>
                <label className={labelClass}>
                  Otro progenitor (opcional)
                  {targetSpouses.length > 1 && (
                    <span className="ml-1.5 text-xs font-normal text-[var(--text-accent)]">
                      · elige con qué pareja
                    </span>
                  )}
                </label>
                <select
                  value={otherParentId}
                  onChange={(e) => setOtherParentId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    — Solo colgar de {linkedTarget ? getFullName(linkedTarget) : 'este progenitor'}{' '}
                    —
                  </option>
                  {otherParentOptions.spousesFirst.length > 0 && (
                    <optgroup label="Parejas / Cónyuges">
                      {otherParentOptions.spousesFirst.map((p) => (
                        <option key={p.id} value={p.id}>
                          {getFullName(p)} (pareja)
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherParentOptions.rest.length > 0 && (
                    <optgroup label="Otras personas del árbol">
                      {otherParentOptions.rest.map((p) => (
                        <option key={p.id} value={p.id}>
                          {getFullName(p)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            )}

            {/* Pre-filled parents when adding a new sibling (editable for half-siblings) */}
            {mode === 'new' && linkToPersonId && linkRole === 'sibling' && linkedTarget && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Padre (heredado)</label>
                    <select
                      value={siblingFatherId}
                      onChange={(e) => setSiblingFatherId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">— Ninguno —</option>
                      {peopleList
                        .filter((p) => p.id !== linkToPersonId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {getFullName(p)}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Madre (heredada)</label>
                    <select
                      value={siblingMotherId}
                      onChange={(e) => setSiblingMotherId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">— Ninguna —</option>
                      {peopleList
                        .filter((p) => p.id !== linkToPersonId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {getFullName(p)}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  Se preseleccionan los progenitores de{' '}
                  <strong className="text-[var(--text-primary)]">{getFullName(linkedTarget)}</strong>.
                  Puedes dejar solo uno si es medio hermano/a.
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-5 py-3 text-base text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || (mode === 'existing' && !selectedExistingId)}
              className="rounded-xl bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-60 text-[var(--btn-primary-text)] font-semibold px-6 py-3 text-base"
            >
              {submitting
                ? 'Guardando...'
                : mode === 'existing'
                  ? 'Vincular y guardar'
                  : 'Crear y guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
