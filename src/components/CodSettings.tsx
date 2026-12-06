import { useCallback, useEffect, useState } from 'react'
import { codApi } from '../api/codApi'
import type { CodGlobal, CodStore, CodOption } from '../api/codApi'
import { ApiError } from '../api/client'
import { deliveryEconomicsApi } from '../api/deliveryEconomicsApi'
import type { DeliveryProvider } from '../types/deliveryEconomics'
import { Feedback } from './Feedback'
import { dateTime, labelEnum } from '../utils/format'

const explanations: Record<string, string> = {
  GLOBAL_DISABLED: 'Unavailable because global COD is disabled.',
  STORE_DISABLED: 'Unavailable because this store has not opted in.',
  PLATFORM_NOT_AUTHORIZED: 'Unavailable because this delivery policy does not authorize the configured Platform option. Seller and third-party delivery are online-only.',
  PLATFORM_PROVIDER_UNAVAILABLE: 'Unavailable because the exact configured Platform provider is not active or permitted.',
  INVALID_PAYMENT_CONFIGURATION: 'Unavailable because the provider’s collection, currency, or delivery economics are incompatible with Platform COD.',
  PLATFORM_COVERAGE_NOT_CONFIGURED: 'Unavailable until the Platform option and store pickup coordinates are configured.',
  ADDRESS_REQUIRED: 'May be offered at checkout when the store is accepting orders and the delivery address is inside the approved Platform coverage.',
}
const newOption: CodOption = { providerId: 0, radiusMeters: 0, deliveryFee: 0 }
const onOff = (value: boolean) => value ? 'Enabled' : 'Disabled'
const storeValue = (value: CodGlobal): CodStore | null => 'deliveryMode' in value ? value as CodStore : null

export function CodSettings({ storeId, operatorToken }: { storeId?: number; operatorToken?: string }) {
  const [value, setValue] = useState<CodGlobal | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [option, setOption] = useState<CodOption | null>(null)
  const [providers, setProviders] = useState<DeliveryProvider[]>([])
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const apply = useCallback((next: CodGlobal) => {
    setValue(next)
    setEnabled(next.enabled)
    setOption(storeValue(next)?.option ?? null)
    setReason('')
  }, [])
  const get = useCallback(() => storeId === undefined ? codApi.global() :
    operatorToken ? codApi.operator(storeId, operatorToken) : codApi.store(storeId), [storeId, operatorToken])

  useEffect(() => {
    let current = true
    void get().then(next => { if (current) apply(next) })
      .catch((failure: unknown) => { if (current) setError(failure instanceof Error ? failure.message : 'COD settings could not be loaded') })
    if (storeId !== undefined && !operatorToken) {
      void deliveryEconomicsApi.providers()
        .then(next => { if (current) setProviders(next.filter(p => p.active && p.providerType === 'PLATFORM')) })
        .catch(() => { if (current) setError('The Platform provider list could not be loaded.') })
    }
    return () => { current = false }
  }, [get, apply, storeId, operatorToken])

  const store = value && storeValue(value)
  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (operatorToken || busy || !value || !reason.trim()) return
    if (!window.confirm('Save COD settings for future orders? Existing COD orders will continue unchanged.')) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const data = { enabled, expectedVersion: value.version, reason: reason.trim() }
      apply(await (storeId === undefined ? codApi.updateGlobal(data) : codApi.updateStore(storeId, { ...data, option })))
      setMessage('COD settings saved.')
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        try { apply(await get()) } catch { /* Keep the last persisted value if reload fails. */ }
      }
      setError(failure instanceof Error ? failure.message : 'COD settings could not be saved')
    } finally { setBusy(false) }
  }

  return <section className="section-card">
    <h2>Payment methods</h2>
    <p>Cash on Delivery (COD) is limited to eligible new Platform deliveries. Turning COD off leaves existing COD orders and store preferences unchanged.</p>
    {error && <Feedback kind="error" message={error} />}
    {message && <Feedback message={message} />}
    {value && <>
      <p>Global COD is <strong>{onOff(store ? store.globalEnabled : value.enabled)}</strong>.</p>
      {store && <>
        <p>Store COD preference is <strong>{onOff(store.enabled)}</strong>.</p>
        <p>Delivery model {labelEnum(store.deliveryMode)} · online default {labelEnum(store.defaultOwner)}</p>
        {store.deliveryMode === 'SELLER_DELIVERY' && <p>Seller-only delivery cannot accept COD.</p>}
        <p>{explanations[store.eligibilityReason] ?? 'Check current eligibility at checkout.'}</p>
        {store.option && <p>Configured Platform option #{store.option.providerId} · {store.option.radiusMeters} m · delivery fee {store.option.deliveryFee}</p>}
      </>}
      {operatorToken ? <p>Only Platform Admin can change these settings.</p> :
        <form className="operator-form" onSubmit={event => void save(event)}>
          <fieldset disabled={busy}>
            <legend>Cash on Delivery</legend>
            <label className="checkbox"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />
              {store ? 'Enable store COD preference' : 'Enable global COD'}
            </label>
            {store && <>
              <label className="checkbox"><input type="checkbox" checked={option !== null}
                disabled={!option && store.deliveryMode === 'SELLER_DELIVERY'}
                onChange={event => setOption(event.target.checked ? { ...newOption } : null)} /> Configure Platform COD delivery</label>
              {option && <>
                <p>Authorize the exact Platform provider, a maximum straight-line distance from the store’s pickup coordinates, and the COD delivery fee in store currency. The online fee is unchanged.</p>
                <div className="form-grid">
                  <label className="field">Platform provider<select required value={option.providerId || ''} onChange={e => setOption({ ...option, providerId: Number(e.target.value) })}>
                    <option value="">Choose a provider</option>
                    {option.providerId > 0 && !providers.some(p => p.id === option.providerId) &&
                      <option value={option.providerId}>Provider #{option.providerId} (unavailable)</option>}
                    {providers.map(p => <option key={p.id} value={p.id}>{p.name} (#{p.id})</option>)}
                  </select></label>
                  <label className="field">Maximum distance (m)<input required type="number" min={1} max={2147483647} value={option.radiusMeters || ''} onChange={e => setOption({ ...option, radiusMeters: Number(e.target.value) })} /></label>
                  <label className="field">COD delivery fee<input required type="number" min={0} step="0.01" value={option.deliveryFee} onChange={e => setOption({ ...option, deliveryFee: Number(e.target.value) })} /></label>
                </div>
              </>}
            </>}
            <label className="field">Audit reason<input required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
            <button disabled={!reason.trim()}>{busy ? 'Saving…' : 'Save COD settings'}</button>
          </fieldset>
        </form>}
      {!operatorToken && <details><summary>Recent COD changes</summary>
        {value.history.length === 0 ? <p>No changes recorded.</p> : <ul>{value.history.map(change =>
          <li key={change.id}>{dateTime(change.changedAt)} · Admin #{change.actorId} · {onOff(change.previousEnabled)} → {onOff(change.newEnabled)} · {change.reason}
            {(change.previousOption || change.newOption) && <div>{change.previousOption ?? 'No Platform option'} → {change.newOption ?? 'No Platform option'}</div>}
          </li>)}</ul>}
      </details>}
    </>}
  </section>
}
