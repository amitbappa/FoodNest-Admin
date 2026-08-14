export const money = (value: number | string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(value))
export const labelEnum = (value: string) => value.toLowerCase().split('_').map((part) => part[0].toUpperCase() + part.slice(1)).join(' ')
export const validImageUrl = (value: string) => !value || value.startsWith('/') || /^https:\/\/\S+$/.test(value)
