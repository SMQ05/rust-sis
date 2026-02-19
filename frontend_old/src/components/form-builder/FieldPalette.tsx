import { Draggable } from '@hello-pangea/dnd'
import type { FieldType, FieldCategory } from '../../types/form-builder'

interface FieldPaletteProps {
    onFieldClick?: (type: FieldType) => void
}

const fieldCategories: FieldCategory[] = [
    {
        name: 'Basic',
        icon: '📝',
        fields: [
            { type: 'text', label: 'Text Field', icon: '⌨️', description: 'Single line text input' },
            { type: 'textarea', label: 'Text Area', icon: '📄', description: 'Multi-line text input' },
            { type: 'section', label: 'Section', icon: '🔖', description: 'Section header or divider' },
        ],
    },
    {
        name: 'Contact',
        icon: '📧',
        fields: [
            { type: 'email', label: 'Email', icon: '✉️', description: 'Email address with validation' },
            { type: 'phone', label: 'Phone', icon: '📱', description: 'Phone number input' },
        ],
    },
    {
        name: 'Choice',
        icon: '☑️',
        fields: [
            { type: 'select', label: 'Dropdown', icon: '🔽', description: 'Single select dropdown' },
            { type: 'radio', label: 'Radio Buttons', icon: '🔘', description: 'Single choice options' },
            { type: 'checkbox', label: 'Checkbox', icon: '☑️', description: 'Single checkbox' },
            { type: 'checkboxes', label: 'Checkboxes', icon: '☑️☑️', description: 'Multiple choice checkboxes' },
        ],
    },
    {
        name: 'Advanced',
        icon: '⚙️',
        fields: [
            { type: 'number', label: 'Number', icon: '🔢', description: 'Numeric input' },
            { type: 'date', label: 'Date', icon: '📅', description: 'Date picker' },
            { type: 'file', label: 'File Upload', icon: '📎', description: 'File attachment' },
        ],
    },
]

// Draggable palette item ID (special format for palette items)
const PALETTE_ITEM_PREFIX = 'palette-'

export function FieldPalette({ onFieldClick }: FieldPaletteProps) {
    return (
        <div className="field-palette">
            <div className="palette-header">
                <h3>Field Palette</h3>
                <p className="text-muted">Drag fields to canvas</p>
            </div>

            <div className="palette-categories">
                {fieldCategories.map((category) => (
                    <div key={category.name} className="palette-category">
                        <div className="category-header">
                            <span className="category-icon">{category.icon}</span>
                            <span className="category-name">{category.name}</span>
                        </div>
                        <div className="category-fields">
                            {category.fields.map((field, index) => (
                                <Draggable
                                    key={field.type}
                                    draggableId={`${PALETTE_ITEM_PREFIX}${field.type}`}
                                    index={index}
                                >
                                    {(provided, snapshot) => (
                                        <div
                                            ref={provided.innerRef}
                                            {...provided.draggableProps}
                                            {...provided.dragHandleProps}
                                            className={`palette-item ${snapshot.isDragging ? 'dragging' : ''}`}
                                            onClick={() => onFieldClick?.(field.type)}
                                            style={{
                                                ...provided.draggableProps.style,
                                            }}
                                        >
                                            <span className="palette-item-icon">{field.icon}</span>
                                            <div className="palette-item-info">
                                                <span className="palette-item-label">{field.label}</span>
                                                <span className="palette-item-desc">{field.description}</span>
                                            </div>
                                        </div>
                                    )}
                                </Draggable>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default FieldPalette
