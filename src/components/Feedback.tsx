export function Feedback({ message, kind = 'success' }: { message: string; kind?: 'success' | 'error' }) {
  return <div className={kind === 'error' ? 'error' : 'success'} role={kind === 'error' ? 'alert' : 'status'}>{message}</div>
}
