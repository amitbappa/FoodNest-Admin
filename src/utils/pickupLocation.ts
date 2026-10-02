export interface PickupLocationInput {
  address: string
  latitude: string
  longitude: string
}

export function parsePickupLocation(input: PickupLocationInput):
  | { value: { pickupAddress: string | null; pickupLatitude: number | null; pickupLongitude: number | null } }
  | { error: string } {
  const latitude = input.latitude.trim()
  const longitude = input.longitude.trim()
  if ((latitude === '') !== (longitude === '')) return { error: 'Enter both latitude and longitude, or leave both blank.' }
  const decimal = /^-?\d+(?:\.\d{1,6})?$/
  if (latitude && (!decimal.test(latitude) || Number(latitude) < -90 || Number(latitude) > 90)) return { error: 'Latitude must be between -90 and 90.' }
  if (longitude && (!decimal.test(longitude) || Number(longitude) < -180 || Number(longitude) > 180)) return { error: 'Longitude must be between -180 and 180.' }
  const address = input.address.trim()
  if (address.length > 500) return { error: 'Pickup address must be 500 characters or fewer.' }
  return { value: { pickupAddress: address || null, pickupLatitude: latitude ? Number(latitude) : null, pickupLongitude: longitude ? Number(longitude) : null } }
}
