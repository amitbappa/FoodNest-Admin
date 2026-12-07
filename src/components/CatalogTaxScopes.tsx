import type {CatalogTax} from '../api/complianceApi'

export function CatalogTaxScopes({tax}:{tax?:CatalogTax}) {
 return <section aria-label="Reviewed catalog tax">
   <h3>Reviewed catalog tax</h3>
   {tax?.classificationLevel&&<p>{tax.classificationLevel==='VARIANT'?'Variant-specific classification':'Product-level classification'} · revision {tax.classificationRevision}
     {tax.classification&&' · '+tax.classification}{tax.classificationCode&&' · HSN/SAC '+tax.classificationCode}</p>}
   <p>Pricing basis: {tax?.pricingBasis==='INCLUSIVE'?'Tax-inclusive':tax?.pricingBasis==='EXCLUSIVE'?'Tax-exclusive':'Unresolved'}</p>
   {tax?.status!=='CONDITIONAL_REVIEWED_SCOPES'?<p>Tax determination unresolved. No zero-percent rate is inferred.</p>:<>
     <p>Reviewed policy scopes. Checkout determines applicability from supplier registration, origin, destination, transaction date and applicable conditions.</p>
     <ul>{tax.scopes?.map(s=><li key={s.policy_code+':'+s.revision}>
       <strong>{s.policy_code} · revision {s.revision} · version {s.version}</strong>
       <p>Jurisdiction {s.origin_code} → {s.destination_code} · {s.registration_category} · {s.treatment} · {s.pricing_basis}</p>
       <p>Effective from {s.effective_from}{s.effective_until&&' · Ends before '+s.effective_until}{s.superseded_from&&' · Superseded from '+s.superseded_from}</p>
       <p>{s.classification_conditions} · {s.conditions}</p>
     </li>)}</ul>
   </>}
 </section>
}
