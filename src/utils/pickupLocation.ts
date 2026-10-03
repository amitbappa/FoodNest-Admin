export interface PickupLocationInput {
  address: string
  latitude: string
  longitude: string
}

export function parsePickupLocation(input: PickupLocationInput):
  | { value: { pickupAddress: string | null; pickupLatitude: string | null; pickupLongitude: string | null } }
  | { error: string } {
  const latitude = input.latitude.trim()
  const longitude = input.longitude.trim()
  if ((latitude === '') !== (longitude === '')) return { error: 'Enter both latitude and longitude, or leave both blank.' }
  const scale = 10n ** 20n
  const decimal = /^-?\d+(?:\.\d+)?$/
  const inRange = (coordinate: string, maximum: bigint) => {
    const [whole, fraction = ''] = coordinate.replace(/^-/, '').split('.')
    const magnitude = BigInt(whole) * scale + BigInt((fraction || '0').padEnd(20, '0'))
    const signed = coordinate.startsWith('-') ? -magnitude : magnitude
    return signed >= -maximum * scale && signed <= maximum * scale
  }
  if (latitude && !decimal.test(latitude)) return { error: 'Enter a valid latitude.' }
  if (longitude && !decimal.test(longitude)) return { error: 'Enter a valid longitude.' }
  if (latitude.split('.')[1]?.length > 20) return { error: 'Latitude supports up to 20 decimal places.' }
  if (longitude.split('.')[1]?.length > 20) return { error: 'Longitude supports up to 20 decimal places.' }
  if (latitude && !inRange(latitude, 90n)) return { error: 'Latitude must be between -90 and 90.' }
  if (longitude && !inRange(longitude, 180n)) return { error: 'Longitude must be between -180 and 180.' }
  const address = input.address.trim()
  if (address.length > 500) return { error: 'Pickup address must be 500 characters or fewer.' }
  return { value: { pickupAddress: address || null, pickupLatitude: latitude || null, pickupLongitude: longitude || null } }
}
