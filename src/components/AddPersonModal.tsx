import { useEffect, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import type { FamilyTreeData, Gender, LinkStatus, Person } from '../types/family';
import { createPerson } from '../api/client';
import { getFullName } from '../utils/treeLayout';

export type RelativeLinkRole = 'father' | 'mother' | 'child' | 'sibling' | 'spouse' | '';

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
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<Gender>(
    defaultLinkRole === 'mother' ? 'female' : defaultLinkRole === 'father' ? 'male' : 'male'
  );
  const [status, setStatus] = useState<LinkStatus>('confirmed');
  const [birthDate, setBirthDate] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [linkToPersonId, setLinkToPersonId] = useState(defaultLinkPersonId || '');
  const [linkRole, setLinkRole] = useState<Exclude<RelativeLinkRole, ''>>(
    (defaultLinkRole || 'child') as Exclude<RelativeLinkRole, ''>
  );
  const [otherParentId, setOtherParentId] = useState('');
  const [siblingFatherId, setSiblingFatherId] = useState('');
  const [siblingMotherId, setSiblingMotherId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const peopleList = Object.values(tree.people).sort((a, b) =>
    getFullName(a).localeCompare(getFullName(b))
  );

  const linkedTarget = linkToPersonId ? tree.people[linkToPersonId] : undefined;

  // Sync default parent fields when role or target person changes
  useEffect(() => {
    setOtherParentId('');
    if (linkRole === 'sibling' && linkedTarget) {
      setSiblingFatherId(linkedTarget.fatherId || '');
      setSiblingMotherId(linkedTarget.motherId || '');
    } else {
      setSiblingFatherId('');
      setSiblingMotherId('');
    }
  }, [linkRole, linkToPersonId, linkedTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() && !lastName.trim()) {
      setError('Introduce al menos un nombre o apellido.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await createPerson({
        firstName,
        lastName,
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
            <UserPlus className="w-5 h-5 text-[var(--text-accent)]" />
            <h2 className="font-heritage text-2xl text-[var(--text-primary)]">
              Añadir persona al árbol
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <div>
              <label className={labelClass}>Apellidos</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Ej. Marzoa López de Pablo"
                className={inputClass}
              />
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
                placeholder="Ej. 1985-04-12 o 1985"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Fallecimiento</label>
              <input
                type="text"
                value={deathDate}
                onChange={(e) => setDeathDate(e.target.value)}
                placeholder="Vacío si vive"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Lugar de nacimiento</label>
            <input
              type="text"
              value={birthPlace}
              onChange={(e) => setBirthPlace(e.target.value)}
              placeholder="Ej. Lugo, Galicia"
              className={inputClass}
            />
          </div>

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

            {/* Optional co-parent selector when adding a child */}
            {linkToPersonId && linkRole === 'child' && (
              <div>
                <label className={labelClass}>Otro progenitor (opcional)</label>
                <select
                  value={otherParentId}
                  onChange={(e) => setOtherParentId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    — Solo colgar de {linkedTarget ? getFullName(linkedTarget) : 'este progenitor'}{' '}
                    —
                  </option>
                  {peopleList
                    .filter((p) => p.id !== linkToPersonId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {getFullName(p)}
                        {linkedTarget?.spouseIds.includes(p.id) ? ' (pareja)' : ''}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Pre-filled parents when adding a sibling (editable for half-siblings) */}
            {linkToPersonId && linkRole === 'sibling' && linkedTarget && (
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
              disabled={submitting}
              className="rounded-xl bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-60 text-[var(--btn-primary-text)] font-semibold px-6 py-3 text-base"
            >
              {submitting ? 'Guardando...' : 'Crear y guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
