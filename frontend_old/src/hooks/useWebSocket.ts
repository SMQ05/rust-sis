import { useEffect, useRef, useState, useCallback } from 'react'
import { useAuthStore } from '../store/auth'

// WebSocket message types (must match backend)
export type MessageType =
    | 'LEAD_UPDATED'
    | 'LEAD_CREATED'
    | 'LEAD_DELETED'
    | 'LEAD_MOVED'
    | 'CONNECTED'
    | 'DISCONNECTED'
    | 'ERROR'
    | 'PING'
    | 'PONG'
    | 'USER_JOINED'
    | 'USER_LEFT'
    | 'TYPING_START'
    | 'TYPING_STOP'

export interface WebSocketMessage<T = unknown> {
    type: MessageType
    payload: T
    timestamp: string
    user_id?: string
    school_id?: string
}

export interface LeadUpdatePayload {
    lead: Lead
    user_id: string
    changed_fields?: string[]
}

export interface LeadCreatePayload {
    lead: Lead
    user_id: string
}

export interface LeadDeletePayload {
    lead_id: string
    user_id: string
    student_name?: string
}

export interface LeadMovePayload {
    lead_id: string
    old_status: LeadStatus
    new_status: LeadStatus
    user_id: string
    user_name?: string
    lead?: Lead
}

export interface ConnectedPayload {
    user_id: string
    school_id: string
    role: string
    message: string
}

export interface UserPresencePayload {
    user_id: string
    user_name: string
    role: string
    school_id: string
}

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'applied' | 'enrolled' | 'rejected'

export interface Lead {
    id: string
    school_id: string
    status: LeadStatus
    source: string
    first_name: string
    last_name: string
    email: string
    phone: string
    student_first_name: string
    student_last_name: string
    grade_applying: string
    academic_year: string
    assigned_to_id?: string
    last_contact_at?: string
    next_follow_up_at?: string
    notes: unknown[]
    created_at: string
    updated_at: string
}

type MessageHandler<T = unknown> = (message: WebSocketMessage<T>) => void

interface UseWebSocketOptions {
    onConnect?: () => void
    onDisconnect?: () => void
    onError?: (error: Event) => void
    reconnect?: boolean
    reconnectInterval?: number
    maxReconnectAttempts?: number
}

