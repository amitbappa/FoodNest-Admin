import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { WithholdingPage } from '../pages/WithholdingPage'

const mock = vi.hoisted(()=>vi.fn())
vi.mock('../api/client',()=>({apiRequest:mock}))
describe('statutory preparation console',()=>{
  it('filters unresolved decisions and offers no posting action for an unresolved correction',async()=>{
    mock.mockImplementation(async(path:string)=>{
      if(path.endsWith('/capabilities'))return {preparation:true,policyChanges:true}
      if(path.includes('/corrections'))return [{id:3,result:'UNRESOLVED',reason:'ORDER_WIDE_REFUND_SCOPE_UNSUPPORTED',posted_amount:0}]
      return [{id:2,category:'INCOME_TDS',result:'UNRESOLVED',posted_amount:null}]
    })
    const user=userEvent.setup()
    render(<WithholdingPage/>)
    expect(await screen.findByText('INCOME_TDS',{selector:'td'})).toBeVisible()
    await user.type(screen.getByLabelText('Order ID'),'11')
    await user.selectOptions(screen.getByLabelText('Decision'),'UNRESOLVED')
    await user.click(screen.getByRole('button',{name:'Filter'}))
    await waitFor(()=>expect(mock).toHaveBeenCalledWith('/api/admin/withholding-console/decisions?order=11&result=UNRESOLVED',expect.anything()))
    await user.selectOptions(screen.getByLabelText('Register'),'corrections')
    expect(await screen.findByText('ORDER_WIDE_REFUND_SCOPE_UNSUPPORTED')).toBeVisible()
    expect(screen.queryByRole('button',{name:'Post supported correction'})).not.toBeInTheDocument()
  })

  it('keeps the authorized empty register visible without mutation controls when disabled',async()=>{
    mock.mockImplementation(async(path:string)=>path.endsWith('/capabilities')?{preparation:false,policyChanges:false}:[])
    const user=userEvent.setup()
    render(<WithholdingPage/>)
    expect(await screen.findByRole('status')).toHaveTextContent('Statutory processing is disabled')
    await user.selectOptions(screen.getByLabelText('Register'),'policies')
    expect(await screen.findByText('No records match this view.')).toBeVisible()
    expect(screen.queryByText('Draft a synthetic policy')).not.toBeInTheDocument()
  })
})
