import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  Image as ImageIcon,
  MapPin,
  Plus,
  Save,
  Star,
  StickyNote,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CARD_COLOR_OPTIONS,
  DOCUMENT_CATEGORY_LABELS,
  type CardColor,
  type DocumentCategory,
  type FamilyTreeData,
  type Gender,
  type LinkStatus,
  type Person,
} from '../types/family';
import {
  addPersonNote,
  deletePerson,
  deletePersonDocument,
  deletePersonNote,
  getFileDownloadUrl,
  getFilePreviewUrl,
  updatePerson,
  uploadPersonDocument,
} from '../api/client';
import {
  compareByBirthDateAsc,
  formatFullLifespan,
  formatLifespan,
  getFullName,
  getSiblings,
  getSpouses,
} from '../utils/treeLayout';
import { PersonAvatar } from './PersonAvatar';
import { PersonFullName } from './PersonFullName';
import { TombstoneIcon } from './TombstoneIcon';

interface ProfileDrawerProps {
  tree: FamilyTreeData;
  person: Person;
  onClose: () => void;
  onTreeUpdated: (tree: FamilyTreeData) => void;
  onSelectPerson: (personId: string) => void;
  onSetAsRoot: (personId: string) => void;
  onAddRelative: (
    personId: string,
    role: 'father' | 'mother' | 'child' | 'sibling' | 'spouse'
  ) => void;
}