export function useWebSocket(options: UseWebSocketOptions = {}) {
    const {
        onConnect,
        onDisconnect,
        onError,
        reconnect = true,
        reconnectInterval = 3000,
        maxReconnectAttempts = 10,
    } = options

    const { accessToken, isAuthenticated } = useAuthStore()
    const [isConnected, setIsConnected] = useState(false)
    const [onlineUsers, setOnlineUsers] = useState<string[]>([])

    const ws = useRef<WebSocket | null>(null)
    const reconnectAttempts = useRef(0)
    const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const messageHandlers = useRef<Map<MessageType, Set<MessageHandler>>>(new Map())
    const pingInterval = useRef<ReturnType<typeof setInterval> | null>(null)

    // Build WebSocket URL with token
    const getWsUrl = useCallback(() => {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        const host = window.location.host
        const token = accessToken || ''
        return `${protocol}//${host}/ws?token=${encodeURIComponent(token)}`
    }, [accessToken])

    // Connect to WebSocket
    const connect = useCallback(() => {
        if (!isAuthenticated || !accessToken) {
            return
        }

        if (ws.current?.readyState === WebSocket.OPEN) {
            return
        }

        try {
            const wsUrl = getWsUrl()
            ws.current = new WebSocket(wsUrl)

            ws.current.onopen = () => {
                console.log('WebSocket connected')
                setIsConnected(true)
                reconnectAttempts.current = 0

                // Start ping interval
                if (pingInterval.current) {
                    clearInterval(pingInterval.current)
                }
                pingInterval.current = setInterval(() => {
                    sendPing()
                }, 30000) // Ping every 30 seconds

                onConnect?.()
            }

            ws.current.onmessage = (event) => {
                try {
                    const message: WebSocketMessage = JSON.parse(event.data)
                    handleMessage(message)
                } catch (err) {
                    console.error('Failed to parse WebSocket message:', err)
                }
            }

            ws.current.onclose = () => {
                console.log('WebSocket disconnected')
                setIsConnected(false)
                setOnlineUsers([])

                // Clear ping interval
                if (pingInterval.current) {
                    clearInterval(pingInterval.current)
                    pingInterval.current = null
                }

                onDisconnect?.()

                // Attempt reconnection
                if (reconnect && reconnectAttempts.current < maxReconnectAttempts) {
                    reconnectAttempts.current++
                    const delay = Math.min(
                        reconnectInterval * Math.pow(2, reconnectAttempts.current - 1),
                        30000 // Max 30 seconds
                    )
                    console.log(`Reconnecting in ${delay}ms (attempt ${reconnectAttempts.current})`)

                    if (reconnectTimer.current) {
                        clearTimeout(reconnectTimer.current)
                    }
                    reconnectTimer.current = setTimeout(() => {
                        connect()
                    }, delay)
                }
            }

            ws.current.onerror = (error) => {
                console.error('WebSocket error:', error)
                onError?.(error)
            }
        } catch (err) {
            console.error('Failed to create WebSocket:', err)
        }
    }, [accessToken, isAuthenticated, reconnect, reconnectInterval, maxReconnectAttempts, onConnect, onDisconnect, onError, getWsUrl])

    // Disconnect from WebSocket
    const disconnect = useCallback(() => {
        if (reconnectTimer.current) {
            clearTimeout(reconnectTimer.current)
            reconnectTimer.current = null
        }
        if (pingInterval.current) {
            clearInterval(pingInterval.current)
            pingInterval.current = null
        }
        if (ws.current) {
            ws.current.close()
            ws.current = null
        }
        reconnectAttempts.current = maxReconnectAttempts // Prevent auto-reconnect
    }, [maxReconnectAttempts])

    // Send message to server
    const sendMessage = useCallback(<T = unknown>(type: MessageType, payload: T) => {
        if (ws.current?.readyState === WebSocket.OPEN) {
            const message: WebSocketMessage<T> = {
                type,
                payload,
                timestamp: new Date().toISOString(),
            }
            ws.current.send(JSON.stringify(message))
        } else {
            console.warn('WebSocket is not connected')
        }
    }, [])

    // Send ping message
    const sendPing = useCallback(() => {
        if (ws.current?.readyState === WebSocket.OPEN) {
            sendMessage('PING', { timestamp: Date.now() })
        }
    }, [sendMessage])

    // Handle incoming messages
    const handleMessage = useCallback((message: WebSocketMessage<unknown>) => {
        // Update online users for presence events
        if (message.type === 'USER_JOINED') {
            const payload = message.payload as UserPresencePayload
            setOnlineUsers((prev) =>
                prev.includes(payload.user_id) ? prev : [...prev, payload.user_id]
            )
        } else if (message.type === 'USER_LEFT') {
            const payload = message.payload as UserPresencePayload
            setOnlineUsers((prev) => prev.filter((id) => id !== payload.user_id))
        } else if (message.type === 'CONNECTED') {
            // Connection established, could track own connection here
        }

        // Call registered handlers
        const handlers = messageHandlers.current.get(message.type)
        if (handlers) {
            handlers.forEach((handler) => {
                try {
                    handler(message)
                } catch (err) {
                    console.error('Message handler error:', err)
                }
            })
        }
    }, [])

    // Subscribe to message type
    const subscribe = useCallback(<T = unknown>(type: MessageType, handler: MessageHandler<T>) => {
        if (!messageHandlers.current.has(type)) {
            messageHandlers.current.set(type, new Set())
        }
        const handlers = messageHandlers.current.get(type)!
        handlers.add(handler as MessageHandler)

        // Return unsubscribe function
        return () => {
            handlers.delete(handler as MessageHandler)
            if (handlers.size === 0) {
                messageHandlers.current.delete(type)
            }
        }
    }, [])

    // Subscribe to multiple message types at once
    const subscribeToMany = useCallback(
        <T = unknown>(types: MessageType[], handler: MessageHandler<T>) => {
            const unsubscribers = types.map((type) => subscribe(type, handler))
            return () => {
                unsubscribers.forEach((unsub) => unsub())
            }
        },
        [subscribe]
    )

    // Auto-connect when authenticated
    useEffect(() => {
        if (isAuthenticated && accessToken) {
            connect()
        } else {
            disconnect()
        }

        return () => {
            disconnect()
        }
    }, [isAuthenticated, accessToken, connect, disconnect])

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            disconnect()
            messageHandlers.current.clear()
        }
    }, [disconnect])

    return {
        isConnected,
        onlineUsers,
        connect,
        disconnect,
        subscribe,
        subscribeToMany,
        sendMessage,
    }
}

export default useWebSocket
