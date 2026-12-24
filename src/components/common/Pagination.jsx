import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from './Button.jsx';

export function Pagination({ page, pageCount, total, pageSize, onChange }) {
  const first = (page - 1) * pageSize + 1;
  return (
    <nav className="pagination" aria-label="Pages">
      <span>{first}–{Math.min(total, page * pageSize)} of {total}</span>
      <div>
        <IconButton icon={ChevronLeft} label="Previous page" disabled={page === 1} onClick={() => onChange(page - 1)} />
        <span>Page {page} of {pageCount}</span>
        <IconButton icon={ChevronRight} label="Next page" disabled={page === pageCount} onClick={() => onChange(page + 1)} />
      </div>
    </nav>
  );
}
