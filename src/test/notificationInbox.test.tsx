import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NotificationInbox } from '../components/NotificationInbox'
import type { FoodNestNotification, NotificationPage } from '../types/notifications'

const notification: FoodNestNotification = {
  id: 'event-id', type: 'STORE_NEW_ORDER', title: 'New order', body: 'Order FN-41 is ready for acceptance.',
  orderId: 41, orderChannel: 'FOOD', aggregateType: 'ORDER', aggregateId: 41,
  read: false, createdAt: '2026-09-02T10:00:00',
}
const page = (items: FoodNestNotification[]): NotificationPage => ({
  content: items, number: 0, size: 20, totalElements: items.length, totalPages: 1,
})

describe('notification inbox', () => {
  it('renders unread operational copy and opens only after idempotent mark-read succeeds', async () => {
    const user = userEvent.setup(); const markRead = vi.fn().mockResolvedValue({ ...notification, read: true })
    const onOpen = vi.fn()
    render(<NotificationInbox title="Store notifications" description="Store updates"
      load={vi.fn().mockResolvedValue(page([notification]))} markRead={markRead}
      markAllRead={vi.fn().mockResolvedValue({ markedRead: 1 })} onOpenOrder={onOpen} />)

    await user.click(await screen.findByRole('button', { name: /New order/ }))

    await waitFor(() => expect(markRead).toHaveBeenCalledWith('event-id'))
    expect(onOpen).toHaveBeenCalledWith(notification)
    expect(screen.getByText('Unread')).toBeVisible()
  })

  it('supports read-all and refreshes authoritative state', async () => {
    const user = userEvent.setup(); const load = vi.fn().mockResolvedValue(page([notification]))
    const markAll = vi.fn().mockResolvedValue({ markedRead: 1 })
    render(<NotificationInbox title="Notifications" description="Updates" load={load}
      markRead={vi.fn()} markAllRead={markAll} onOpenOrder={vi.fn()} />)

    await user.click(await screen.findByRole('button', { name: 'Mark all read' }))

    await waitFor(() => expect(markAll).toHaveBeenCalledOnce())
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2))
  })

  it('renders empty and authorization error states without leaking notification data', async () => {
    const rendered = render(<NotificationInbox title="Notifications" description="Updates"
      load={vi.fn().mockResolvedValue(page([]))} markRead={vi.fn()} markAllRead={vi.fn()} onOpenOrder={vi.fn()} />)
    expect(await screen.findByText('No notifications require attention.')).toBeVisible()
    rendered.unmount()
    render(<NotificationInbox title="Notifications" description="Updates"
      load={vi.fn().mockRejectedValue(new Error('Notification not found'))} markRead={vi.fn()}
      markAllRead={vi.fn()} onOpenOrder={vi.fn()} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Notification not found')
  })
})
