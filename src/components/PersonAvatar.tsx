import type { Person } from '../types/family';
import { getFilePreviewUrl } from '../api/client';

interface PersonAvatarProps {
  person: Person;
  size?: 'sm' | 'md' | 'card-sm' | 'card-lg' | 'lg';
}

export function PersonAvatar({ person, size = 'md' }: PersonAvatarProps) {
  const photoDoc = person.photoDocumentId
    ? person.documents.find((d) => d.id === person.photoDocumentId)
    : undefined;

  const sizeClass =
    size === 'sm'
      ? 'h-10 w-10'
      : size === 'card-sm'
        ? 'h-14 w-14'
        : size === 'card-lg'
          ? 'h-20 w-20'
          : size === 'lg'
            ? 'h-20 w-20'
            : 'h-12 w-12';

  const bgClass =
    person.gender === 'female'
      ? 'bg-[#6b4d4f] text-[#e7d2cf] border-[#967072]/50'
      : person.gender === 'male'
        ? 'bg-[#465b69] text-[#cddce6] border-[#7593a6]/50'
        : 'bg-[#4c5b55] text-[#d5e0db] border-[#7b948a]/50';

  if (photoDoc) {
    return (
      <img
        src={getFilePreviewUrl(photoDoc.storedName)}
        alt={`${person.firstName} ${person.lastName}`.trim()}
        className={`${sizeClass} shrink-0 rounded-full object-cover border border-[#e0c696]/40 shadow-sm`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} ${bgClass} shrink-0 rounded-full border flex items-center justify-center overflow-hidden shadow-inner`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-full h-full">
        <circle cx="20" cy="15" r="6.5" fill="currentColor" opacity="0.88" />
        <path
          d="M8 35c1.5-7.2 6.4-11 12-11s10.5 3.8 12 11"
          fill="currentColor"
          opacity="0.88"
        />
      </svg>
    </div>
  );
}
