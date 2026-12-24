import type { Person } from '../types/family';

interface PersonFullNameProps {
  person: Person;
  /** Render first name on its own top line(s) and surnames below (wrapping cleanly between 1st and 2nd surname) */
  stacked?: boolean;
}

export function PersonFullName({ person, stacked = false }: PersonFullNameProps) {
  const first = (person.firstName || '').trim();
  const s1 = (person.lastName || '').trim();
  const s2 = (person.secondLastName || '').trim();

  if (!first && !s1 && !s2) {
    return <>Sin nombre</>;
  }

  if (stacked) {
    return (
      <div className="flex flex-col items-center text-center w-full">
        {first && <div className="w-full break-words">{first}</div>}
        {(s1 || s2) && (
          <div className="w-full flex flex-wrap items-baseline justify-center gap-x-1">
            {s1 && (
              <span className={`inline-block ${person.firstSurnameItalic ? 'italic' : ''}`}>
                {s1}
              </span>
            )}
            {s2 && (
              <span className={`inline-block ${person.secondSurnameItalic ? 'italic' : ''}`}>
                {s2}
              </span>
            )}
          </div>
        )}
      </div>
    );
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
