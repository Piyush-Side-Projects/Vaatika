import type { ReactNode } from 'react';
import { Search } from 'lucide-react';

/** Wraps a text input with a search icon, at the same height as every other control. */
export function SearchInput({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`search-input ${className}`.trim()}>
      <Search aria-hidden="true" />
      {children}
    </div>
  );
}
