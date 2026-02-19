import { useEffect, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useWebSocket, WebSocketMessage, LeadUpdatePayload, LeadCreatePayload, LeadDeletePayload, LeadMovePayload } from './useWebSocket'
import { Lead, LeadStatus } from '../utils/api'

interface UseRealtimeLeadsOptions {
    onLeadUpdated?: (lead: Lead, changedBy: string) => void
    onLeadCreated?: (lead: Lead, createdBy: string) => void
    onLeadDeleted?: (leadId: string, deletedBy: string, studentName?: string) => void
    onLeadMoved?: (leadId: string, oldStatus: LeadStatus, newStatus: LeadStatus, movedBy: string, movedByName?: string) => void
    showToast?: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void
}

export function useRealtimeLeads(options: UseRealtimeLeadsOptions = {}) {
    const { onLeadUpdated, onLeadCreated, onLeadDeleted, onLeadMoved, showToast } = options
    const queryClient = useQueryClient()
    const { subscribe, isConnected } = useWebSocket()

    // Handle lead updated
    const handleLeadUpdated = useCallback(
        (message: WebSocketMessage<LeadUpdatePayload>) => {
            const { lead, user_id } = message.payload

            // Update React Query cache
            queryClient.setQueryData<Lead[]>(['leads'], (old) => {
                if (!old) return old
                return old.map((l) => (l.id === lead.id ? { ...l, ...lead } : l))
            })

            // Update individual lead cache if exists
            queryClient.setQueryData(['leads', lead.id], lead)

            // Show toast for updates by other users
            if (showToast) {
                const currentUserId = queryClient.getQueryData<{ id: string }>(['user'])?.id
                if (user_id !== currentUserId) {
                    const studentName = `${lead.student_first_name} ${lead.student_last_name}`
                    showToast(`Lead "${studentName}" was updated`, 'info')
                }
            }

            onLeadUpdated?.(lead, user_id)
        },
        [queryClient, onLeadUpdated, showToast]
    )

    // Handle lead created
    const handleLeadCreated = useCallback(
        (message: WebSocketMessage<LeadCreatePayload>) => {
            const { lead, user_id } = message.payload

            // Add to React Query cache
            queryClient.setQueryData<Lead[]>(['leads'], (old) => {
                if (!old) return [lead]
                // Check if lead already exists (could happen due to optimistic updates)
                if (old.some((l) => l.id === lead.id)) {
                    return old.map((l) => (l.id === lead.id ? lead : l))
                }
                return [lead, ...old]
            })

            // Update stats
            queryClient.invalidateQueries({ queryKey: ['leads', 'stats'] })

            // Show toast for creations by other users
            if (showToast) {
                const currentUserId = queryClient.getQueryData<{ id: string }>(['user'])?.id
                if (user_id !== currentUserId) {
                    const studentName = `${lead.student_first_name} ${lead.student_last_name}`
                    showToast(`New lead "${studentName}" was added`, 'success')
                }
            }

            onLeadCreated?.(lead, user_id)
        },
        [queryClient, onLeadCreated, showToast]
    )

    // Handle lead deleted
    const handleLeadDeleted = useCallback(
        (message: WebSocketMessage<LeadDeletePayload>) => {
            const { lead_id, user_id, student_name } = message.payload

            // Remove from React Query cache
            queryClient.setQueryData<Lead[]>(['leads'], (old) => {
                if (!old) return old
                return old.filter((l) => l.id !== lead_id)
            })

            // Remove individual lead cache
            queryClient.removeQueries({ queryKey: ['leads', lead_id] })

            // Update stats
            queryClient.invalidateQueries({ queryKey: ['leads', 'stats'] })

            // Show toast for deletions by other users
            if (showToast) {
                const currentUserId = queryClient.getQueryData<{ id: string }>(['user'])?.id
                if (user_id !== currentUserId) {
                    showToast(`Lead "${student_name || 'Unknown'}" was deleted`, 'warning')
                }
            }

            onLeadDeleted?.(lead_id, user_id, student_name)
        },
        [queryClient, onLeadDeleted, showToast]
    )

    // Handle lead moved (Kanban drag-and-drop)
    const handleLeadMoved = useCallback(
        (message: WebSocketMessage<LeadMovePayload>) => {
            const { lead_id, old_status, new_status, user_id, user_name, lead } = message.payload

            // Update React Query cache
            queryClient.setQueryData<Lead[]>(['leads'], (old) => {
                if (!old) return old
                return old.map((l) =>
                    l.id === lead_id ? { ...l, status: new_status, ...(lead || {}) } : l
                )
            })

            // Update individual lead cache if exists
            if (lead) {
                queryClient.setQueryData(['leads', lead_id], lead)
            }

            // Update stats
            queryClient.invalidateQueries({ queryKey: ['leads', 'stats'] })

            // Show toast for moves by other users
            if (showToast) {
                const currentUserId = queryClient.getQueryData<{ id: string }>(['user'])?.id
                if (user_id !== currentUserId) {
                    const displayName = user_name || 'Someone'
                    const statusLabels: Record<LeadStatus, string> = {
                        new: 'New',
                        contacted: 'Contacted',
                        qualified: 'Qualified',
                        applied: 'Applied',
                        enrolled: 'Enrolled',
                        rejected: 'Rejected',
                    }
                    showToast(
                        `${displayName} moved a lead from "${statusLabels[old_status]}" to "${statusLabels[new_status]}"`,
                        'info'
                    )
                }
            }

            onLeadMoved?.(lead_id, old_status, new_status, user_id, user_name)
        },
        [queryClient, onLeadMoved, showToast]
    )

    // Subscribe to WebSocket events
    useEffect(() => {
        if (!isConnected) return

        const unsubUpdated = subscribe('LEAD_UPDATED', handleLeadUpdated)
        const unsubCreated = subscribe('LEAD_CREATED', handleLeadCreated)
        const unsubDeleted = subscribe('LEAD_DELETED', handleLeadDeleted)
        const unsubMoved = subscribe('LEAD_MOVED', handleLeadMoved)

        return () => {
            unsubUpdated()
            unsubCreated()
            unsubDeleted()
            unsubMoved()
        }
    }, [isConnected, subscribe, handleLeadUpdated, handleLeadCreated, handleLeadDeleted, handleLeadMoved])

    return {
        isConnected,
    }
}

export default useRealtimeLeads
