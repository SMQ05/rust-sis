import { useState, useCallback } from 'react'
import type { FormField, ValidationRule, ConditionalLogic, FieldType } from '../../types/form-builder'

interface PropertyEditorProps {
    field: FormField | null
    allFields: FormField[]
    onUpdate: (fieldId: string, updates: Partial<FormField>) => void
    onAddValidation: (fieldId: string, rule: ValidationRule) => void
    onRemoveValidation: (fieldId: string, ruleIndex: number) => void
    onSetConditional: (fieldId: string, conditional?: ConditionalLogic) => void
}

const validationTypes: { value: ValidationRule['type']; label: string; needsValue: boolean }[] = [
    { value: 'required', label: 'Required', needsValue: false },
    { value: 'minLength', label: 'Minimum Length', needsValue: true },
    { value: 'maxLength', label: 'Maximum Length', needsValue: true },
    { value: 'min', label: 'Minimum Value', needsValue: true },
    { value: 'max', label: 'Maximum Value', needsValue: true },
    { value: 'pattern', label: 'Pattern (Regex)', needsValue: true },
    { value: 'email', label: 'Valid Email', needsValue: false },
    { value: 'phone', label: 'Valid Phone', needsValue: false },
]

const conditionalOperators: { value: ConditionalLogic['operator']; label: string }[] = [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Does not equal' },
    { value: 'contains', label: 'Contains' },
    { value: 'not_contains', label: 'Does not contain' },
    { value: 'is_empty', label: 'Is empty' },
    { value: 'is_not_empty', label: 'Is not empty' },
]

