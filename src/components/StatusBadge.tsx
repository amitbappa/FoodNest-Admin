export function StatusBadge({ active, on = 'Active', off = 'Inactive' }: { active: boolean; on?: string; off?: string }) {
  return <span className={`status ${active ? 'status-on' : 'status-off'}`}>{active ? on : off}</span>
}
