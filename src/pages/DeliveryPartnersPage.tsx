import {useCallback,useEffect,useState} from 'react'
import {deliveryEconomicsApi} from '../api/deliveryEconomicsApi'
import {storesApi} from '../api/catalogApi'
import {Feedback} from '../components/Feedback'
import {ApiError} from '../api/client'
import type {Store} from '../types/catalog'
import type {DeliveryOwner,DeliveryProvider,ProviderRequest,StoreDeliveryPolicy} from '../types/deliveryEconomics'
import {labelEnum,money} from '../utils/format'

const blank:ProviderRequest={code:'',name:'',providerType:'THIRD_PARTY',linkedStoreId:null,active:true,settlementRecipientType:'DELIVERY_PROVIDER',paymentCollector:'BAZAARILLA',deliveryFeeBeneficiary:'DELIVERY_PROVIDER',platformServiceFeePayer:'DELIVERY_PROVIDER',compensationResponsibility:'DELIVERY_PROVIDER',serviceFeeMode:'NONE',serviceFeeValue:0,baseDeliveryPay:0,currency:'INR',reason:''}
export function DeliveryPartnersPage(){
 const [providers,setProviders]=useState<DeliveryProvider[]>([]),[stores,setStores]=useState<Store[]>([]),[selectedStore,setSelectedStore]=useState(0)
 const [policy,setPolicy]=useState<StoreDeliveryPolicy|null>(null),[form,setForm]=useState<ProviderRequest>(blank),[editingId,setEditingId]=useState<number|null>(null),[error,setError]=useState(''),[message,setMessage]=useState('')
 const [providerBusy,setProviderBusy]=useState(false),[needsProviderRefresh,setNeedsProviderRefresh]=useState(false)
 const load=useCallback(()=>Promise.all([deliveryEconomicsApi.providers(),storesApi.list({size:100})]).then(([p,s])=>{setProviders(p);setStores(s.content);setSelectedStore(v=>v||s.content[0]?.id||0)}).catch((e:unknown)=>setError(e instanceof Error?e.message:'Delivery configuration could not be loaded')),[])
 useEffect(()=>{void load()},[load]);useEffect(()=>{if(selectedStore)void deliveryEconomicsApi.storePolicy(selectedStore).then(setPolicy).catch((e:unknown)=>setError(e instanceof Error?e.message:'Store policy could not be loaded'))},[selectedStore])
 const execute=async(operation:()=>Promise<unknown>,success:string)=>{setError('');setMessage('');try{await operation();setMessage(success);await load();if(selectedStore)setPolicy(await deliveryEconomicsApi.storePolicy(selectedStore))}catch(e){setError(e instanceof Error?e.message:'Save failed')}}
 const closeProvider = () => {setForm(blank);setEditingId(null);setNeedsProviderRefresh(false)}
 const reloadProvider = async (id: number) => {
   const latestProviders = await deliveryEconomicsApi.providers()
   setProviders(latestProviders)
   const latest = latestProviders.find(provider => provider.id === id)
   if (!latest) throw new Error('This provider is no longer available.')
   setForm({...latest,expectedVersion:latest.version,reason:''})
   setNeedsProviderRefresh(false)
 }
 const retryProviderRefresh = async () => {
   if (editingId == null || providerBusy) return
   setProviderBusy(true)
   try {
     await reloadProvider(editingId)
     setError('Review the latest provider settings and enter a new audit reason before saving.')
   } catch (failure) {
     setError(failure instanceof Error ? failure.message : 'Provider settings could not be refreshed')
   } finally { setProviderBusy(false) }
 }
 const saveProvider = async (event: React.FormEvent) => {
   event.preventDefault()
   if (providerBusy || needsProviderRefresh) return
   setProviderBusy(true);setError('');setMessage('')
   try {
     const saved = editingId
       ? await deliveryEconomicsApi.updateProvider(editingId,form)
       : await deliveryEconomicsApi.createProvider(form)
     setProviders(current => editingId ? current.map(p => p.id === saved.id ? saved : p) : [...current,saved])
     setMessage(editingId ? 'Delivery provider updated.' : 'Delivery provider created.')
     closeProvider()
   } catch (failure) {
     const detail = failure instanceof Error ? failure.message : 'Save failed'
     if (editingId != null && failure instanceof ApiError && failure.status === 409) {
       setNeedsProviderRefresh(true)
       try {
         await reloadProvider(editingId)
         setError(detail + '. Review the latest provider settings and enter a new audit reason before saving.')
       } catch {
         setError(detail + '. Reload the provider settings before saving.')
       }
     } else setError(detail)
   } finally { setProviderBusy(false) }
 }
 const editProvider=(provider:DeliveryProvider)=>{setEditingId(provider.id);setForm({...provider,expectedVersion:provider.version,reason:''});setNeedsProviderRefresh(false);window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'})}
 const ownerOptions=(policy?.deliveryMode==='PLATFORM_DELIVERY'?['PLATFORM']:policy?.deliveryMode==='SELLER_DELIVERY'?['SELLER']:['PLATFORM','SELLER','THIRD_PARTY']) as DeliveryOwner[]
 return <><div className="page-heading"><div><h1>Delivery Partners</h1><p>Configure concrete delivery ownership, provider isolation, and future-order settlement policy.</p></div></div>{error&&<Feedback kind="error" message={error}/>} {message&&<Feedback kind="success" message={message}/>}<section className="section-card"><h2>Store delivery capability</h2><div className="form-grid"><div className="field"><label>Store</label><select value={selectedStore} onChange={e=>setSelectedStore(Number(e.target.value))}>{stores.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>{policy&&<><div className="field"><label>Delivery mode</label><select value={policy.deliveryMode} onChange={e=>setPolicy({...policy,deliveryMode:e.target.value as StoreDeliveryPolicy['deliveryMode']})}>{['PLATFORM_DELIVERY','SELLER_DELIVERY','HYBRID'].map(v=><option key={v}>{v}</option>)}</select></div><div className="field"><label>Resolved owner for future Orders</label><select value={policy.defaultDeliveryOwner} onChange={e=>setPolicy({...policy,defaultDeliveryOwner:e.target.value as DeliveryOwner})}>{ownerOptions.map(v=><option key={v}>{v}</option>)}</select></div><div className="field"><label>Provider</label><select value={policy.defaultDeliveryProviderId??''} onChange={e=>setPolicy({...policy,defaultDeliveryProviderId:Number(e.target.value)||null})}><option value="">Automatically resolve</option>{providers.filter(p=>p.active&&p.providerType===policy.defaultDeliveryOwner).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div><div className="field"><label>Mandatory audit reason</label><input id="policy-reason" placeholder="Why this delivery policy changes"/></div></>}</div>{policy&&<button onClick={()=>{const input=document.querySelector<HTMLInputElement>('#policy-reason');const reason=input?.value.trim()??'';if(!reason){setError('Audit reason is required');return}void execute(()=>deliveryEconomicsApi.updateStorePolicy(policy.storeId,{deliveryMode:policy.deliveryMode,defaultDeliveryOwner:policy.defaultDeliveryOwner,defaultDeliveryProviderId:policy.defaultDeliveryProviderId,reason}),'Store delivery policy saved for future Orders.')}}>Save delivery policy</button>}<p><small>HYBRID is a Store capability. Every new Order snapshots one concrete owner and provider.</small></p></section>
 <section className="section-card"><h2>Providers</h2><div className="table-wrap"><table><thead><tr><th>Provider</th><th>Type</th><th>Settlement</th><th>Delivery pay</th><th>Service fee</th><th>Status</th><th>Action</th></tr></thead><tbody>{providers.map(p=><tr key={p.id}><td>{p.name}<small>{p.code}</small></td><td>{labelEnum(p.providerType)}</td><td>{labelEnum(p.settlementRecipientType)}</td><td>{money(p.baseDeliveryPay,p.currency)}</td><td>{labelEnum(p.serviceFeeMode)} · {p.serviceFeeValue}</td><td>{p.active?'Active':'Inactive'}</td><td><button className="link-button" disabled={providerBusy} onClick={()=>editProvider(p)}>Edit</button></td></tr>)}</tbody></table></div></section>
 <form className="section-card operator-form" onSubmit={event=>void saveProvider(event)}><h2>{editingId?'Edit provider':'Add delivery provider'}</h2><div className="form-grid"><div className="field"><label htmlFor="provider-code">Code</label><input id="provider-code" disabled={editingId!=null} value={form.code} onChange={e=>setForm({...form,code:e.target.value})}/></div><div className="field"><label htmlFor="provider-name">Name</label><input id="provider-name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></div><div className="field"><label htmlFor="provider-type">Provider type</label><select id="provider-type" disabled={editingId!=null} value={form.providerType} onChange={e=>setForm({...form,providerType:e.target.value as ProviderRequest['providerType'],linkedStoreId:e.target.value==='SELLER'?form.linkedStoreId:null})}><option>PLATFORM</option><option>SELLER</option><option>THIRD_PARTY</option></select></div>{form.providerType==='SELLER'&&<div className="field"><label htmlFor="provider-store">Linked Seller Store</label><select id="provider-store" disabled={editingId!=null} value={form.linkedStoreId??''} onChange={e=>setForm({...form,linkedStoreId:Number(e.target.value)||null})}><option value="">Select Store</option>{stores.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>}<div className="field"><label>Settlement recipient</label><select value={form.settlementRecipientType} onChange={e=>setForm({...form,settlementRecipientType:e.target.value as ProviderRequest['settlementRecipientType']})}><option>DELIVERY_PROVIDER</option><option>RIDER</option><option>SELLER</option><option>PLATFORM</option></select></div><div className="field"><label>Base delivery pay</label><input type="number" min="0" step="0.01" value={form.baseDeliveryPay} onChange={e=>setForm({...form,baseDeliveryPay:Number(e.target.value)})}/></div><div className="field"><label>Service fee</label><select value={form.serviceFeeMode} onChange={e=>setForm({...form,serviceFeeMode:e.target.value as ProviderRequest['serviceFeeMode']})}><option>NONE</option><option>FIXED_PER_DELIVERY</option><option>PERCENTAGE_OF_DELIVERY_FEE</option></select></div><div className="field"><label>Fee value</label><input type="number" min="0" step="0.0001" value={form.serviceFeeValue} onChange={e=>setForm({...form,serviceFeeValue:Number(e.target.value)})}/></div><div className="field"><label><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/> Active</label></div><div className="field"><label htmlFor="provider-reason">Mandatory audit reason</label><input id="provider-reason" value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})}/></div></div><button disabled={providerBusy||needsProviderRefresh||!form.code.trim()||!form.name.trim()||!form.reason.trim()||(form.providerType==='SELLER'&&!form.linkedStoreId)}>{editingId?'Save provider':'Create provider'}</button>{needsProviderRefresh&&<button type="button" disabled={providerBusy} onClick={()=>void retryProviderRefresh()}>Reload provider</button>}{editingId&&<button type="button" className="secondary-button" disabled={providerBusy} onClick={closeProvider}>Cancel</button>}</form></>
}
