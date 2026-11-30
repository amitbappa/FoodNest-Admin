export function statementMoney(value: number, currency: string | null | undefined) {
  if (!currency || !/^[A-Z]{3}$/.test(currency)) return `${value} (currency unqualified)`
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(value) }
  catch { return `${value} (${currency}; currency unqualified)` }
}
