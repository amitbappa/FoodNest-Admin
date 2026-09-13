import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { adminAvailabilityApi, storeAvailabilityApi } from '../api/availabilityApi'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { Feedback } from '../components/Feedback'
import type { DayBusinessHours, StoreBusinessHours, Weekday } from '../types/availability'
import { dateTime, labelEnum } from '../utils/format'

const weekdays: Weekday[] = ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY']
const blankDays = (): DayBusinessHours[] => weekdays.map(dayOfWeek => ({ dayOfWeek, intervals: [] }))

export function StoreAvailabilityPage({ admin = false }: { admin?: boolean }) {
  const storeId = Number(useParams().storeId)
  const { token, stores } = useStoreOperatorAuth()
  const selected = stores.find(store => store.id === storeId)
  const canEdit = admin || selected?.role === 'STORE_MANAGER'
  const [data, setData] = useState<StoreBusinessHours | null>(null)
  const [days, setDays] = useState<DayBusinessHours[]>(blankDays)
  const [timeZone, setTimeZone] = useState('Asia/Kolkata')
  const [pauseReason, setPauseReason] = useState('')
  const [pauseUntil, setPauseUntil] = useState('')
  const [closureDate, setClosureDate] = useState('')
  const [closureAllDay, setClosureAllDay] = useState(true)
  const [closureStart, setClosureStart] = useState('')
  const [closureEnd, setClosureEnd] = useState('')
  const [closureReason, setClosureReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const accept = useCallback((next: StoreBusinessHours) => {
    setData(next); setDays(next.weeklyHours.length ? next.weeklyHours : blankDays()); setTimeZone(next.timeZone)
  }, [])
  const load = useCallback(async () => {
    if (!storeId || (!admin && !token)) return
    setLoading(true); setError('')
    try { accept(admin ? await adminAvailabilityApi.get(storeId) : await storeAvailabilityApi.get(token!, storeId)) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Business hours could not be loaded') }
    finally { setLoading(false) }
  }, [accept, admin, storeId, token])
  useEffect(() => { void load() }, [load])

  const perform = async (operation: () => Promise<StoreBusinessHours>, success: string) => {
    if (saving) return; setSaving(true); setError(''); setMessage('')
    try { accept(await operation()); setMessage(success) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Availability could not be updated') }
    finally { setSaving(false) }
  }
  const updateInterval = (day: Weekday, index: number, key: 'openTime'|'closeTime', value: string) => setDays(current => current.map(row => row.dayOfWeek === day ? { ...row, intervals: row.intervals.map((interval, i) => i === index ? { ...interval, [key]: value } : interval) } : row))
  const addInterval = (day: Weekday) => setDays(current => current.map(row => row.dayOfWeek === day ? { ...row, intervals: [...row.intervals, { openTime: '09:00', closeTime: '22:00', overnight: false }] } : row))
  const removeInterval = (day: Weekday, index: number) => setDays(current => current.map(row => row.dayOfWeek === day ? { ...row, intervals: row.intervals.filter((_, i) => i !== index) } : row))
  const api = {
    update: () => admin ? adminAvailabilityApi.update(storeId, { timeZone, expectedVersion: data!.version, days }) : storeAvailabilityApi.update(token!, storeId, { timeZone, expectedVersion: data!.version, days }),
    pause: () => admin ? adminAvailabilityApi.pause(storeId, pauseUntil ? new Date(pauseUntil).toISOString() : null, pauseReason || null, data!.version) : storeAvailabilityApi.pause(token!, storeId, pauseUntil ? new Date(pauseUntil).toISOString() : null, pauseReason || null, data!.version),
    resume: () => admin ? adminAvailabilityApi.resume(storeId, data!.version) : storeAvailabilityApi.resume(token!, storeId, data!.version),
    closure: () => { const input = { date: closureDate, allDay: closureAllDay, startTime: closureAllDay ? null : closureStart, endTime: closureAllDay ? null : closureEnd, reason: closureReason || null, expectedVersion: data!.version }; return admin ? adminAvailabilityApi.addClosure(storeId, input) : storeAvailabilityApi.addClosure(token!, storeId, input) },
    removeClosure: (id: number) => admin ? adminAvailabilityApi.deleteClosure(storeId, id, data!.version) : storeAvailabilityApi.deleteClosure(token!, storeId, id, data!.version),
  }
  if (loading) return <p>Loading business hours…</p>
  if (!data) return <Feedback kind="error" message={error || 'Business hours unavailable'} />
  return <><div className="page-heading"><div><h1>Business Hours / Availability</h1><p>Store {storeId} · server time zone {data.timeZone}</p></div></div>
    {error && <Feedback kind="error" message={error}/>}
    {message && <Feedback message={message}/>}
    <section className="section-card"><h2>Current availability</h2><dl><dt>Status</dt><dd>{data.availability.available ? 'Open now' : labelEnum(data.availability.reason)}</dd><dt>Customer message</dt><dd>{data.availability.customerMessage}</dd><dt>Closes</dt><dd>{dateTime(data.availability.closesAt)}</dd><dt>Next open</dt><dd>{dateTime(data.availability.nextOpenAt)}</dd></dl>{!data.configured && <p className="optional">Legacy compatibility is active: no explicit schedule means always available when operational controls permit.</p>}</section>
    <section className="section-card"><div className="section-heading"><div><h2>Weekly schedule</h2><p>Multiple intervals and overnight intervals are supported. Boundaries are open-inclusive and close-exclusive.</p></div></div><div className="field"><label htmlFor="store-time-zone">IANA time zone</label><input id="store-time-zone" value={timeZone} disabled={!canEdit} maxLength={64} onChange={event => setTimeZone(event.target.value)}/></div><div className="hours-grid">{days.map(day => <div className="hours-day" key={day.dayOfWeek}><strong>{labelEnum(day.dayOfWeek)}</strong>{day.intervals.length === 0 && <span>Closed</span>}{day.intervals.map((interval,index)=><div className="actions" key={`${day.dayOfWeek}-${index}`}><input aria-label={`${day.dayOfWeek} interval ${index+1} opens`} type="time" value={interval.openTime} disabled={!canEdit} onChange={event=>updateInterval(day.dayOfWeek,index,'openTime',event.target.value)}/><span>to</span><input aria-label={`${day.dayOfWeek} interval ${index+1} closes`} type="time" value={interval.closeTime} disabled={!canEdit} onChange={event=>updateInterval(day.dayOfWeek,index,'closeTime',event.target.value)}/>{canEdit&&<button type="button" className="danger-link" onClick={()=>removeInterval(day.dayOfWeek,index)}>Remove</button>}</div>)}{canEdit&&day.intervals.length<4&&<button type="button" className="link-button" onClick={()=>addInterval(day.dayOfWeek)}>+ Add interval</button>}</div>)}</div>{canEdit&&<button disabled={saving||!timeZone.trim()} onClick={()=>void perform(api.update,'Weekly business hours saved.')}>Save business hours</button>}</section>
    <section className="section-card"><h2>Temporary pause</h2>{canEdit?<div className="form-grid"><div className="field"><label htmlFor="pause-reason">Customer-safe reason</label><input id="pause-reason" maxLength={300} value={pauseReason} onChange={event=>setPauseReason(event.target.value)}/></div><div className="field"><label htmlFor="pause-until">Reopen time (optional)</label><input id="pause-until" type="datetime-local" value={pauseUntil} onChange={event=>setPauseUntil(event.target.value)}/></div><div className="actions field full"><button disabled={saving} onClick={()=>void perform(api.pause,'Store paused for new orders.')}>Pause accepting orders</button><button className="secondary" disabled={saving} onClick={()=>void perform(api.resume,'Store resumed; schedule now controls availability.')}>Resume</button></div></div>:<p>Store Staff can view availability but only a Store Manager can change it.</p>}</section>
    <section className="section-card"><h2>Special closures</h2>{canEdit&&<div className="form-grid"><div className="field"><label htmlFor="closure-date">Date</label><input id="closure-date" required type="date" value={closureDate} onChange={event=>setClosureDate(event.target.value)}/></div><label className="checkbox"><input type="checkbox" checked={closureAllDay} onChange={event=>setClosureAllDay(event.target.checked)}/>All day</label>{!closureAllDay&&<><div className="field"><label htmlFor="closure-start">Starts</label><input id="closure-start" type="time" value={closureStart} onChange={event=>setClosureStart(event.target.value)}/></div><div className="field"><label htmlFor="closure-end">Ends</label><input id="closure-end" type="time" value={closureEnd} onChange={event=>setClosureEnd(event.target.value)}/></div></>}<div className="field"><label htmlFor="closure-reason">Reason</label><input id="closure-reason" maxLength={300} value={closureReason} onChange={event=>setClosureReason(event.target.value)}/></div><div className="field"><button disabled={saving||!closureDate||(!closureAllDay&&(!closureStart||!closureEnd))} onClick={()=>void perform(api.closure,'Special closure added.')}>Add closure</button></div></div>} {data.specialClosures.length?<div className="table-wrap"><table><thead><tr><th>Date</th><th>Hours</th><th>Reason</th><th>Action</th></tr></thead><tbody>{data.specialClosures.map(closure=><tr key={closure.id}><td>{closure.date}</td><td>{closure.allDay?'All day':`${closure.startTime}–${closure.endTime}`}</td><td>{closure.reason||'—'}</td><td>{canEdit&&<button className="danger-link" disabled={saving} onClick={()=>void perform(()=>api.removeClosure(closure.id),'Special closure removed.')}>Remove</button>}</td></tr>)}</tbody></table></div>:<div className="empty">No upcoming special closures.</div>}</section>
  </>
}
