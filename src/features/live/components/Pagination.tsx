import styles from '../Live.module.css'

interface PaginationProps {
  label?: string
  page: number
  totalPages: number
  totalItems: number
  pageSize: number
  onPage: (page: number) => void
}

/** "Showing 10–12 of 12" with previous / next and the page numbers around the current one. */
export function Pagination({ page, totalPages, totalItems, pageSize, onPage, label = 'Camera pages' }: PaginationProps) {
  if (totalPages <= 1) return null
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, totalItems)
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)

  return (
    <nav className={styles.pagination} aria-label={label}>
      <span className={styles.paginationText}>
        Showing {first}–{last} of {totalItems}
      </span>
      <span className={styles.paginationButtons}>
        <button type="button" className={styles.pageButton} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        {pages.map((p, i) => (
          <span key={p} className={styles.pageGroup}>
            {i > 0 && p - pages[i - 1]! > 1 && <span aria-hidden="true">…</span>}
            <button
              type="button"
              className={`${styles.pageButton} ${p === page ? styles.pageCurrent : ''}`}
              aria-current={p === page ? 'page' : undefined}
              aria-label={`Page ${p}`}
              onClick={() => onPage(p)}
            >
              {p}
            </button>
          </span>
        ))}
        <button type="button" className={styles.pageButton} disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </span>
    </nav>
  )
}
