import { useEffect, useRef, useCallback, useState } from 'react'

const AUTOSAVE_KEY_PREFIX = 'sis_autosave_'

interface AutosaveData<T> {
    data: T
    timestamp: number
    step: string
}

/**
 * Hook to autosave data to localStorage at specified intervals
 * @param data - The data to autosave
 * @param key - Unique key for this autosave (without prefix)
 * @param interval - Interval in milliseconds (default: 30000 = 30 seconds)
 * @param enabled - Whether autosave is enabled (default: true)
 * @returns Object with lastSaved timestamp and manual save function
 */
export function useAutosave<T>(
    data: T,
    key: string,
    interval: number = 30000,
    enabled: boolean = true
) {
    const storageKey = `${AUTOSAVE_KEY_PREFIX}${key}`
    const [lastSaved, setLastSaved] = useState<Date | null>(null)
    const [isSaving, setIsSaving] = useState(false)
    const dataRef = useRef(data)
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

    // Keep data ref up to date
    useEffect(() => {
        dataRef.current = data
    }, [data])

    // Function to perform the save
    const save = useCallback((currentStep?: string) => {
        if (!enabled) return

        setIsSaving(true)
        try {
            const saveData: AutosaveData<T> = {
                data: dataRef.current,
                timestamp: Date.now(),
                step: currentStep || '',
            }
            localStorage.setItem(storageKey, JSON.stringify(saveData))
            setLastSaved(new Date())
        } catch (error) {
            console.error('Autosave failed:', error)
        } finally {
            setIsSaving(false)
        }
    }, [enabled, storageKey])

    // Set up autosave interval
    useEffect(() => {
        if (!enabled) {
            if (intervalRef.current) {
                clearInterval(intervalRef.current)
                intervalRef.current = null
            }
            return
        }

        intervalRef.current = setInterval(() => {
            save()
        }, interval)

        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current)
            }
        }
    }, [enabled, interval, save])

    return {
        lastSaved,
        isSaving,
        save,
    }
}

/**
 * Hook to load autosaved data from localStorage
 * @param key - The autosave key (without prefix)
 * @returns Object with loaded data, timestamp, step, and clear function
 */
export function useLoadAutosave<T>(key: string) {
    const storageKey = `${AUTOSAVE_KEY_PREFIX}${key}`
    const [savedData, setSavedData] = useState<{
        data: T | null
        timestamp: number | null
        step: string | null
    }>({
        data: null,
        timestamp: null,
        step: null,
    })
    const [hasLoaded, setHasLoaded] = useState(false)

    useEffect(() => {
        try {
            const stored = localStorage.getItem(storageKey)
            if (stored) {
                const parsed: AutosaveData<T> = JSON.parse(stored)
                setSavedData({
                    data: parsed.data,
                    timestamp: parsed.timestamp,
                    step: parsed.step,
                })
            }
        } catch (error) {
            console.error('Failed to load autosave:', error)
        }
        setHasLoaded(true)
    }, [storageKey])

    const clearAutosave = useCallback(() => {
        try {
            localStorage.removeItem(storageKey)
            setSavedData({
                data: null,
                timestamp: null,
                step: null,
            })
        } catch (error) {
            console.error('Failed to clear autosave:', error)
        }
    }, [storageKey])

    return {
        ...savedData,
        hasLoaded,
        clearAutosave,
    }
}

/**
 * Hook to check if autosave exists without loading full data
 * @param key - The autosave key (without prefix)
 * @returns Object with exists flag and timestamp
 */
export function useAutosaveExists(key: string) {
    const storageKey = `${AUTOSAVE_KEY_PREFIX}${key}`
    const [exists, setExists] = useState(false)
    const [timestamp, setTimestamp] = useState<number | null>(null)

    useEffect(() => {
        try {
            const stored = localStorage.getItem(storageKey)
            if (stored) {
                const parsed: AutosaveData<unknown> = JSON.parse(stored)
                setExists(true)
                setTimestamp(parsed.timestamp)
            }
        } catch (error) {
            console.error('Failed to check autosave:', error)
        }
    }, [storageKey])

    return { exists, timestamp }
}

/**
 * Format timestamp for display
 * @param timestamp - Unix timestamp in milliseconds
 * @returns Formatted time string
 */
export function formatLastSaved(timestamp: number | null): string {
    if (!timestamp) return ''

    const date = new Date(timestamp)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) {
        return 'Just now'
    } else if (diffMins < 60) {
        return `${diffMins} min ago`
    } else if (diffHours < 24) {
        return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`
    } else if (diffDays < 7) {
        return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`
    } else {
        return date.toLocaleDateString()
    }
}

export default useAutosave
