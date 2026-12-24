import type { DocumentCategory, FamilyTreeData, Person } from '../types/family';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = 'Error de comunicación con el servidor.';
    try {
      const data = await res.json();
      if (data && typeof data.error === 'string') {
        message = data.error;
      }
    } catch {
      // Ignore JSON parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function fetchTree(): Promise<FamilyTreeData> {
  const res = await fetch('/api/tree', { cache: 'no-store' });
  return handleResponse<FamilyTreeData>(res);
}

export async function importTreeBackup(
  payload: unknown
): Promise<{ tree: FamilyTreeData; importedCount: number }> {
  const res = await fetch('/api/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{ tree: FamilyTreeData; importedCount: number }>(res);
}

export async function updateTreeSettings(payload: {
  rootPersonId?: string;
  familyName?: string;
}): Promise<FamilyTreeData> {
  const res = await fetch('/api/tree/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<FamilyTreeData>(res);
}

export async function createPerson(payload: {
  firstName: string;
  lastName: string;
  secondLastName?: string;
  firstSurnameItalic?: boolean;
  secondSurnameItalic?: boolean;
  gender: Person['gender'];
  status?: Person['status'];
  birthDate?: string;
  birthPlace?: string;
  deathDate?: string;
  deathPlace?: string;
  occupation?: string;
  bio?: string;
  fatherId?: string | null;
  motherId?: string | null;
  linkToPersonId?: string;
  linkRole?: 'father' | 'mother' | 'child' | 'sibling' | 'spouse';
  otherParentId?: string;
}): Promise<{ person: Person; tree: FamilyTreeData }> {
  const res = await fetch('/api/people', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{ person: Person; tree: FamilyTreeData }>(res);
}

export async function linkExistingPerson(payload: {
  existingPersonId: string;
  linkToPersonId: string;
  linkRole: 'father' | 'mother' | 'child' | 'sibling' | 'spouse';
  otherParentId?: string;
}): Promise<{ person: Person; tree: FamilyTreeData }> {
  const res = await fetch('/api/people/link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{ person: Person; tree: FamilyTreeData }>(res);
}

export async function updatePerson(
  personId: string,
  payload: Partial<
    Pick<
      Person,
      | 'firstName'
      | 'lastName'
      | 'secondLastName'
      | 'firstSurnameItalic'
      | 'secondSurnameItalic'
      | 'gender'
      | 'status'
      | 'birthDate'
      | 'birthPlace'
      | 'deathDate'
      | 'deathPlace'
      | 'occupation'
      | 'bio'
      | 'fatherId'
      | 'motherId'
      | 'fatherLinkProposed'
      | 'motherLinkProposed'
      | 'spouseIds'
      | 'proposedSpouseIds'
      | 'isPrimaryChild'
      | 'isPrimaryCouple'
      | 'cardColor'
      | 'photoDocumentId'
    >
  >
): Promise<{ person: Person; tree: FamilyTreeData }> {
  const res = await fetch(`/api/people/${encodeURIComponent(personId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{ person: Person; tree: FamilyTreeData }>(res);
}

export async function deletePerson(personId: string): Promise<{ tree: FamilyTreeData }> {
  const res = await fetch(`/api/people/${encodeURIComponent(personId)}`, {
    method: 'DELETE',
  });
  return handleResponse<{ tree: FamilyTreeData }>(res);
}

export async function addPersonNote(
  personId: string,
  payload: { date?: string; title?: string; content: string; source?: string }
): Promise<{ tree: FamilyTreeData }> {
  const res = await fetch(`/api/people/${encodeURIComponent(personId)}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<{ tree: FamilyTreeData }>(res);
}

export async function deletePersonNote(
  personId: string,
  noteId: string
): Promise<{ tree: FamilyTreeData }> {
  const res = await fetch(
    `/api/people/${encodeURIComponent(personId)}/notes/${encodeURIComponent(noteId)}`,
    { method: 'DELETE' }
  );
  return handleResponse<{ tree: FamilyTreeData }>(res);
}

export async function uploadPersonDocument(
  personId: string,
  payload: {
    file: File;
    title: string;
    category: DocumentCategory;
    date?: string;
    description?: string;
    setAsAvatar?: boolean;
  }
): Promise<{ tree: FamilyTreeData }> {
  const form = new FormData();
  form.append('file', payload.file);
  form.append('title', payload.title);
  form.append('category', payload.category);
  if (payload.date) form.append('date', payload.date);
  if (payload.description) form.append('description', payload.description);
  if (payload.setAsAvatar) form.append('setAsAvatar', 'true');

  const res = await fetch(`/api/people/${encodeURIComponent(personId)}/documents`, {
    method: 'POST',
    body: form,
  });
  return handleResponse<{ tree: FamilyTreeData }>(res);
}

export async function deletePersonDocument(
  personId: string,
  docId: string
): Promise<{ tree: FamilyTreeData }> {
  const res = await fetch(
    `/api/people/${encodeURIComponent(personId)}/documents/${encodeURIComponent(docId)}`,
    { method: 'DELETE' }
  );
  return handleResponse<{ tree: FamilyTreeData }>(res);
}

export function getFilePreviewUrl(storedName: string): string {
  return `/api/files/${encodeURIComponent(storedName)}?preview=1`;
}

export function getFileDownloadUrl(storedName: string): string {
  return `/api/files/${encodeURIComponent(storedName)}`;
}
