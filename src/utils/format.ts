export const money = (value: number | string, currency?: string | null) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: currency || 'INR' }).format(Number(value))
export const labelEnum = (value: string) => value.toLowerCase().split('_').map((part) => part[0].toUpperCase() + part.slice(1)).join(' ')
export const paymentMethodLabel = (method: string | null) => method === 'CASH_ON_DELIVERY'
  ? 'Cash on Delivery'
  : method === 'RAZORPAY' ? 'Razorpay / Online' : method ? labelEnum(method) : '—'
export const paymentStatusLabel = (method: string | null, status: string | null, orderStatus?: string) => {
  if (method === 'CASH_ON_DELIVERY' && status === 'SUCCESS') return 'Collected / Paid'
  if (method === 'CASH_ON_DELIVERY' && orderStatus === 'CANCELLED') return 'No payment collected'
  if (method === 'CASH_ON_DELIVERY' && status === 'PENDING') return 'Payment due'
  if (status === 'SUCCESS') return 'Paid'
  return status ? labelEnum(status) : '—'
}
export const validImageUrl = (value: string) => !value || value.startsWith('/') || /^https:\/\/\S+$/.test(value)
export const dateTime = (value: string | null) => value
  ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  : '—'
