import type { PickupLocationInput } from '../utils/pickupLocation'

export function PickupLocationFields({ value, onChange, prefix }: {
  value: PickupLocationInput
  onChange(value: PickupLocationInput): void
  prefix: string
}) {
  return <>
    <div className="field full"><label htmlFor={`${prefix}-pickup-address`}>Pickup address</label><input id={`${prefix}-pickup-address`} maxLength={500} value={value.address} onChange={(event) => onChange({ ...value, address: event.target.value })} /></div>
    <div className="field"><label htmlFor={`${prefix}-pickup-latitude`}>Latitude</label><input id={`${prefix}-pickup-latitude`} inputMode="decimal" value={value.latitude} onChange={(event) => onChange({ ...value, latitude: event.target.value })} /></div>
    <div className="field"><label htmlFor={`${prefix}-pickup-longitude`}>Longitude</label><input id={`${prefix}-pickup-longitude`} inputMode="decimal" value={value.longitude} onChange={(event) => onChange({ ...value, longitude: event.target.value })} /></div>
  </>
}