type DrawerTab = 'datos' | 'notas' | 'documentos';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ProfileDrawer({
  tree,
  person,
  onClose,
  onTreeUpdated,
  onSelectPerson,
  onSetAsRoot,
  onAddRelative,
}: ProfileDrawerProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>('datos');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeletePerson, setConfirmDeletePerson] = useState(false);

  // Form state for editing person details
  const [firstName, setFirstName] = useState(person.firstName);
  const [lastName, setLastName] = useState(person.lastName);
  const [secondLastName, setSecondLastName] = useState(person.secondLastName || '');
  const [firstSurnameItalic, setFirstSurnameItalic] = useState(Boolean(person.firstSurnameItalic));
  const [secondSurnameItalic, setSecondSurnameItalic] = useState(
    Boolean(person.secondSurnameItalic)
  );
  const [gender, setGender] = useState<Gender>(person.gender);
  const [status, setStatus] = useState<LinkStatus>(person.status);
  const [birthDate, setBirthDate] = useState(person.birthDate || '');
  const [birthPlace, setBirthPlace] = useState(person.birthPlace || '');
  const [deathDate, setDeathDate] = useState(person.deathDate || '');
  const [deathPlace, setDeathPlace] = useState(person.deathPlace || '');
  const [occupation, setOccupation] = useState(person.occupation || '');
  const [bio, setBio] = useState(person.bio || '');
  const [fatherId, setFatherId] = useState(person.fatherId || '');
  const [motherId, setMotherId] = useState(person.motherId || '');
  const [isPrimaryChild, setIsPrimaryChild] = useState(Boolean(person.isPrimaryChild));
  const [isPrimaryCouple, setIsPrimaryCouple] = useState(Boolean(person.isPrimaryCouple));
  const [cardColor, setCardColor] = useState<CardColor | ''>(person.cardColor || '');

  // Note creation form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDate, setNoteDate] = useState('');
  const [noteSource, setNoteSource] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Document upload form
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('historical_doc');
  const [docDate, setDocDate] = useState('');
  const [docDescription, setDocDescription] = useState('');
  const [docSetAsAvatar, setDocSetAsAvatar] = useState(false);

  // Sync form when selected person changes
  useEffect(() => {
    setFirstName(person.firstName);
    setLastName(person.lastName);
    setSecondLastName(person.secondLastName || '');
    setFirstSurnameItalic(Boolean(person.firstSurnameItalic));
    setSecondSurnameItalic(Boolean(person.secondSurnameItalic));
    setGender(person.gender);
    setStatus(person.status);
    setBirthDate(person.birthDate || '');
    setBirthPlace(person.birthPlace || '');
    setDeathDate(person.deathDate || '');
    setDeathPlace(person.deathPlace || '');
    setOccupation(person.occupation || '');
    setBio(person.bio || '');
    setFatherId(person.fatherId || '');
    setMotherId(person.motherId || '');
    setIsPrimaryChild(Boolean(person.isPrimaryChild));
    setIsPrimaryCouple(Boolean(person.isPrimaryCouple));
    setCardColor(person.cardColor || '');
    setConfirmDeletePerson(false);
    setFeedback(null);
  }, [person]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    if (type === 'ok') {
      window.setTimeout(() => {
        setFeedback((curr) => (curr?.text === text ? null : curr));
      }, 3000);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const result = await updatePerson(person.id, {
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
        deathPlace,
        occupation,
        bio,
        fatherId: fatherId || null,
        motherId: motherId || null,
        isPrimaryChild,
        isPrimaryCouple,
        cardColor: cardColor || null,
      });
      onTreeUpdated(result.tree);
      showToast('ok', 'Cambios guardados en el volumen persistente.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    setSaving(true);
    try {
      const result = await addPersonNote(person.id, {
        title: noteTitle,
        date: noteDate,
        source: noteSource,
        content: noteContent,
      });
      onTreeUpdated(result.tree);
      setNoteTitle('');
      setNoteDate('');
      setNoteSource('');
      setNoteContent('');
      showToast('ok', 'Nota añadida correctamente.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'No se pudo añadir la nota.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    setSaving(true);
    try {
      const result = await deletePersonNote(person.id, noteId);
      onTreeUpdated(result.tree);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al eliminar la nota.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile) return;
    setSaving(true);
    try {
      const result = await uploadPersonDocument(person.id, {
        file: docFile,
        title: docTitle || docFile.name,
        category: docCategory,
        date: docDate,
        description: docDescription,
        setAsAvatar: docSetAsAvatar,
      });
      onTreeUpdated(result.tree);
      setDocFile(null);
      setDocTitle('');
      setDocDate('');
      setDocDescription('');
      setDocSetAsAvatar(false);
      showToast('ok', 'Documento subido y guardado en el volumen.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al subir el documento.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    setSaving(true);
    try {
      const result = await deletePersonDocument(person.id, docId);
      onTreeUpdated(result.tree);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al eliminar el documento.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetAvatar = async (docId: string | null) => {
    setSaving(true);
    try {
      const result = await updatePerson(person.id, { photoDocumentId: docId });
      onTreeUpdated(result.tree);
      showToast('ok', docId ? 'Foto de perfil actualizada.' : 'Foto de perfil restablecida.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al actualizar la foto.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePrimaryChild = async (child: Person) => {
    setSaving(true);
    try {
      const nextVal = !child.isPrimaryChild;
      const result = await updatePerson(child.id, { isPrimaryChild: nextVal });
      onTreeUpdated(result.tree);
      showToast(
        'ok',
        nextVal
          ? `${getFullName(child)} marcado como hijo principal (centrado bajo los padres).`
          : `${getFullName(child)} ya no es hijo principal.`
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al actualizar.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleParentLinkProposed = async (
    childObj: Person,
    role: 'father' | 'mother'
  ) => {
    setSaving(true);
    try {
      const isCurrentlyProposed =
        role === 'father' ? Boolean(childObj.fatherLinkProposed) : Boolean(childObj.motherLinkProposed);
      const nextVal = !isCurrentlyProposed;
      const payload =
        role === 'father' ? { fatherLinkProposed: nextVal } : { motherLinkProposed: nextVal };
      const result = await updatePerson(childObj.id, payload);
      onTreeUpdated(result.tree);
      showToast(
        'ok',
        nextVal ? 'Relación marcada como provisional.' : 'Relación marcada como confirmada.'
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al actualizar la relación.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSpouseLinkProposed = async (spouseId: string) => {
    setSaving(true);
    try {
      const current = new Set(person.proposedSpouseIds || []);
      const isCurrentlyProposed =
        current.has(spouseId) || Boolean(tree.people[spouseId]?.proposedSpouseIds?.includes(person.id));
      if (isCurrentlyProposed) {
        current.delete(spouseId);
      } else {
        current.add(spouseId);
      }
      const result = await updatePerson(person.id, { proposedSpouseIds: Array.from(current) });
      onTreeUpdated(result.tree);
      showToast(
        'ok',
        !isCurrentlyProposed
          ? 'Matrimonio marcado como provisional.'
          : 'Matrimonio marcado como confirmado.'
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error al actualizar la relación.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePerson = async () => {
    setSaving(true);
    try {
      const result = await deletePerson(person.id);
      onTreeUpdated(result.tree);
      onClose();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'No se pudo eliminar.');
      setSaving(false);
    }
  };

  const handleRemoveSpouse = async (spouseId: string) => {
    setSaving(true);
    try {
      const nextSpouseIds = (person.spouseIds || []).filter((id) => id !== spouseId);
      const result = await updatePerson(person.id, { spouseIds: nextSpouseIds });
      onTreeUpdated(result.tree);
      showToast('ok', 'Vínculo de pareja eliminado.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'No se pudo eliminar el vínculo.');
    } finally {
      setSaving(false);
    }
  };

  const father = person.fatherId ? tree.people[person.fatherId] : undefined;
  const mother = person.motherId ? tree.people[person.motherId] : undefined;
  const spouses = getSpouses(tree, person);
  const siblings = getSiblings(tree, person);
  const children = Object.values(tree.people)
    .filter((p) => p.fatherId === person.id || p.motherId === person.id)
    .sort(compareByBirthDateAsc);
  const otherPeople = Object.values(tree.people)
    .filter((p) => p.id !== person.id)
    .sort((a, b) => getFullName(a).localeCompare(getFullName(b)));

  // Collect unique places already used in other cards for autocomplete suggestions
  const allKnownPlaces = Array.from(
    new Set(
      Object.values(tree.people)
        .flatMap((p) => [p.deathPlace?.trim(), p.birthPlace?.trim()])
        .filter((place): place is string => Boolean(place))
    )
  ).sort((a, b) => a.localeCompare(b, 'es'));

  const knownDeathPlaces = Array.from(
    new Set([
      ...Object.values(tree.people)
        .map((p) => p.deathPlace?.trim())
        .filter((place): place is string => Boolean(place))
        .sort((a, b) => a.localeCompare(b, 'es')),
      ...allKnownPlaces,
    ])
  );

  const certStatuses: Array<{ category: DocumentCategory; label: string }> = [
    { category: 'birth_certificate', label: 'Partida de nacimiento / bautismo' },
    { category: 'death_certificate', label: 'Partida de defunción / entierro' },
    { category: 'marriage_certificate', label: 'Partida matrimonial' },
  ];

  const isRoot = tree.rootPersonId === person.id;

  return (
    <>
      {/* Full-screen on mobile; fitted to the right side of the workspace on tablet/desktop */}
      <aside
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed inset-0 z-50 bg-[var(--bg-surface)] sm:bg-[var(--bg-surface-alpha)] border-[var(--border-default)] shadow-[0_24px_60px_rgba(0,0,0,0.4)] backdrop-blur-xl flex flex-col overflow-hidden h-dvh w-screen rounded-none border-0 sm:absolute sm:z-40 sm:inset-auto sm:top-3 sm:bottom-3 sm:right-3 sm:h-auto sm:max-h-[calc(100%-1.5rem)] sm:w-[460px] sm:max-w-[calc(100%-1.5rem)] lg:w-[520px] sm:rounded-2xl sm:border heritage-panel"
      >
        {/* Top Bar */}
        <div className="shrink-0 flex items-center justify-between px-5 pt-4 sm:pt-3.5 pb-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              Perfil
            </span>
            {person.status === 'proposed' ? (
              <span className="rounded-full bg-[var(--edge-proposed)]/15 border border-[var(--edge-proposed)]/45 px-3 py-0.5 text-sm font-medium text-[var(--text-proposed)]">
                Propuesta
              </span>
            ) : (
              <span className="rounded-full bg-[var(--edge-confirmed)]/20 border border-[var(--edge-confirmed)]/40 px-3 py-0.5 text-sm font-medium text-[var(--text-confirmed)]">
                Confirmado
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de perfil"
            className="h-9 w-9 rounded-xl border border-[var(--border-default)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

      {/* Identity Header */}
      <div className="shrink-0 px-5 py-3.5 bg-[var(--bg-surface-alt)]/75 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-3.5">
          <PersonAvatar person={person} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="font-heritage text-2xl leading-tight font-medium text-[var(--text-primary)] truncate">
              <PersonFullName person={person} />
            </h2>
            <p className="text-[15px] text-[var(--text-muted)] mt-1 break-words">
              {person.birthDate?.trim() || (
                <span className="text-[#d45555] font-medium">nacimiento</span>
              )}
              {' – '}
              {person.deathDate?.trim() || (
                <span className="text-[#d45555] font-medium">muerte</span>
              )}
            </p>
            {person.birthPlace && (
              <p className="flex items-center gap-1.5 text-[15px] text-[var(--text-faint)] mt-1 truncate">
                <MapPin className="w-4 h-4 text-[var(--text-accent-soft)] shrink-0" />
                <span className="truncate">{person.birthPlace}</span>
              </p>
            )}
            {(person.deathPlace?.trim() || person.deathDate?.trim()) && (
              <p className="flex items-center gap-1.5 text-[15px] text-[var(--text-faint)] mt-0.5 truncate">
                <TombstoneIcon className="w-4 h-4 text-[var(--text-accent-soft)] shrink-0" />
                <span
                  className={`truncate ${
                    person.deathPlace?.trim() ? '' : 'text-[#d45555] font-medium'
                  }`}
                >
                  {person.deathPlace?.trim() || 'Desconocido'}
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2.5 mt-4">
          <button
            type="button"
            disabled={isRoot}
            onClick={() => onSetAsRoot(person.id)}
            className={`flex-1 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              isRoot
                ? 'bg-[var(--bg-badge)] text-[var(--text-faint)] cursor-default'
                : 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-hover)]'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            {isRoot ? 'Persona inicial' : 'Ver ascendencia'}
          </button>

          <button
            type="button"
            onClick={() => onAddRelative(person.id, !father ? 'father' : !mother ? 'mother' : 'child')}
            className="rounded-xl px-3.5 py-2.5 text-sm font-medium border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--text-accent)] hover:text-[var(--text-accent)] transition-colors flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            Añadir familiar
          </button>
        </div>

        {/* Section Tabs */}
        <div className="grid grid-cols-3 gap-1.5 mt-4 rounded-xl bg-[var(--bg-tab-track)] p-1 border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setActiveTab('datos')}
            className={`rounded-lg py-2.5 text-[15px] font-medium transition-colors ${
              activeTab === 'datos'
                ? 'bg-[var(--bg-tab-active)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Ficha
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notas')}
            className={`rounded-lg py-2.5 text-[15px] font-medium transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === 'notas'
                ? 'bg-[var(--bg-tab-active)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <StickyNote className="w-4 h-4" />
            Notas ({person.notes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('documentos')}
            className={`rounded-lg py-2.5 text-[15px] font-medium transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === 'documentos'
                ? 'bg-[var(--bg-tab-active)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FileText className="w-4 h-4" />
            Docs ({person.documents.length})
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mx-5 mt-3 rounded-lg px-3 py-2 text-xs flex items-center gap-2 border ${
            feedback.type === 'ok'
              ? 'bg-[#1c3329] border-[#4b856b] text-[#a7e3c7]'
              : 'bg-[#361e1e] border-[#8c4343] text-[#f0b4b4]'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain drawer-scroll px-4 sm:px-5 py-3.5 space-y-4">
        {activeTab === 'datos' && (
          <>
            {/* Parents Quick Navigation */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Padres
                </h3>
                <div className="flex items-center gap-1.5">
                  {!father && (
                    <button
                      type="button"
                      onClick={() => onAddRelative(person.id, 'father')}
                      className="text-[15px] text-[var(--text-accent)] hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Padre
                    </button>
                  )}
                  {!mother && (
                    <button
                      type="button"
                      onClick={() => onAddRelative(person.id, 'mother')}
                      className="text-[15px] text-[var(--text-accent)] hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Madre
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                {father && (
                  <div className="w-full rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)] px-3 py-2 flex items-center gap-2 transition-colors">
                    <button
                      type="button"
                      onClick={() => onSelectPerson(father.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                    >
                      <PersonAvatar person={father} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="font-heritage text-[17px] text-[var(--text-primary)] truncate">
                          {getFullName(father)}
                        </div>
                        <div className="text-sm text-[var(--text-muted)]">
                          Padre {formatLifespan(father) ? `· ${formatLifespan(father)}` : ''}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--text-faint)] shrink-0" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleToggleParentLinkProposed(person, 'father')}
                      title={
                        person.fatherLinkProposed
                          ? 'Relación provisional · clic para confirmar'
                          : 'Relación confirmada · clic para marcar como provisional'
                      }
                      className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        person.fatherLinkProposed
                          ? 'border-dashed border-[var(--edge-proposed)] text-[var(--edge-proposed)] bg-[var(--edge-proposed)]/10'
                          : 'border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--edge-proposed)] hover:text-[var(--edge-proposed)]'
                      }`}
                    >
                      {person.fatherLinkProposed ? 'Provisional' : 'Confirmada'}
                    </button>
                  </div>
                )}

                {mother && (
                  <div className="w-full rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)] px-3 py-2 flex items-center gap-2 transition-colors">
                    <button
                      type="button"
                      onClick={() => onSelectPerson(mother.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                    >
                      <PersonAvatar person={mother} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="font-heritage text-[17px] text-[var(--text-primary)] truncate">
                          {getFullName(mother)}
                        </div>
                        <div className="text-sm text-[var(--text-muted)]">
                          Madre {formatLifespan(mother) ? `· ${formatLifespan(mother)}` : ''}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--text-faint)] shrink-0" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleToggleParentLinkProposed(person, 'mother')}
                      title={
                        person.motherLinkProposed
                          ? 'Relación provisional · clic para confirmar'
                          : 'Relación confirmada · clic para marcar como provisional'
                      }
                      className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        person.motherLinkProposed
                          ? 'border-dashed border-[var(--edge-proposed)] text-[var(--edge-proposed)] bg-[var(--edge-proposed)]/10'
                          : 'border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--edge-proposed)] hover:text-[var(--edge-proposed)]'
                      }`}
                    >
                      {person.motherLinkProposed ? 'Provisional' : 'Confirmada'}
                    </button>
                  </div>
                )}

                {!father && !mother && (
                  <p className="text-xs text-[var(--text-faint)] italic">
                    Sin progenitores registrados todavía.
                  </p>
                )}
              </div>
            </section>

            {/* Spouses / Partners Quick Navigation */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Parejas / Cónyuges ({spouses.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onAddRelative(person.id, 'spouse')}
                  className="text-[15px] font-medium text-[var(--text-accent)] hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Pareja
                </button>
              </div>

              {spouses.length > 0 ? (
                <div className="space-y-1.5">
                  {spouses.map((sp) => {
                    const sharedChildrenCount = children.filter(
                      (c) =>
                        (c.fatherId === person.id && c.motherId === sp.id) ||
                        (c.motherId === person.id && c.fatherId === sp.id)
                    ).length;
                    const isExplicitSpouse = person.spouseIds?.includes(sp.id);
                    const isSpouseProposed = Boolean(
                      person.proposedSpouseIds?.includes(sp.id) ||
                        sp.proposedSpouseIds?.includes(person.id)
                    );

                    return (
                      <div
                        key={sp.id}
                        className="w-full rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)] px-3 py-2 flex items-center gap-2 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPerson(sp.id)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          <PersonAvatar person={sp} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="font-heritage text-[17px] text-[var(--text-primary)] truncate">
                              {getFullName(sp)}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] truncate">
                              {[
                                formatLifespan(sp),
                                sharedChildrenCount > 0
                                  ? `${sharedChildrenCount} ${sharedChildrenCount === 1 ? 'hijo/a en común' : 'hijos en común'}`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'Pareja'}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[var(--text-faint)] shrink-0" />
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleToggleSpouseLinkProposed(sp.id)}
                          title={
                            isSpouseProposed
                              ? 'Matrimonio provisional · clic para confirmar'
                              : 'Matrimonio confirmado · clic para marcar como provisional'
                          }
                          className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            isSpouseProposed
                              ? 'border-dashed border-[var(--edge-proposed)] text-[var(--edge-proposed)] bg-[var(--edge-proposed)]/10'
                              : 'border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--edge-proposed)] hover:text-[var(--edge-proposed)]'
                          }`}
                        >
                          {isSpouseProposed ? 'Provisional' : 'Confirmada'}
                        </button>
                        {isExplicitSpouse && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleRemoveSpouse(sp.id)}
                            title="Desvincular pareja"
                            aria-label={`Desvincular pareja ${getFullName(sp)}`}
                            className="p-1.5 rounded-lg text-[var(--text-faint)] hover:text-[#e59898] hover:bg-[#361e1e]/60 transition-colors shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[var(--text-faint)] italic">
                  Sin parejas registradas todavía.
                </p>
              )}
            </section>

            {/* Siblings Quick Navigation (sorted oldest -> youngest) */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Hermanos ({siblings.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onAddRelative(person.id, 'sibling')}
                  className="text-[15px] font-medium text-[var(--text-accent)] hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Hermano/a
                </button>
              </div>

              {siblings.length > 0 ? (
                <div className="space-y-1.5">
                  {siblings.map((sib) => (
                    <button
                      key={sib.id}
                      type="button"
                      onClick={() => onSelectPerson(sib.id)}
                      className="w-full rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)] px-3 py-2 flex items-center gap-2.5 text-left transition-colors"
                    >
                      <PersonAvatar person={sib} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="font-heritage text-[17px] text-[var(--text-primary)] truncate">
                          {getFullName(sib)}
                        </div>
                        {formatLifespan(sib) && (
                          <div className="text-sm text-[var(--text-muted)]">
                            {formatLifespan(sib)}
                          </div>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--text-faint)]" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[var(--text-faint)] italic">
                  Sin hermanos registrados todavía.
                </p>
              )}
            </section>

            {/* Children Quick Navigation (sorted oldest -> youngest) */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Descendientes directos ({children.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onAddRelative(person.id, 'child')}
                  className="text-[15px] font-medium text-[var(--text-accent)] hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Hijo/a
                </button>
              </div>
              {children.length > 0 ? (
                <div className="space-y-1.5">
                  {children.map((child) => {
                    const otherParentId =
                      child.fatherId === person.id ? child.motherId : child.fatherId;
                    const otherParent = otherParentId ? tree.people[otherParentId] : undefined;
                    const childLinkRole: 'father' | 'mother' =
                      child.fatherId === person.id ? 'father' : 'mother';
                    const isChildLinkProposed =
                      childLinkRole === 'father'
                        ? Boolean(child.fatherLinkProposed)
                        : Boolean(child.motherLinkProposed);
                    return (
                      <div
                        key={child.id}
                        className="w-full rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)] px-3 py-2 flex items-center gap-2 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPerson(child.id)}
                          className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                        >
                          <PersonAvatar person={child} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-heritage text-[17px] text-[var(--text-primary)] truncate">
                                {getFullName(child)}
                              </span>
                              {child.isPrimaryChild && (
                                <span className="shrink-0 rounded-full bg-[var(--text-accent)]/15 border border-[var(--text-accent)]/40 px-2 py-0.5 text-[11px] font-semibold text-[var(--text-accent)]">
                                  Principal
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-[var(--text-muted)] truncate">
                              {[
                                formatLifespan(child),
                                otherParent && spouses.length > 1
                                  ? `con ${getFullName(otherParent)}`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[var(--text-faint)] shrink-0" />
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleToggleParentLinkProposed(child, childLinkRole)}
                          title={
                            isChildLinkProposed
                              ? 'Relación provisional · clic para confirmar'
                              : 'Relación confirmada · clic para marcar como provisional'
                          }
                          className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            isChildLinkProposed
                              ? 'border-dashed border-[var(--edge-proposed)] text-[var(--edge-proposed)] bg-[var(--edge-proposed)]/10'
                              : 'border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--edge-proposed)] hover:text-[var(--edge-proposed)]'
                          }`}
                        >
                          {isChildLinkProposed ? 'Provisional' : 'Confirmada'}
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleTogglePrimaryChild(child)}
                          title={
                            child.isPrimaryChild
                              ? 'Quitar como hijo principal'
                              : 'Marcar como hijo principal (centrado bajo los padres)'
                          }
                          aria-label={
                            child.isPrimaryChild
                              ? 'Quitar como hijo principal'
                              : 'Marcar como hijo principal'
                          }
                          className={`h-9 w-9 shrink-0 rounded-lg flex items-center justify-center transition-colors ${
                            child.isPrimaryChild
                              ? 'text-[var(--text-accent)] bg-[var(--text-accent)]/12'
                              : 'text-[var(--text-faint)] hover:text-[var(--text-accent)] hover:bg-[var(--bg-pill-hover)]'
                          }`}
                        >
                          <Star
                            className="w-4.5 h-4.5"
                            fill={child.isPrimaryChild ? 'currentColor' : 'none'}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[var(--text-faint)] italic">
                  Sin hijos registrados todavía.
                </p>
              )}
            </section>

            {/* Editable Person Form */}
            <form onSubmit={handleSaveDetails} className="space-y-3.5 pt-2 border-t border-[var(--border-subtle)]">
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text-accent)]">
                Editar ficha
              </h3>

              <div>
                <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">
                  Nombre
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">
                    Primer apellido
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Ej. Marzoa"
                      className={`w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)] ${
                        firstSurnameItalic ? 'italic' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setFirstSurnameItalic((v) => !v)}
                      title="Poner primer apellido en cursiva"
                      aria-label="Primer apellido en cursiva"
                      aria-pressed={firstSurnameItalic}
                      className={`h-12 w-11 shrink-0 rounded-lg border font-heritage italic text-lg font-semibold transition-colors ${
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
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">
                    Segundo apellido
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={secondLastName}
                      onChange={(e) => setSecondLastName(e.target.value)}
                      placeholder="Ej. López de Pablo"
                      className={`w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)] ${
                        secondSurnameItalic ? 'italic' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setSecondSurnameItalic((v) => !v)}
                      title="Poner segundo apellido en cursiva"
                      aria-label="Segundo apellido en cursiva"
                      aria-pressed={secondSurnameItalic}
                      className={`h-12 w-11 shrink-0 rounded-lg border font-heritage italic text-lg font-semibold transition-colors ${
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

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Género</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
                  >
                    <option value="male">Masculino</option>
                    <option value="female">Femenino</option>
                    <option value="other">Otro / Sin definir</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Estado del vínculo</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as LinkStatus)}
                    className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
                  >
                    <option value="confirmed">Confirmado</option>
                    <option value="proposed">Propuesta (por verificar)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Fecha nacimiento</label>
                  <input
                    type="text"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    placeholder="Texto libre (ej. 1928, 1890-1895, antes de 1900...)"
                    className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Lugar nacimiento</label>
                  <input
                    type="text"
                    list="drawer-birth-places"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    placeholder="Ej. Bóveda, Lugo"
                    className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
                  />
                  <datalist id="drawer-birth-places">
                    {allKnownPlaces.map((place) => (
                      <option key={place} value={place} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Fecha fallecimiento</label>
                  <input
                    type="text"
                    value={deathDate}
                    onChange={(e) => setDeathDate(e.target.value)}
                    placeholder="Texto libre (vacío si vive)"
                    className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Lugar fallecimiento</label>
                  <input
                    type="text"
                    list="drawer-death-places"
                    value={deathPlace}
                    onChange={(e) => setDeathPlace(e.target.value)}
                    placeholder="Ej. Lugo, Galicia"
                    className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
                  />
                  <datalist id="drawer-death-places">
                    {knownDeathPlaces.map((place) => (
                      <option key={place} value={place} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Profesión / Rol</label>
                <input
                  type="text"
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  placeholder="Ej. Carpintero, maestra..."
                  className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
                />
              </div>

              <div>
                <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Biografía / Resumen</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Resumen biográfico, anécdotas o contexto familiar..."
                  className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)] resize-y"
                />
              </div>

              {/* Link existing parents */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Vincular padre</label>
                  <select
                    value={fatherId}
                    onChange={(e) => setFatherId(e.target.value)}
                    className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
                  >
                    <option value="">— Ninguno —</option>
                    {otherPeople.map((p) => (
                      <option key={p.id} value={p.id}>
                        {getFullName(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-1.5">Vincular madre</label>
                  <select
                    value={motherId}
                    onChange={(e) => setMotherId(e.target.value)}
                    className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
                  >
                    <option value="">— Ninguna —</option>
                    {otherPeople.map((p) => (
                      <option key={p.id} value={p.id}>
                        {getFullName(p)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Card color palette selector */}
              <div>
                <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-2">
                  Color de la tarjeta
                </label>
                <div className="flex flex-wrap gap-2">
                  {CARD_COLOR_OPTIONS.map((opt) => {
                    const active = cardColor === opt.value;
                    return (
                      <button
                        key={opt.value || 'default'}
                        type="button"
                        onClick={() => setCardColor(opt.value)}
                        className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium border transition-colors ${
                          active
                            ? 'bg-[var(--bg-tab-active)] border-[var(--text-accent)] text-[var(--text-primary)] shadow-sm'
                            : 'bg-[var(--bg-input)] border-[var(--border-input)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary child toggle (centers this person beneath their parents) */}
              <label className="flex items-center gap-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3.5 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPrimaryChild}
                  onChange={(e) => setIsPrimaryChild(e.target.checked)}
                  className="h-4.5 w-4.5 rounded accent-[#e0c696]"
                />
                <span className="text-[15px] text-[var(--text-primary)] leading-snug">
                  Hijo principal{' '}
                  <span className="text-[15px] text-[var(--text-muted)]">
                    (centrado debajo de sus padres, hermanos a los lados)
                  </span>
                </span>
              </label>

              {/* Primary couple toggle (pins both spouses to the closest inner edges of their sibling rows) */}
              <label className="flex items-center gap-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3.5 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPrimaryCouple}
                  onChange={(e) => setIsPrimaryCouple(e.target.checked)}
                  className="h-4.5 w-4.5 rounded accent-[#e0c696]"
                />
                <span className="text-[15px] text-[var(--text-primary)] leading-snug">
                  Matrimonio principal{' '}
                  <span className="text-[15px] text-[var(--text-muted)]">
                    (coloca a ambos cónyuges en los extremos más cercanos de sus hermanos)
                  </span>
                </span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-60 text-[var(--btn-primary-text)] font-semibold text-base py-3.5 flex items-center justify-center gap-2 transition-colors"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </form>

            {/* Certificates Checklist with direct upload action */}
            <section className="pt-4 border-t border-[var(--border-subtle)]">
              <h3 className="text-[15px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-3">
                Certificados
              </h3>
              <div className="space-y-2.5">
                {certStatuses.map((cert) => {
                  const matched = person.documents.find((d) => d.category === cert.category);
                  return (
                    <div
                      key={cert.category}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] px-4 py-3 text-base"
                    >
                      <span className="text-[var(--text-primary)] leading-snug">{cert.label}</span>
                      {matched ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab('documentos')}
                          className="shrink-0 rounded-lg bg-[var(--edge-confirmed)]/20 border border-[var(--edge-confirmed)]/40 px-3 py-1.5 text-sm font-semibold text-[var(--text-confirmed)] hover:underline"
                        >
                          Ver adjunto
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDocCategory(cert.category);
                            setDocTitle(cert.label);
                            setActiveTab('documentos');
                          }}
                          className="shrink-0 rounded-lg bg-[var(--bg-badge)] border border-[var(--border-default)] hover:border-[var(--text-accent)] px-3 py-1.5 text-sm font-medium text-[var(--text-accent)] flex items-center gap-1.5 transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          Adjuntar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Danger Zone: Delete Person (in-app confirmation) */}
            {Object.keys(tree.people).length > 1 && (
              <section className="pt-4 border-t border-[var(--border-subtle)]">
                {!confirmDeletePerson ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeletePerson(true)}
                    className="w-full rounded-xl border border-[#b85454]/45 hover:border-[#d66363] bg-[#b85454]/10 hover:bg-[#b85454]/18 px-4 py-3 text-base font-medium text-[#d45f5f] flex items-center justify-center gap-2 transition-colors"
                  >
                    <Trash2 className="w-4.5 h-4.5" />
                    Eliminar esta persona del árbol
                  </button>
                ) : (
                  <div className="rounded-xl bg-[#311b1b] border border-[#8c4343] p-4 space-y-3">
                    <p className="text-base text-[#f5d0d0] leading-relaxed">
                      ¿Eliminar a <strong>{getFullName(person)}</strong> y todos sus archivos adjuntos?
                    </p>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleDeletePerson}
                        className="rounded-xl bg-[#c44d4d] hover:bg-[#d65b5b] text-white px-5 py-2.5 text-sm font-semibold"
                      >
                        Sí, eliminar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePerson(false)}
                        className="rounded-xl bg-[var(--bg-pill-hover)] hover:bg-[var(--bg-card-selected)] text-[var(--text-secondary)] px-5 py-2.5 text-sm font-medium"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        )}

        {/* TAB 2: NOTES */}
        {activeTab === 'notas' && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddNote}
              className="rounded-xl bg-[var(--bg-surface-alt)] border border-[var(--border-subtle)] p-3.5 space-y-2.5"
            >
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text-accent)]">
                Nueva nota o apunte histórico
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Título (opcional)"
                  className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
                />
                <input
                  type="text"
                  value={noteDate}
                  onChange={(e) => setNoteDate(e.target.value)}
                  placeholder="Fecha / Año (ej. 1948)"
                  className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
                />
              </div>

              <textarea
                rows={3}
                required
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Escribe aquí la nota, historia familiar, transcripción o dato de investigación..."
                className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)] resize-y"
              />

              <input
                type="text"
                value={noteSource}
                onChange={(e) => setNoteSource(e.target.value)}
                placeholder="Fuente (ej. Registro Civil, Archivo Diocesano, Tradición oral)"
                className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
              />

              {/* Card color palette selector */}
              <div>
                <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-2">
                  Color de la tarjeta
                </label>
                <div className="flex flex-wrap gap-2">
                  {CARD_COLOR_OPTIONS.map((opt) => {
                    const active = cardColor === opt.value;
                    return (
                      <button
                        key={opt.value || 'default'}
                        type="button"
                        onClick={() => setCardColor(opt.value)}
                        className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium border transition-colors ${
                          active
                            ? 'bg-[var(--bg-tab-active)] border-[var(--text-accent)] text-[var(--text-primary)] shadow-sm'
                            : 'bg-[var(--bg-input)] border-[var(--border-input)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary child toggle (centers this person beneath their parents) */}
              <label className="flex items-center gap-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3.5 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPrimaryChild}
                  onChange={(e) => setIsPrimaryChild(e.target.checked)}
                  className="h-4.5 w-4.5 rounded accent-[#e0c696]"
                />
                <span className="text-[15px] text-[var(--text-primary)] leading-snug">
                  Hijo principal{' '}
                  <span className="text-[15px] text-[var(--text-muted)]">
                    (centrado debajo de sus padres, hermanos a los lados)
                  </span>
                </span>
              </label>

              <button
                type="submit"
                disabled={saving || !noteContent.trim()}
                className="w-full rounded-xl bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-50 text-[var(--btn-primary-text)] font-semibold text-base py-3 flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Añadir nota
              </button>
            </form>

            <div className="space-y-3">
              {person.notes.length === 0 ? (
                <p className="text-base text-[var(--text-muted)] text-center py-6">
                  Aún no hay notas para esta persona.
                </p>
              ) : (
                person.notes.map((note) => (
                  <article
                    key={note.id}
                    className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {note.date && (
                          <span className="inline-block text-sm font-semibold text-[var(--text-accent)] mr-2">
                            {note.date}
                          </span>
                        )}
                        {note.title && (
                          <span className="font-heritage text-lg text-[var(--text-primary)] font-medium">
                            {note.title}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        title="Eliminar nota"
                        className="text-[var(--text-muted)] hover:text-[#e59898] p-1"
                      >
                        <Trash2 className="w-4.5 h-4.5" />
                      </button>
                    </div>
                    <p className="text-base leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                      {note.content}
                    </p>
                    {note.source && (
                      <div className="text-sm font-medium text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                        Fuente · {note.source}
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: DOCUMENTS */}
        {activeTab === 'documentos' && (
          <div className="space-y-4">
            <form
              onSubmit={handleUploadDocument}
              className="rounded-xl bg-[var(--bg-surface-alt)] border border-[var(--border-subtle)] p-3.5 space-y-2.5"
            >
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text-accent)]">
                Adjuntar documento o fotografía
              </h3>

              <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-default)] hover:border-[var(--text-accent)] bg-[var(--bg-input)] px-4 py-5 cursor-pointer transition-colors text-center">
                <Upload className="w-6 h-6 text-[var(--text-accent)] mb-2" />
                <span className="text-base font-medium text-[var(--text-primary)]">
                  {docFile ? docFile.name : 'Seleccionar archivo (PDF, JPG, PNG, WEBP, TXT)'}
                </span>
                <span className="text-sm text-[var(--text-muted)] mt-1">
                  Máximo 15 MB · Guardado en volumen persistente
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const selected = e.target.files?.[0] || null;
                    setDocFile(selected);
                    if (selected && !docTitle) {
                      setDocTitle(selected.name.replace(/\.[^.]+$/, ''));
                    }
                  }}
                />
              </label>

              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Título del documento (ej. Partida de nacimiento 1928)"
                className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                  className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] focus:outline-none focus:border-[var(--text-accent)]"
                >
                  {(Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {DOCUMENT_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={docDate}
                  onChange={(e) => setDocDate(e.target.value)}
                  placeholder="Fecha (opcional)"
                  className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)]"
                />
              </div>

              <textarea
                rows={2}
                value={docDescription}
                onChange={(e) => setDocDescription(e.target.value)}
                placeholder="Descripción o transcripción breve (opcional)"
                className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-input)] px-3.5 py-3 text-base text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--text-accent)] resize-y"
              />

              {docFile && docFile.type.startsWith('image/') && (
                <label className="flex items-center gap-2.5 text-sm text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={docSetAsAvatar}
                    onChange={(e) => setDocSetAsAvatar(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#e0c696]"
                  />
                  Usar esta imagen como retrato en la tarjeta
                </label>
              )}

              {/* Card color palette selector */}
              <div>
                <label className="block text-[15px] font-medium text-[var(--text-muted)] mb-2">
                  Color de la tarjeta
                </label>
                <div className="flex flex-wrap gap-2">
                  {CARD_COLOR_OPTIONS.map((opt) => {
                    const active = cardColor === opt.value;
                    return (
                      <button
                        key={opt.value || 'default'}
                        type="button"
                        onClick={() => setCardColor(opt.value)}
                        className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium border transition-colors ${
                          active
                            ? 'bg-[var(--bg-tab-active)] border-[var(--text-accent)] text-[var(--text-primary)] shadow-sm'
                            : 'bg-[var(--bg-input)] border-[var(--border-input)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary child toggle (centers this person beneath their parents) */}
              <label className="flex items-center gap-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] px-3.5 py-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPrimaryChild}
                  onChange={(e) => setIsPrimaryChild(e.target.checked)}
                  className="h-4.5 w-4.5 rounded accent-[#e0c696]"
                />
                <span className="text-[15px] text-[var(--text-primary)] leading-snug">
                  Hijo principal{' '}
                  <span className="text-[15px] text-[var(--text-muted)]">
                    (centrado debajo de sus padres, hermanos a los lados)
                  </span>
                </span>
              </label>

              <button
                type="submit"
                disabled={saving || !docFile}
                className="w-full rounded-xl bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] disabled:opacity-50 text-[var(--btn-primary-text)] font-semibold text-base py-3 flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4" />
                {saving ? 'Subiendo...' : 'Subir documento'}
              </button>
            </form>

            {/* Attached Documents List */}
            <div className="space-y-3">
              {person.documents.length === 0 ? (
                <p className="text-base text-[var(--text-muted)] text-center py-6">
                  No hay documentos ni fotografías adjuntas todavía.
                </p>
              ) : (
                person.documents.map((doc) => {
                  const isImage = doc.mimeType.startsWith('image/');
                  const isAvatar = person.photoDocumentId === doc.id;
                  return (
                    <article
                      key={doc.id}
                      className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-3 space-y-2"
                    >
                      {isImage && (
                        <div className="rounded-lg overflow-hidden bg-[var(--bg-input)] border border-[var(--border-subtle)] max-h-44 flex items-center justify-center">
                          <img
                            src={getFilePreviewUrl(doc.storedName)}
                            alt={doc.title}
                            className="w-full max-h-44 object-contain"
                          />
                        </div>
                      )}

                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isImage ? (
                              <ImageIcon className="w-3.5 h-3.5 text-[#c9ad7c] shrink-0" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-[var(--text-doc-badge)] shrink-0" />
                            )}
                            <span className="text-base font-medium text-[var(--text-primary)] truncate">
                              {doc.title}
                            </span>
                          </div>
                          <div className="text-sm text-[var(--text-muted)] mt-0.5">
                            {DOCUMENT_CATEGORY_LABELS[doc.category]}
                            {doc.date ? ` · ${doc.date}` : ''} · {formatBytes(doc.size)}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isImage && (
                            <button
                              type="button"
                              onClick={() => handleSetAvatar(isAvatar ? null : doc.id)}
                              title={isAvatar ? 'Quitar como retrato' : 'Usar como retrato'}
                              className={`p-1 rounded transition-colors ${
                                isAvatar
                                  ? 'text-[#e0c696]'
                                  : 'text-[var(--text-faint)] hover:text-[#e0c696]'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" fill={isAvatar ? 'currentColor' : 'none'} />
                            </button>
                          )}
                          <a
                            href={getFileDownloadUrl(doc.storedName)}
                            download={doc.originalName}
                            title="Descargar archivo"
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDeleteDocument(doc.id)}
                            title="Eliminar documento"
                            className="p-1 rounded text-[var(--text-faint)] hover:text-[#e59898]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {doc.description && (
                        <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                          {doc.description}
                        </p>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
      </aside>
    </>
  );
}
