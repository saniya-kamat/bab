import type { ReactNode } from 'react'

/**
 * shows a status message when we load data or perform actions
 */
export function LoadingMessage({ children }: { children: ReactNode }) {
  return <p role="status" className="muted">{children}</p>
}

/**
 * show an error message and a retry button in case of failures
 */
export function ErrorMessage({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="error">
      <p><strong>Error:</strong> {message}</p>
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  )
}

/**
 * give additional context when there's nothing else to show
 */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children}
    </div>
  )
}