export function PropertyEditor({
    field,
    allFields,
    onUpdate,
    onAddValidation,
    onRemoveValidation,
    onSetConditional,
}: PropertyEditorProps) {
    const [activeTab, setActiveTab] = useState<'general' | 'validation' | 'logic'>('general')
    const [newOption, setNewOption] = useState('')

    if (!field) {
        return (
            <div className="property-editor empty">
                <div className="empty-state">
                    <span className="empty-icon">🖱️</span>
                    <p>Select a field to edit its properties</p>
                </div>
            </div>
        )
    }

    const hasOptions = ['select', 'radio', 'checkboxes'].includes(field.type)
    const isNumberField = field.type === 'number'

    const handleAddOption = useCallback(() => {
        if (!newOption.trim()) return
        const options = [...(field.options || []), newOption.trim()]
        onUpdate(field.id, { options })
        setNewOption('')
    }, [field, newOption, onUpdate])

    const handleRemoveOption = useCallback((index: number) => {
        const options = [...(field.options || [])]
        options.splice(index, 1)
        onUpdate(field.id, { options })
    }, [field, onUpdate])

    const handleMoveOption = useCallback((index: number, direction: 'up' | 'down') => {
        const options = [...(field.options || [])]
        if (direction === 'up' && index > 0) {
            ;[options[index], options[index - 1]] = [options[index - 1], options[index]]
        } else if (direction === 'down' && index < options.length - 1) {
            ;[options[index], options[index + 1]] = [options[index + 1], options[index]]
        }
        onUpdate(field.id, { options })
    }, [field, onUpdate])

    const handleAddValidation = useCallback((type: ValidationRule['type']) => {
        const rule: ValidationRule = { type }
        if (type === 'minLength' || type === 'maxLength') {
            rule.value = 1
        } else if (type === 'min' || type === 'max') {
            rule.value = 0
        } else if (type === 'pattern') {
            rule.value = ''
        }
        onAddValidation(field.id, rule)
    }, [field.id, onAddValidation])

    const conditionalFields = allFields.filter(f => 
        f.id !== field.id && 
        ['text', 'email', 'phone', 'number', 'select', 'radio', 'checkbox'].includes(f.type)
    )

    return (
        <div className="property-editor">
            <div className="editor-header">
                <h3>Edit {field.type === 'section' ? 'Section' : 'Field'}</h3>
                <span className="field-type-badge">{field.type}</span>
            </div>

            <div className="editor-tabs">
                <button
                    className={`tab-btn ${activeTab === 'general' ? 'active' : ''}`}
                    onClick={() => setActiveTab('general')}
                >
                    General
                </button>
                <button
                    className={`tab-btn ${activeTab === 'validation' ? 'active' : ''}`}
                    onClick={() => setActiveTab('validation')}
                >
                    Validation
                </button>
                <button
                    className={`tab-btn ${activeTab === 'logic' ? 'active' : ''}`}
                    onClick={() => setActiveTab('logic')}
                >
                    Logic
                </button>
            </div>

            <div className="editor-content">
                {activeTab === 'general' && (
                    <div className="tab-content">
                        <div className="form-group">
                            <label className="form-label">Label</label>
                            <input
                                type="text"
                                className="form-input"
                                value={field.label}
                                onChange={(e) => onUpdate(field.id, { label: e.target.value })}
                                placeholder="Field label"
                            />
                        </div>

                        {field.type !== 'section' && field.type !== 'checkbox' && (
                            <div className="form-group">
                                <label className="form-label">Placeholder</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={field.placeholder || ''}
                                    onChange={(e) => onUpdate(field.id, { placeholder: e.target.value })}
                                    placeholder="Placeholder text"
                                />
                            </div>
                        )}

                        <div className="form-group">
                            <label className="form-label">Help Text</label>
                            <input
                                type="text"
                                className="form-input"
                                value={field.helpText || ''}
                                onChange={(e) => onUpdate(field.id, { helpText: e.target.value })}
                                placeholder="Additional instructions"
                            />
                        </div>

                        {field.type !== 'section' && (
                            <div className="form-group checkbox-group">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={field.required}
                                        onChange={(e) => onUpdate(field.id, { required: e.target.checked })}
                                    />
                                    <span>Required field</span>
                                </label>
                            </div>
                        )}

                        {hasOptions && (
                            <div className="form-group options-group">
                                <label className="form-label">Options</label>
                                <div className="options-list">
                                    {field.options?.map((option, index) => (
                                        <div key={index} className="option-item">
                                            <input
                                                type="text"
                                                className="form-input option-input"
                                                value={option}
                                                onChange={(e) => {
                                                    const options = [...(field.options || [])]
                                                    options[index] = e.target.value
                                                    onUpdate(field.id, { options })
                                                }}
                                            />
                                            <div className="option-actions">
                                                <button
                                                    className="option-btn"
                                                    onClick={() => handleMoveOption(index, 'up')}
                                                    disabled={index === 0}
                                                    title="Move up"
                                                >
                                                    ↑
                                                </button>
                                                <button
                                                    className="option-btn"
                                                    onClick={() => handleMoveOption(index, 'down')}
                                                    disabled={index === (field.options?.length || 0) - 1}
                                                    title="Move down"
                                                >
                                                    ↓
                                                </button>
                                                <button
                                                    className="option-btn delete"
                                                    onClick={() => handleRemoveOption(index)}
                                                    title="Remove"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="add-option">
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={newOption}
                                        onChange={(e) => setNewOption(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && handleAddOption()}
                                        placeholder="Add new option"
                                    />
                                    <button className="btn btn-secondary" onClick={handleAddOption}>
                                        Add
                                    </button>
                                </div>
                            </div>
                        )}

                        {field.type === 'file' && (
                            <>
                                <div className="form-group checkbox-group">
                                    <label className="checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={field.config?.multiple || false}
                                            onChange={(e) => onUpdate(field.id, {
                                                config: { ...field.config, multiple: e.target.checked }
                                            })}
                                        />
                                        <span>Allow multiple files</span>
                                    </label>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Accepted File Types</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={field.config?.accept || ''}
                                        onChange={(e) => onUpdate(field.id, {
                                            config: { ...field.config, accept: e.target.value }
                                        })}
                                        placeholder="e.g., .pdf,.jpg,.png"
                                    />
                                </div>
                            </>
                        )}

                        {isNumberField && (
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Min</label>
                                    <input
                                        type="number"
                                        className="form-input"
                                        value={field.config?.min ?? ''}
                                        onChange={(e) => onUpdate(field.id, {
                                            config: { ...field.config, min: parseFloat(e.target.value) || undefined }
                                        })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Max</label>
                                    <input
                                        type="number"
                                        className="form-input"
                                        value={field.config?.max ?? ''}
                                        onChange={(e) => onUpdate(field.id, {
                                            config: { ...field.config, max: parseFloat(e.target.value) || undefined }
                                        })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Step</label>
                                    <input
                                        type="number"
                                        className="form-input"
                                        value={field.config?.step ?? ''}
                                        onChange={(e) => onUpdate(field.id, {
                                            config: { ...field.config, step: parseFloat(e.target.value) || undefined }
                                        })}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'validation' && (
                    <div className="tab-content">
                        <div className="validation-list">
                            {field.validation?.map((rule, index) => (
                                <div key={index} className="validation-item">
                                    <span className="validation-type">{rule.type}</span>
                                    {rule.value !== undefined && (
                                        <span className="validation-value">{String(rule.value)}</span>
                                    )}
                                    <button
                                        className="validation-remove"
                                        onClick={() => onRemoveValidation(field.id, index)}
                                    >
                                        ×
                                    </button>
                                </div>
                            ))}
                            {(!field.validation || field.validation.length === 0) && (
                                <p className="text-muted">No validation rules added</p>
                            )}
                        </div>
                        <div className="add-validation">
                            <label className="form-label">Add Validation Rule</label>
                            <select
                                className="form-input"
                                onChange={(e) => {
                                    if (e.target.value) {
                                        handleAddValidation(e.target.value as ValidationRule['type'])
                                        e.target.value = ''
                                    }
                                }}
                            >
                                <option value="">Select rule type...</option>
                                {validationTypes
                                    .filter(v => !isNumberField || (v.value !== 'minLength' && v.value !== 'maxLength'))
                                    .filter(v => isNumberField || (v.value !== 'min' && v.value !== 'max'))
                                    .filter(v => field.type !== 'email' || v.value !== 'email')
                                    .filter(v => field.type !== 'phone' || v.value !== 'phone')
                                    .map((type) => (
                                        <option key={type.value} value={type.value}>
                                            {type.label}
                                        </option>
                                    ))}
                            </select>
                        </div>
                    </div>
                )}

                {activeTab === 'logic' && (
                    <div className="tab-content">
                        <div className="form-group">
                            <label className="form-label">Show this field when:</label>
                            <div className="conditional-builder">
                                <select
                                    className="form-input"
                                    value={field.conditional?.fieldId || ''}
                                    onChange={(e) => {
                                        const fieldId = e.target.value || undefined
                                        if (fieldId) {
                                            onSetConditional(field.id, {
                                                fieldId,
                                                operator: 'equals',
                                                value: '',
                                            })
                                        } else {
                                            onSetConditional(field.id, undefined)
                                        }
                                    }}
                                >
                                    <option value="">Always show</option>
                                    {conditionalFields.map((f) => (
                                        <option key={f.id} value={f.id}>
                                            {f.label}
                                        </option>
                                    ))}
                                </select>

                                {field.conditional && (
                                    <>
                                        <select
                                            className="form-input"
                                            value={field.conditional.operator}
                                            onChange={(e) => onSetConditional(field.id, {
                                                ...field.conditional!,
                                                operator: e.target.value as ConditionalLogic['operator'],
                                            })}
                                        >
                                            {conditionalOperators.map((op) => (
                                                <option key={op.value} value={op.value}>
                                                    {op.label}
                                                </option>
                                            ))}
                                        </select>

                                        {!['is_empty', 'is_not_empty'].includes(field.conditional.operator) && (
                                            <input
                                                type="text"
                                                className="form-input"
                                                value={String(field.conditional.value || '')}
                                                onChange={(e) => onSetConditional(field.id, {
                                                    ...field.conditional!,
                                                    value: e.target.value,
                                                })}
                                                placeholder="Value"
                                            />
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

export default PropertyEditor
