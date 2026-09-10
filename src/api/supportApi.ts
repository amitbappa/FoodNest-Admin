import {apiRequest,bearerApiRequest} from './client'
import type {IssueStatus,IssueType,OrderIssue,OrderRefund,PartialRefundInput,SupportPage} from '../types/support'
export const adminSupportApi={
 list:(status?:IssueStatus,type?:IssueType,storeId?:number,search?:string,from?:string,to?:string)=>{const q=new URLSearchParams({size:'100',sort:'createdAt,desc'});if(status)q.set('status',status);if(type)q.set('type',type);if(storeId)q.set('storeId',String(storeId));if(search)q.set('search',search);if(from)q.set('from',from);if(to)q.set('to',to);return apiRequest<SupportPage<OrderIssue>>(`/api/admin/issues?${q}`)},
 detail:(id:number)=>apiRequest<OrderIssue>(`/api/admin/issues/${id}`),
 review:(id:number)=>apiRequest<OrderIssue>(`/api/admin/issues/${id}/review`,{method:'POST'}),
 requestStore:(id:number,note:string)=>apiRequest<OrderIssue>(`/api/admin/issues/${id}/request-store-response`,{method:'POST',body:JSON.stringify({note})}),
 resolve:(id:number,resolutionCode:string,notes:string)=>apiRequest<OrderIssue>(`/api/admin/issues/${id}/resolve`,{method:'POST',body:JSON.stringify({resolutionCode,notes})}),
 reject:(id:number,note:string)=>apiRequest<OrderIssue>(`/api/admin/issues/${id}/reject`,{method:'POST',body:JSON.stringify({note})}),
 refund:(id:number,input:PartialRefundInput)=>apiRequest<OrderRefund>(`/api/admin/issues/${id}/refunds`,{method:'POST',body:JSON.stringify(input)}),
 completeManual:(id:number,externalReference:string)=>apiRequest<OrderRefund>(`/api/admin/issues/refunds/${id}/complete-manual`,{method:'POST',body:JSON.stringify({externalReference})}),
 retryRefund:(id:number)=>apiRequest<OrderRefund>(`/api/admin/issues/refunds/${id}/retry`,{method:'POST'}),
}
export const storeSupportApi={list:(token:string,storeId:number,status?:IssueStatus)=>bearerApiRequest<SupportPage<OrderIssue>>(`/api/store-operator/stores/${storeId}/issues?size=100&sort=createdAt,desc${status?`&status=${status}`:''}`,token),detail:(token:string,storeId:number,id:number)=>bearerApiRequest<OrderIssue>(`/api/store-operator/stores/${storeId}/issues/${id}`,token),respond:(token:string,storeId:number,id:number,note:string)=>bearerApiRequest<OrderIssue>(`/api/store-operator/stores/${storeId}/issues/${id}/response`,token,{method:'POST',body:JSON.stringify({note})})}
