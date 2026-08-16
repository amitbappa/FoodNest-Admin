import { useNavigate } from 'react-router-dom'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'

export function StoreOperatorNoAccessPage() {
  const { logout } = useStoreOperatorAuth(); const navigate = useNavigate()
  return <main className="center"><div className="empty no-access"><h1>No Store access assigned</h1><p>Your account is authenticated, but no active Store Operator membership was found.</p><button onClick={() => { logout(); navigate('/store-operator/login', { replace: true }) }}>Return to sign in</button></div></main>
}
