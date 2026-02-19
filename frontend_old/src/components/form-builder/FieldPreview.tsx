import type { FormField } from '../../types/form-builder'

interface FieldPreviewProps {
    field: FormField
    isSelected?: boolean
    onClick?: () => void
}

export function FieldPreview({ field, isSelected, onClick }: FieldPreviewProps) {
    const renderInput = () => {
        switch (field.type) {
            case 'text':
            case 'email':
            case 'phone':
                return (
                    <input
                        type={field.type === 'phone' ? 'tel' : field.type}
                        className="preview-input"
                        placeholder={field.placeholder}
                        disabled
                    />
                )

            case 'textarea':
                return (
                    <textarea
                        className="preview-input preview-textarea"
                        placeholder={field.placeholder}
                        disabled
                        rows={3}
                    />
                )

            case 'number':
                return (
                    <input
                        type="number"
                        className="preview-input"
                        placeholder={field.placeholder}
                        min={field.config?.min}
                        max={field.config?.max}
                        step={field.config?.step}
                        disabled
                    />
                )

            case 'date':
                return (
                    <input
                        type="date"
                        className="preview-input"
                        disabled
                    />
                )

            case 'select':
                return (
                    <select className="preview-input" disabled>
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
                                <input type="radio" name={field.id} disabled />
                                <span>{option}</span>
                            </label>
                        ))}
                    </div>
                )

            case 'checkbox':
                return (
                    <label className="preview-option">
                        <input type="checkbox" disabled />
                        <span>{field.label}</span>
                    </label>
                )

            case 'checkboxes':
                return (
                    <div className="preview-options">
                        {field.options?.map((option) => (
                            <label key={option} className="preview-option">
                                <input type="checkbox" disabled />
                                <span>{option}</span>
                            </label>
                        ))}
                    </div>
                )

            case 'file':
                return (
                    <div className="preview-file-input">
                        <input
                            type="file"
                            className="preview-input"
                            accept={field.config?.accept}
                            multiple={field.config?.multiple}
                            disabled
                        />
                        <span className="file-hint">
                            {field.config?.multiple ? 'Multiple files allowed' : 'Single file only'}
                        </span>
                    </div>
                )

            case 'section':
                return (
                    <div className="preview-section">
                        <hr className="section-divider" />
                        <h4 className="section-title">{field.label}</h4>
                        {field.helpText && (
                            <p className="section-description">{field.helpText}</p>
                        )}
                    </div>
                )

            default:
                return (
                    <input
                        type="text"
                        className="preview-input"
                        placeholder={field.placeholder}
                        disabled
                    />
                )
        }
    }

    const isLabelVisible = field.type !== 'checkbox' && field.type !== 'section'

    return (
        <div
            className={`field-preview ${isSelected ? 'selected' : ''} ${field.type === 'section' ? 'section-field' : ''}`}
            onClick={onClick}
        >
            {isLabelVisible && (
                <label className="preview-label">
                    {field.label}
                    {field.required && <span className="required-mark">*</span>}
                </label>
            )}
            {field.helpText && field.type !== 'section' && (
                <p className="preview-help-text">{field.helpText}</p>
            )}
            {renderInput()}
        </div>
    )
}

export default FieldPreview
