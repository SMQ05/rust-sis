import { useState, useCallback } from 'react'
import type { FormField, FormTemplate } from '../../types/form-builder'

interface FormPreviewModalProps {
    template: FormTemplate
    isOpen: boolean
    onClose: () => void
}

export function FormPreviewModal({ template, isOpen, onClose }: FormPreviewModalProps) {
    const [formData, setFormData] = useState<Record<string, any>>({})
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [submitSuccess, setSubmitSuccess] = useState(false)

    const validateField = useCallback((field: FormField, value: any): string | null => {
        // Check required
        if (field.required && (value === undefined || value === '' || value === null || value === false)) {
            return `${field.label} is required`
        }

        if (!value && !field.required) {
            return null
        }

        // Check validation rules
        if (field.validation) {
            for (const rule of field.validation) {
                switch (rule.type) {
                    case 'email':
                        if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                            return rule.message || 'Please enter a valid email address'
                        }
                        break
                    case 'phone':
                        if (value && !/^[\d\s\-\+\(\)]{10,}$/.test(value)) {
                            return rule.message || 'Please enter a valid phone number'
                        }
                        break
                    case 'minLength':
                        if (value && String(value).length < Number(rule.value)) {
                            return rule.message || `Must be at least ${rule.value} characters`
                        }
                        break
                    case 'maxLength':
                        if (value && String(value).length > Number(rule.value)) {
                            return rule.message || `Must be at most ${rule.value} characters`
                        }
                        break
                    case 'min':
                        if (value !== '' && Number(value) < Number(rule.value)) {
                            return rule.message || `Must be at least ${rule.value}`
                        }
                        break
                    case 'max':
                        if (value !== '' && Number(value) > Number(rule.value)) {
                            return rule.message || `Must be at most ${rule.value}`
                        }
                        break
                    case 'pattern':
                        if (value && !new RegExp(String(rule.value)).test(String(value))) {
                            return rule.message || 'Invalid format'
                        }
                        break
                }
            }
        }

        return null
    }, [])

    const checkConditional = useCallback((field: FormField): boolean => {
        if (!field.conditional) return true

        const { fieldId, operator, value } = field.conditional
        const targetValue = formData[fieldId]

        switch (operator) {
            case 'equals':
                return String(targetValue) === String(value)
            case 'not_equals':
                return String(targetValue) !== String(value)
            case 'contains':
                return String(targetValue).includes(String(value))
            case 'not_contains':
                return !String(targetValue).includes(String(value))
            case 'is_empty':
                return !targetValue || String(targetValue) === ''
            case 'is_not_empty':
                return !!targetValue && String(targetValue) !== ''
            default:
                return true
        }
    }, [formData])

    const handleFieldChange = useCallback((fieldId: string, value: any) => {
        setFormData(prev => ({ ...prev, [fieldId]: value }))
        // Clear error when field changes
        if (errors[fieldId]) {
            setErrors(prev => ({ ...prev, [fieldId]: '' }))
        }
    }, [errors])

    const handleSubmit = useCallback(async (e: React.FormEvent) => {
        e.preventDefault()
        
        // Validate all visible fields
        const newErrors: Record<string, string> = {}
        const visibleFields = template.fields.filter(checkConditional)
        
        for (const field of visibleFields) {
            const error = validateField(field, formData[field.id])
            if (error) {
                newErrors[field.id] = error
            }
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors)
            return
        }

        setIsSubmitting(true)
        
        // Simulate form submission
        await new Promise(resolve => setTimeout(resolve, 1500))
        
        setIsSubmitting(false)
        setSubmitSuccess(true)
    }, [template.fields, formData, validateField, checkConditional])

    const handleClose = useCallback(() => {
        setFormData({})
        setErrors({})
        setSubmitSuccess(false)
        onClose()
    }, [onClose])

    const renderField = (field: FormField) => {
        const error = errors[field.id]
        const value = formData[field.id]

        switch (field.type) {
            case 'text':
            case 'email':
            case 'phone':
                return (
                    <input
                        type={field.type === 'phone' ? 'tel' : field.type}
                        className={`form-input ${error ? 'error' : ''}`}
                        placeholder={field.placeholder}
                        value={value || ''}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    />
                )

            case 'textarea':
                return (
                    <textarea
                        className={`form-input ${error ? 'error' : ''}`}
                        placeholder={field.placeholder}
                        value={value || ''}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                        rows={4}
                    />
                )

            case 'number':
                return (
                    <input
                        type="number"
                        className={`form-input ${error ? 'error' : ''}`}
                        placeholder={field.placeholder}
                        value={value || ''}
                        min={field.config?.min}
                        max={field.config?.max}
                        step={field.config?.step}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    />
                )

            case 'date':
                return (
                    <input
                        type="date"
                        className={`form-input ${error ? 'error' : ''}`}
                        value={value || ''}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    />
                )

            case 'select':
                return (
                    <select
                        className={`form-input ${error ? 'error' : ''}`}
                        value={value || ''}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    >
                        <option value="">Select an option</option>
                        {field.options?.map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </select>
                )

            case 'radio':
                return (
                    <div className="preview-options">
                        {field.options?.map((option) => (
                            <label key={option} className="preview-option">
                                <input
                                    type="radio"
                                    name={field.id}
                                    value={option}
                                    checked={value === option}
                                    onChange={(e) => handleFieldChange(field.id, e.target.value)}
                                />
                                <span>{option}</span>
                            </label>
                        ))}
                    </div>
                )

            case 'checkbox':
                return (
                    <label className="preview-option">
                        <input
                            type="checkbox"
                            checked={!!value}
                            onChange={(e) => handleFieldChange(field.id, e.target.checked)}
                        />
                        <span>{field.label}</span>
                    </label>
                )

            case 'checkboxes':
                const checkboxValues = (value as string[]) || []
                return (
                    <div className="preview-options">
                        {field.options?.map((option) => (
                            <label key={option} className="preview-option">
                                <input
                                    type="checkbox"
                                    value={option}
                                    checked={checkboxValues.includes(option)}
                                    onChange={(e) => {
                                        const newValues = e.target.checked
                                            ? [...checkboxValues, option]
                                            : checkboxValues.filter(v => v !== option)
                                        handleFieldChange(field.id, newValues)
                                    }}
                                />
                                <span>{option}</span>
                            </label>
                        ))}
                    </div>
                )

            case 'file':
                return (
                    <input
                        type="file"
                        className={`form-input ${error ? 'error' : ''}`}
                        accept={field.config?.accept}
                        multiple={field.config?.multiple}
                        onChange={(e) => handleFieldChange(field.id, e.target.files)}
                    />
                )

            case 'section':
                return (
                    <div className="preview-section">
                        <hr />
                        <h4>{field.label}</h4>
                        {field.helpText && <p className="section-description">{field.helpText}</p>}
                    </div>
                )

            default:
                return (
                    <input
                        type="text"
                        className="form-input"
                        placeholder={field.placeholder}
                        value={value || ''}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                    />
                )
        }
    }

    if (!isOpen) return null

    const sortedFields = [...template.fields].sort((a, b) => a.order - b.order)

    return (
        <div className="modal-overlay" onClick={handleClose}>
            <div className="modal-content preview-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div>
                        <h2>Form Preview</h2>
                        <p className="text-muted">See how your form will appear to users</p>
                    </div>
                    <button className="modal-close" onClick={handleClose}>×</button>
                </div>

                <div className="modal-body">
                    {submitSuccess ? (
                        <div className="success-message">
                            <span className="success-icon">✅</span>
                            <h3>Form Submitted Successfully!</h3>
                            <p>This is a preview. No data was actually submitted.</p>
                            <button className="btn btn-primary" onClick={handleClose}>
                                Close Preview
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="preview-form">
                            {template.name && (
                                <div className="preview-form-header">
                                    <h3>{template.name}</h3>
                                    {template.description && (
                                        <p className="text-muted">{template.description}</p>
                                    )}
                                </div>
                            )}

                            <div className="preview-fields">
                                {sortedFields.map((field) => {
                                    if (!checkConditional(field)) return null

                                    const isSection = field.type === 'section'
                                    const isCheckbox = field.type === 'checkbox'

                                    return (
                                        <div
                                            key={field.id}
                                            className={`preview-field ${errors[field.id] ? 'has-error' : ''}`}
                                        >
                                            {!isSection && !isCheckbox && (
                                                <label className="form-label">
                                                    {field.label}
                                                    {field.required && <span className="required">*</span>}
                                                </label>
                                            )}
                                            {field.helpText && !isSection && (
                                                <p className="help-text">{field.helpText}</p>
                                            )}
                                            {renderField(field)}
                                            {errors[field.id] && (
                                                <span className="error-message">{errors[field.id]}</span>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>

                            <div className="preview-actions">
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={isSubmitting}
                                >
                                    {isSubmitting ? 'Submitting...' : 'Submit Form'}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={handleClose}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    )
}

export default FormPreviewModal
