import type { Person } from '../types/family';

interface PersonFullNameProps {
  person: Person;
}

export function PersonFullName({ person }: PersonFullNameProps) {
  const first = (person.firstName || '').trim();
  const s1 = (person.lastName || '').trim();
  const s2 = (person.secondLastName || '').trim();

  if (!first && !s1 && !s2) {
    return <>Sin nombre</>;
  }

  return (
    <>
      {first}
      {first && s1 ? ' ' : ''}
      {s1 ? <span className={person.firstSurnameItalic ? 'italic' : undefined}>{s1}</span> : null}
      {(first || s1) && s2 ? ' ' : ''}
      {s2 ? <span className={person.secondSurnameItalic ? 'italic' : undefined}>{s2}</span> : null}
    </>
  );
}
