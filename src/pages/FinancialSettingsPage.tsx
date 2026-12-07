import { SupplyTaxPolicies } from '../components/SupplyTaxPolicies'
import { CompliancePanel, SyntheticAgreementSetup } from '../components/CompliancePanel'
import { CodSettings } from '../components/CodSettings'
import { useCallback, useEffect, useState } from 'react'
import { financialApi } from '../api/financialApi'
import { Feedback } from '../components/Feedback'
import type { PlatformFeeType, PlatformFinancialConfig } from '../types/financial'

export function FinancialSettingsPage() {
  const [config, setConfig] = useState<PlatformFinancialConfig | null>(null)
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false)
  const [error, setError] = useState(''); const [message, setMessage] = useState('')
  const load = useCallback(() => {
    setLoading(true); setError('')
    void financialApi.get().then(setConfig)
      .catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Financial settings could not be loaded'))
      .finally(() => setLoading(false))
  }, [])
  // Server configuration is authoritative and may change in another Admin session.
  useEffect(load, [load])
  if (loading) return <p>Loading financial settings…</p>
  if (!config) return <Feedback kind="error" message={error || 'Financial settings unavailable'} />
  const set = <K extends keyof PlatformFinancialConfig>(key: K, value: PlatformFinancialConfig[K]) =>
    setConfig((old) => old ? { ...old, [key]: value } : old)
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (saving) return
    setSaving(true); setError(''); setMessage('')
    try {
      const updated = await financialApi.update({
        taxEnabled: config.taxEnabled,
        taxName: config.taxName,
        taxRatePercent: config.taxEnabled ? config.taxRatePercent : 0,
        platformFeeEnabled: config.platformFeeEnabled,
        platformFeeType: config.platformFeeEnabled ? config.platformFeeType : null,
        platformFeeValue: config.platformFeeEnabled ? config.platformFeeValue : 0,
        platformFeeCurrency: config.platformFeeEnabled && config.platformFeeType === 'FIXED_AMOUNT'
          ? config.platformFeeCurrency : null,
        expectedVersion: config.version,
      })
      setConfig(updated); setMessage('Financial settings updated for future checkouts.')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Financial settings could not be saved')
    } finally { setSaving(false) }
  }
  return <><div className="page-heading"><div><h1>Financial Settings</h1><p>Platform-controlled tax and service fee. Changes affect future checkouts only.</p></div></div>
    {message && <Feedback message={message} />}{error && <Feedback kind="error" message={error} />}
    <form className="section-card operator-form" onSubmit={(event) => void save(event)}>
      <h2>Legacy generic tax</h2>
      <label className="checkbox"><input type="checkbox" checked={config.taxEnabled} onChange={(e) => set('taxEnabled', e.target.checked)} /> Tax enabled</label>
      <div className="form-grid"><div className="field"><label htmlFor="tax-name">Display name</label><input id="tax-name" required maxLength={80} value={config.taxName} onChange={(e) => set('taxName', e.target.value)} /></div>
      <div className="field"><label htmlFor="tax-rate">Rate (%)</label><input id="tax-rate" type="number" min="0" max="100" step="0.0001" required value={config.taxRatePercent} onChange={(e) => set('taxRatePercent', Number(e.target.value))} /></div></div>
      <h2>Platform fee</h2>
      <label className="checkbox"><input type="checkbox" checked={config.platformFeeEnabled} onChange={(e) => setConfig((old) => old ? {
        ...old,
        platformFeeEnabled: e.target.checked,
        ...(e.target.checked && !old.platformFeeType
          ? { platformFeeType: 'FIXED_AMOUNT', platformFeeCurrency: old.platformFeeCurrency ?? 'INR' }
          : {}),
      } : old)} /> Platform fee enabled</label>
      <div className="form-grid"><div className="field"><label htmlFor="fee-type">Type</label><select id="fee-type" value={config.platformFeeType ?? 'FIXED_AMOUNT'} onChange={(e) => set('platformFeeType', e.target.value as PlatformFeeType)}><option value="FIXED_AMOUNT">Fixed amount</option><option value="PERCENTAGE">Percentage</option></select></div>
      <div className="field"><label htmlFor="fee-value">Value</label><input id="fee-value" type="number" min="0" step="0.0001" required value={config.platformFeeValue} onChange={(e) => set('platformFeeValue', Number(e.target.value))} /></div>
      {config.platformFeeType !== 'PERCENTAGE' && <div className="field"><label htmlFor="fee-currency">Currency</label><input id="fee-currency" minLength={3} maxLength={3} value={config.platformFeeCurrency ?? 'INR'} onChange={(e) => set('platformFeeCurrency', e.target.value.toUpperCase())} /></div>}</div>
      <p className="optional">Tax and percentage fees use the discounted merchandise subtotal. This is a generic application receipt, not a statutory GST invoice.</p>
      <div className="form-actions"><button disabled={saving}>{saving ? 'Saving…' : 'Save Financial Settings'}</button></div>
    </form>
    <CompliancePanel type="PLATFORM" id={1} title="Platform legal business profile"/>
    <SyntheticAgreementSetup/>
    <SupplyTaxPolicies />
    <CodSettings />
  </>
}
