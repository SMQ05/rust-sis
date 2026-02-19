import { useState, useCallback, useEffect, useRef } from 'react'
import { v4 as uuidv4 } from 'uuid'
import type { FormField, FormTemplate, FieldType, ValidationRule, ConditionalLogic } from '../types/form-builder'

const STORAGE_KEY = 'form-builder-draft'
const MAX_HISTORY = 50

const createDefaultField = (type: FieldType, order: number): FormField => {
    const baseField: FormField = {
        id: uuidv4(),
        type,
        label: getDefaultLabel(type),
        required: false,
        order,
    }

    switch (type) {
        case 'text':
        case 'email':
        case 'phone':
            baseField.placeholder = `Enter ${baseField.label.toLowerCase()}`
            break
        case 'textarea':
            baseField.placeholder = 'Enter your message'
            break
        case 'number':
            baseField.placeholder = '0'
            break
        case 'select':
        case 'radio':
        case 'checkboxes':
            baseField.options = ['Option 1', 'Option 2', 'Option 3']
            break
        case 'section':
            baseField.label = 'Section Header'
            break
    }

    return baseField
}

const getDefaultLabel = (type: FieldType): string => {
    const labels: Record<FieldType, string> = {
        text: 'Text Field',
        textarea: 'Text Area',
        email: 'Email Address',
        phone: 'Phone Number',
        number: 'Number',
        date: 'Date',
        select: 'Dropdown',
        radio: 'Radio Buttons',
        checkbox: 'Checkbox',
        checkboxes: 'Checkboxes',
        file: 'File Upload',
        section: 'Section',
    }
    return labels[type]
}

const createEmptyTemplate = (): FormTemplate => ({
    name: 'Untitled Form',
    description: '',
    fields: [],
    isActive: false,
})

interface UseFormBuilderOptions {
    initialTemplate?: FormTemplate
    onSave?: (template: FormTemplate) => Promise<void>
    autoSave?: boolean
}

