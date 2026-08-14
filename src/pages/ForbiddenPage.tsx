import { Link } from 'react-router-dom'
export function ForbiddenPage() { return <main className="center"><div><h1>Access denied</h1><p>This console requires an administrator account.</p><Link to="/login">Return to login</Link></div></main> }
