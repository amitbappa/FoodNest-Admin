import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearCsrfToken } from '../api/client'
import { PickupPointPanel } from '../components/PickupPointPanel'
import { CompliancePanel, StoreOperatorCompliance } from '../components/CompliancePanel'

const json = (data: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } }))
const point = { label: 'Front counter', latitude: '22.573', longitude: '88.360' }
const premises = { id: 91, revision: 4, status: 'VERIFIED', address: 'Shop 18, local market',
  evidenceReference: 'vault:verified-premises', evidenceSha256: 'a'.repeat(64), verifiedPickup: point }
const state = { operationalPickup: { ...point, latitude: '2' }, pickupRevision: 3, premises, active: true,
  acceptingOrders: true, commercialStatus: 'APPROVED', approvedAndCurrent: false, customerVisible: false,
  blocker: 'The pickup is the only mismatch', samePremisesAllowed: true, applyVerifiedPremisesAllowed: false,
  uncollectedAtCurrentPickup: 2 }
const endpoint = '/api/admin/stores/1/pickup-point'

beforeEach(clearCsrfToken)
afterEach(vi.restoreAllMocks)

describe('Private pickup point approval', () => {
  it('submits a supported legacy correction using the Admin CSRF session and displays separate statuses', async () => {
    const expected = { ...state, approvedAndCurrent: true, customerVisible: true,
      operationalPickup: point, uncollectedAtPreviousPickup: 2, blocker: null }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      if (String(input) === '/api/admin/session/csrf') return json({ headerName: 'X-CSRF-TOKEN', token: 'csrf' })
      if (String(input) === endpoint) return json(init?.method === 'POST' ? expected : state)
      return json({}, 404)
    })
    const user = userEvent.setup()
    render(<PickupPointPanel storeId={1} refreshKey={0} onChanged={() => {}}/>)
    expect(await screen.findByText('Active · Accepting orders')).toBeVisible()
    expect(screen.getByText('APPROVED · Not current')).toBeVisible()
    expect(screen.getByText('Not visible', { exact: true })).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent('2 uncollected order(s)')
    await user.selectOptions(screen.getByLabelText('Reason for change'), 'INCORRECT_ORIGINAL_GPS')
    await user.clear(screen.getByLabelText('Latitude'))
    await user.type(screen.getByLabelText('Latitude'), point.latitude)
    await user.upload(screen.getByLabelText('Protected supporting evidence (optional attachment)'),
      new File(['Synthetic storefront proof'], 'proof.txt', { type: 'text/plain' }))
    const save = screen.getByRole('button', { name: 'Save and approve pickup point' })
    expect(save).toBeDisabled()
    await user.click(screen.getByRole('checkbox'))
    await user.click(save)
    await screen.findByText('Visible', { exact: true })
    const request = fetchMock.mock.calls.find(([url, init]) => String(url) === endpoint && init?.method === 'POST')?.[1]
    expect(request?.credentials).toBe('include')
    expect(new Headers(request?.headers).get('X-CSRF-TOKEN')).toBe('csrf')
    expect(request?.body).toBeInstanceOf(FormData)
    const form = request?.body as FormData
    expect((form.get('evidence') as File)?.name).toBe('proof.txt')
    const payload = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = reject
      reader.readAsText(form.get('change') as Blob)
    })
    expect(JSON.parse(payload)).toMatchObject({ premisesId: 91, expectedPickupRevision: 3, evidenceSha256: premises.evidenceSha256,
      reasonCode: 'INCORRECT_ORIGINAL_GPS', confirmsEvidence: true, proposed: point })
    expect(await screen.findByText(/Their snapshots were not changed/)).toBeVisible()
  })

  it('does not publish a relocation or submit Other without an explanation', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(state))
    const user = userEvent.setup()
    render(<PickupPointPanel storeId={1} refreshKey={0} onChanged={() => {}}/>)
    await user.selectOptions(await screen.findByLabelText('Reason for change'), 'ACTUAL_BUSINESS_RELOCATION')
    expect(screen.getByText(/An actual relocation requires independently verified new premises/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Apply verified pickup' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Save and approve pickup point' })).toBeNull()
    await user.selectOptions(screen.getByLabelText('Reason for change'), 'OTHER')
    await user.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: 'Save and approve pickup point' })).toBeDisabled()
    expect(fetchMock.mock.calls).toHaveLength(1)
  })
})

it('carries forward the restaurant classification in the seller form and exposes the existing Admin review', async () => {
  const details = { address: 'Shop 18', pickupAddress: point.label, latitude: point.latitude,
    longitude: point.longitude, state: 'West Bengal', country: 'IN', activities: 'Restaurant',
    foodBusiness: 'true', tradeLicenceRequired: 'false', restaurantPremisesTaxStatus: 'NON_SPECIFIED' }
  const old = { id: 91, category: 'PREMISES', revision: 4, status: 'VERIFIED', details,
    submitted_by: 7, evidence_reference: 'vault:verified-premises', evidence_sha256: 'a'.repeat(64) }
  const dossier = { approval: { status: 'APPROVED', version: 2 }, evidence: [old], audit: [] }
  const pending = { ...old, id: 92, revision: 5, status: 'PENDING', evidence_reference: 'vault:new-case' }
  let submitted = false
  let reviewed = false
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input)
    if (url.endsWith('store-status/1')) return json({ status: 'APPROVED', approvedAndCurrent: true, canSubmitRestrictedEvidence: true })
    if (url.endsWith('PREMISES/review')) { reviewed = true; return Promise.resolve(new Response(null, { status: 204 })) }
    if (url.endsWith('/evidence/PREMISES')) { submitted = true; return json(pending) }
    if (url.endsWith('/STORE/1')) return json(submitted
      ? { ...dossier, evidence: [{ ...pending, status: reviewed ? 'VERIFIED' : 'PENDING' }, old] } : dossier)
    if (url === '/api/admin/session/csrf') return json({ headerName: 'X-CSRF-TOKEN', token: 'csrf' })
    return json({}, 404)
  })
  const user = userEvent.setup()
  const seller = render(<StoreOperatorCompliance id={1} token="seller-token" restaurant/>)
  await user.click(screen.getByText('Marketplace eligibility'))
  await user.click(await screen.findByText('Submit premises evidence'))
  expect(await screen.findByLabelText('Restaurant Premises Tax Status')).toHaveValue('NON_SPECIFIED')
  await user.type(screen.getByLabelText('Protected case reference'), 'vault:new-case')
  await user.type(screen.getByLabelText('Evidence SHA-256'), 'b'.repeat(64))
  await user.type(screen.getByLabelText('Effective date'), '2026-12-11')
  await user.click(screen.getByRole('button', { name: 'Submit evidence' }))
  await waitFor(() => expect(submitted).toBe(true))
  const request = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/evidence/PREMISES'))?.[1]
  expect(new Headers(request?.headers).get('Authorization')).toBe('Bearer seller-token')
  expect(JSON.parse(String(request?.body))).toMatchObject({ expectedRevision: 4, details })
  seller.unmount()
  vi.spyOn(window, 'prompt').mockReturnValue('Independently checked the synthetic premises')
  render(<CompliancePanel type="STORE" id={1}/>)
  await user.click(screen.getByText('Commercial compliance'))
  await user.click(await screen.findByRole('button', { name: 'VERIFIED' }))
  await waitFor(() => expect(reviewed).toBe(true))
  expect(await screen.findByRole('button', { name: 'Approve / reinstate trading' })).toBeEnabled()
})
