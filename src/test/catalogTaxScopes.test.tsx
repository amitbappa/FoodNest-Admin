import {render,screen} from '@testing-library/react'
import {it,expect} from 'vitest'
import {CatalogTaxScopes} from '../components/CatalogTaxScopes'
import {SellerRefundLedger} from '../components/SellerRefundLedger'
import type {SettlementEntry} from '../types/settlements'

it('labels reviewed variant scopes with destination and effective dates without quoting a universal rate',()=>{
 render(<CatalogTaxScopes tax={{status:'CONDITIONAL_REVIEWED_SCOPES',classificationLevel:'VARIANT',classificationRevision:3,
 classificationCode:'1234',pricingBasis:'INCLUSIVE',scopes:[{policy_code:'QA-MIXED',revision:2,version:4,treatment:'TAXABLE',
 pricing_basis:'INCLUSIVE',effective_from:'2026-01-01',origin_code:'19',destination_code:'21',registration_category:'REGULAR',
 classification_conditions:'FOOD:PACKAGED',conditions:'Synthetic eligibility only'}]}}/>)
 expect(screen.getByText(/Variant-specific classification/)).toHaveTextContent('HSN/SAC 1234')
 expect(screen.getByText(/QA-MIXED/)).toHaveTextContent('revision 2 · version 4')
 expect(screen.getByText(/Jurisdiction/)).toHaveTextContent('19 → 21')
 expect(screen.getByText(/Effective from/)).toHaveTextContent('2026-01-01')
})
it('keeps unresolved pricing and tax distinct from zero tax',()=>{
 render(<CatalogTaxScopes tax={{status:'UNRESOLVED'}}/>)
 expect(screen.getByText('Pricing basis: Unresolved')).toBeVisible()
 expect(screen.getByText(/No zero-percent rate is inferred/)).toBeVisible()
 expect(screen.queryByText('0%')).toBeNull()
})
it('separates a funding review from recorded pending and paid ledger entries',()=>{
 const entry={entryType:'REFUND_DEBIT',direction:'DEBIT',amount:12,currency:'INR'}
 render(<SellerRefundLedger reviewOutstanding entries={[
  {...entry,id:1,status:'PENDING'},
  {...entry,id:2,status:'PAID',payoutBatchId:3},
 ] as SettlementEntry[]}/>)
 expect(screen.getByText(/not an approved Seller deduction/)).toBeVisible()
 expect(screen.getByText(/Pending — not settled/)).toBeVisible()
 expect(screen.getByText(/Payout batch 3/)).toHaveTextContent('Paid')
})
