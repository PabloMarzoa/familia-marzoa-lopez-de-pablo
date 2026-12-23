export type Gender = 'male' | 'female' | 'other';
export type LinkStatus = 'confirmed' | 'proposed';
export type DocumentCategory =
  | 'birth_certificate'
  | 'death_certificate'
  | 'marriage_certificate'
  | 'photo'
  | 'historical_doc'
  | 'other';

export interface PersonNote {
  id: string;
  date?: string;
  title?: string;
  content: string;
  source?: string;
  createdAt: string;
}

export interface PersonDocument {
  id: string;
  storedName: string;
  originalName: string;
  mimeType: string;
  size: number;
  title: string;
  category: DocumentCategory;
  date?: string;
  description?: string;
  uploadedAt: string;
}

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  birthDate?: string;
  birthPlace?: string;
  deathDate?: string;
  deathPlace?: string;
  occupation?: string;
  bio?: string;
  status: LinkStatus;
  fatherId?: string | null;
  motherId?: string | null;
  spouseIds: string[];
  siblingIds?: string[];
  isPrimaryChild?: boolean;
  photoDocumentId?: string | null;
  notes: PersonNote[];
  documents: PersonDocument[];
  updatedAt: string;
}

export interface FamilyTreeData {
  version: number;
  familyName: string;
  rootPersonId: string;
  people: Record<string, Person>;
  updatedAt: string;
}

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  birth_certificate: 'Partida de nacimiento / bautismo',
  death_certificate: 'Partida de defunción / entierro',
  marriage_certificate: 'Partida matrimonial',
  photo: 'Fotografía',
  historical_doc: 'Documento histórico',
  other: 'Otro documento',
};
