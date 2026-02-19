import { Droppable, Draggable, DragDropContext, type DropResult } from '@hello-pangea/dnd'
import type { FormField } from '../../types/form-builder'
import FieldPreview from './FieldPreview'

interface FormCanvasProps {
    fields: FormField[]
    selectedFieldId: string | null
    onSelectField: (fieldId: string) => void
    onRemoveField: (fieldId: string) => void
    onDuplicateField: (fieldId: string) => void
    onReorderFields: (startIndex: number, endIndex: number) => void
    onAddField: (type: string) => void
}

export function FormCanvas({
    fields,
    selectedFieldId,
    onSelectField,
    onRemoveField,
    onDuplicateField,
    onReorderFields,
    onAddField,
}: FormCanvasProps) {
    const handleDragEnd = (result: DropResult) => {
        // Handle dropping from palette to canvas
        if (result.source.droppableId === 'palette' && result.destination?.droppableId === 'canvas') {
            const fieldType = result.draggableId.replace('palette-', '')
            onAddField(fieldType)
            return
        }

        // Handle reordering within canvas
        if (!result.destination) return

        if (result.source.droppableId === 'canvas' && result.destination.droppableId === 'canvas') {
            onReorderFields(result.source.index, result.destination.index)
        }
    }

    const sortedFields = [...fields].sort((a, b) => a.order - b.order)

    return (
        <DragDropContext onDragEnd={handleDragEnd}>
            <div className="form-canvas">
                <Droppable droppableId="canvas">
                    {(provided, snapshot) => (
                        <div
                            ref={provided.innerRef}
                            {...provided.droppableProps}
                            className={`canvas-drop-zone ${snapshot.isDraggingOver ? 'drag-over' : ''} ${sortedFields.length === 0 ? 'empty' : ''}`}
                        >
                            {sortedFields.length === 0 ? (
                                <div className="empty-canvas">
                                    <div className="empty-icon">📋</div>
                                    <h4>Start Building Your Form</h4>
                                    <p className="text-muted">
                                        Drag fields from the palette on the left<br />
                                        or click a field to add it instantly
                                    </p>
                                </div>
                            ) : (
                                <div className="canvas-fields">
                                    {sortedFields.map((field, index) => (
                                        <Draggable
                                            key={field.id}
                                            draggableId={field.id}
                                            index={index}
                                        >
                                            {(provided, snapshot) => (
                                                <div
                                                    ref={provided.innerRef}
                                                    {...provided.draggableProps}
                                                    className={`canvas-field-wrapper ${selectedFieldId === field.id ? 'selected' : ''} ${snapshot.isDragging ? 'dragging' : ''}`}
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        onSelectField(field.id)
                                                    }}
                                                >
                                                    <div
                                                        {...provided.dragHandleProps}
                                                        className="field-drag-handle"
                                                        title="Drag to reorder"
                                                    >
                                                        ⋮⋮
                                                    </div>
                                                    <div className="field-content">
                                                        <FieldPreview
                                                            field={field}
                                                            isSelected={selectedFieldId === field.id}
                                                        />
                                                    </div>
                                                    <div className="field-actions">
                                                        <button
                                                            className="field-action-btn duplicate"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                onDuplicateField(field.id)
                                                            }}
                                                            title="Duplicate field"
                                                        >
                                                            📋
                                                        </button>
                                                        <button
                                                            className="field-action-btn delete"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                onRemoveField(field.id)
                                                            }}
                                                            title="Delete field"
                                                        >
                                                            🗑️
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </Draggable>
                                    ))}
                                    {provided.placeholder}
                                </div>
                            )}
                        </div>
                    )}
                </Droppable>
            </div>
        </DragDropContext>
    )
}

export default FormCanvas