export function useFormBuilder(options: UseFormBuilderOptions = {}) {
    const { initialTemplate, onSave, autoSave = true } = options

    const [template, setTemplate] = useState<FormTemplate>(() => {
        // Try to restore from localStorage or use initial/empty template
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem(STORAGE_KEY)
            if (saved) {
                try {
                    return JSON.parse(saved)
                } catch {
                    // Ignore parse errors
                }
            }
        }
        return initialTemplate || createEmptyTemplate()
    })

    const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null)
    const [history, setHistory] = useState<FormTemplate[]>([template])
    const [historyIndex, setHistoryIndex] = useState(0)
    const [isDirty, setIsDirty] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null)

    // Save to localStorage when template changes
    useEffect(() => {
        if (autoSave && typeof window !== 'undefined') {
            if (autoSaveTimerRef.current) {
                clearTimeout(autoSaveTimerRef.current)
            }
            autoSaveTimerRef.current = setTimeout(() => {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(template))
                setIsDirty(false)
            }, 2000)
        }

        return () => {
            if (autoSaveTimerRef.current) {
                clearTimeout(autoSaveTimerRef.current)
            }
        }
    }, [template, autoSave])

    const addToHistory = useCallback((newTemplate: FormTemplate) => {
        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1)
            newHistory.push(newTemplate)
            if (newHistory.length > MAX_HISTORY) {
                newHistory.shift()
            }
            return newHistory
        })
        setHistoryIndex(prev => Math.min(prev + 1, MAX_HISTORY - 1))
        setIsDirty(true)
    }, [historyIndex])

    const addField = useCallback((type: FieldType) => {
        setTemplate(prev => {
            const newField = createDefaultField(type, prev.fields.length)
            const newTemplate = {
                ...prev,
                fields: [...prev.fields, newField],
            }
            addToHistory(newTemplate)
            return newTemplate
        })
        // Auto-select the new field
        setTimeout(() => {
            setSelectedFieldId(template.fields[template.fields.length - 1]?.id || null)
        }, 0)
    }, [template.fields.length, addToHistory])

    const removeField = useCallback((fieldId: string) => {
        setTemplate(prev => {
            const newFields = prev.fields.filter(f => f.id !== fieldId)
            const reorderedFields = newFields.map((f, idx) => ({ ...f, order: idx }))
            const newTemplate = { ...prev, fields: reorderedFields }
            addToHistory(newTemplate)
            return newTemplate
        })
        if (selectedFieldId === fieldId) {
            setSelectedFieldId(null)
        }
    }, [selectedFieldId, addToHistory])

    const updateField = useCallback((fieldId: string, updates: Partial<FormField>) => {
        setTemplate(prev => {
            const newFields = prev.fields.map(f =>
                f.id === fieldId ? { ...f, ...updates } : f
            )
            const newTemplate = { ...prev, fields: newFields }
            addToHistory(newTemplate)
            return newTemplate
        })
    }, [addToHistory])

    const updateTemplate = useCallback((updates: Partial<FormTemplate>) => {
        setTemplate(prev => {
            const newTemplate = { ...prev, ...updates }
            addToHistory(newTemplate)
            return newTemplate
        })
    }, [addToHistory])

    const reorderFields = useCallback((startIndex: number, endIndex: number) => {
        setTemplate(prev => {
            const newFields = Array.from(prev.fields)
            const [removed] = newFields.splice(startIndex, 1)
            newFields.splice(endIndex, 0, removed)
            const reorderedFields = newFields.map((f, idx) => ({ ...f, order: idx }))
            const newTemplate = { ...prev, fields: reorderedFields }
            addToHistory(newTemplate)
            return newTemplate
        })
    }, [addToHistory])

    const duplicateField = useCallback((fieldId: string) => {
        setTemplate(prev => {
            const field = prev.fields.find(f => f.id === fieldId)
            if (!field) return prev

            const fieldIndex = prev.fields.findIndex(f => f.id === fieldId)
            const newField: FormField = {
                ...field,
                id: uuidv4(),
                label: `${field.label} (Copy)`,
                order: field.order + 1,
            }
            const newFields = [...prev.fields]
            newFields.splice(fieldIndex + 1, 0, newField)
            const reorderedFields = newFields.map((f, idx) => ({ ...f, order: idx }))
            const newTemplate = { ...prev, fields: reorderedFields }
            addToHistory(newTemplate)
            return newTemplate
        })
    }, [addToHistory])

    const addValidationRule = useCallback((fieldId: string, rule: ValidationRule) => {
        setTemplate(prev => {
            const newFields = prev.fields.map(f => {
                if (f.id !== fieldId) return f
                return {
                    ...f,
                    validation: [...(f.validation || []), rule],
                }
            })
            const newTemplate = { ...prev, fields: newFields }
            addToHistory(newTemplate)
            return newTemplate
        })
    }, [addToHistory])

    const removeValidationRule = useCallback((fieldId: string, ruleIndex: number) => {
        setTemplate(prev => {
            const newFields = prev.fields.map(f => {
                if (f.id !== fieldId) return f
                const newValidation = [...(f.validation || [])]
                newValidation.splice(ruleIndex, 1)
                return { ...f, validation: newValidation }
            })
            const newTemplate = { ...prev, fields: newFields }
            addToHistory(newTemplate)
            return newTemplate
        })
    }, [addToHistory])

    const setConditionalLogic = useCallback((fieldId: string, conditional?: ConditionalLogic) => {
        setTemplate(prev => {
            const newFields = prev.fields.map(f =>
                f.id === fieldId ? { ...f, conditional } : f
            )
            const newTemplate = { ...prev, fields: newFields }
            addToHistory(newTemplate)
            return newTemplate
        })
    }, [addToHistory])

    const undo = useCallback(() => {
        if (historyIndex > 0) {
            const newIndex = historyIndex - 1
            setHistoryIndex(newIndex)
            setTemplate(history[newIndex])
        }
    }, [historyIndex, history])

    const redo = useCallback(() => {
        if (historyIndex < history.length - 1) {
            const newIndex = historyIndex + 1
            setHistoryIndex(newIndex)
            setTemplate(history[newIndex])
        }
    }, [historyIndex, history])

    const canUndo = historyIndex > 0
    const canRedo = historyIndex < history.length - 1

    const clearCanvas = useCallback(() => {
        setTemplate(prev => {
            const newTemplate = { ...prev, fields: [] }
            addToHistory(newTemplate)
            return newTemplate
        })
        setSelectedFieldId(null)
    }, [addToHistory])

    const saveTemplate = useCallback(async () => {
        if (!onSave) return
        setIsSaving(true)
        try {
            await onSave(template)
            setIsDirty(false)
            if (typeof window !== 'undefined') {
                localStorage.removeItem(STORAGE_KEY)
            }
        } finally {
            setIsSaving(false)
        }
    }, [template, onSave])

    const loadTemplate = useCallback((loadedTemplate: FormTemplate) => {
        setTemplate(loadedTemplate)
        setHistory([loadedTemplate])
        setHistoryIndex(0)
        setSelectedFieldId(null)
        setIsDirty(false)
    }, [])

    const selectedField = template.fields.find(f => f.id === selectedFieldId) || null

    return {
        // State
        template,
        selectedField,
        selectedFieldId,
        isDirty,
        isSaving,
        canUndo,
        canRedo,

        // Actions
        setSelectedFieldId,
        addField,
        removeField,
        updateField,
        updateTemplate,
        reorderFields,
        duplicateField,
        addValidationRule,
        removeValidationRule,
        setConditionalLogic,
        undo,
        redo,
        clearCanvas,
        saveTemplate,
        loadTemplate,
    }
}

export default useFormBuilder
