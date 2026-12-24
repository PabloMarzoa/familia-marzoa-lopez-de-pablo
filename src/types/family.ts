export type Gender = 'male' | 'female' | 'other';
export type LinkStatus = 'confirmed' | 'proposed';
export type CardColor = 'green' | 'burgundy' | 'blue' | 'amber' | 'plum' | 'slate';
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
  lastName: string; // Primer apellido
  secondLastName?: string; // Segundo apellido
  firstSurnameItalic?: boolean;
  secondSurnameItalic?: boolean;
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
  fatherLinkProposed?: boolean;
  motherLinkProposed?: boolean;
  spouseIds: string[];
  proposedSpouseIds?: string[];
  siblingIds?: string[];
  isPrimaryChild?: boolean;
  isPrimaryCouple?: boolean;
  cardColor?: CardColor | null;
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

export const CARD_COLOR_OPTIONS: Array<{
  value: CardColor | '';
  label: string;
  swatch: string;
}> = [
  { value: '', label: 'Automático', swatch: '#3a4f49' },
  { value: 'green', label: 'Verde', swatch: '#2f6b53' },
  { value: 'burgundy', label: 'Borgoña', swatch: '#7a3345' },
  { value: 'blue', label: 'Azul', swatch: '#2e577d' },
  { value: 'amber', label: 'Ocre', swatch: '#8c6930' },
  { value: 'plum', label: 'Ciruela', swatch: '#5e4378' },
  { value: 'slate', label: 'Pizarra', swatch: '#525d66' },
];
