import { useState, useCallback } from 'react'
import { DragDropContext, Droppable } from '@hello-pangea/dnd'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import useFormBuilder from '../hooks/useFormBuilder'
import FieldPalette from '../components/form-builder/FieldPalette'
import FormCanvas from '../components/form-builder/FormCanvas'
import PropertyEditor from '../components/form-builder/PropertyEditor'
import FormPreviewModal from '../components/form-builder/FormPreviewModal'
import { formTemplatesApi } from '../utils/api'
import type { FormTemplate, FormField } from '../types/form-builder'
import './FormBuilder.css'

export default function FormBuilder() {
    const navigate = useNavigate()
    const { id } = useParams()
    const queryClient = useQueryClient()
    const [showPreview, setShowPreview] = useState(false)

    const saveMutation = useMutation({
        mutationFn: async (template: FormTemplate) => {
            if (id) {
                return formTemplatesApi.update(id, template)
            }
            return formTemplatesApi.create(template)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['form-templates'] })
            alert('Form saved successfully!')
        },
        onError: (error: any) => {
            alert(`Failed to save form: ${error?.message || 'Unknown error'}`)
        },
    })

    const {
        template,
        selectedField,
        selectedFieldId,
        isDirty,
        isSaving,
        canUndo,
        canRedo,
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
    } = useFormBuilder({
        onSave: async (template) => {
            await saveMutation.mutateAsync(template)
        },
    })

    const handleDragEnd = useCallback((result: any) => {
        if (!result.destination) return

        // Handle dropping from palette to canvas
        if (result.source.droppableId === 'palette-droppable' && result.destination.droppableId === 'canvas') {
            const fieldType = result.draggableId.replace('palette-', '')
            addField(fieldType as FormField['type'])
            return
        }

        // Handle reordering within canvas
        if (result.source.droppableId === 'canvas' && result.destination.droppableId === 'canvas') {
            reorderFields(result.source.index, result.destination.index)
        }
    }, [addField, reorderFields])

    const handlePaletteFieldClick = useCallback((type: FormField['type']) => {
        addField(type)
    }, [addField])

    return (
        <div className="form-builder-page">
            <DragDropContext onDragEnd={handleDragEnd}>
                {/* Top Toolbar */}
                <header className="form-builder-toolbar">
                    <div className="toolbar-left">
                        <button
                            className="toolbar-btn back"
                            onClick={() => navigate('/forms')}
                            title="Back to forms"
                        >
                            ← Back
                        </button>
                        <div className="form-info">
                            <input
                                type="text"
                                className="form-title-input"
                                value={template.name}
                                onChange={(e) => updateTemplate({ name: e.target.value })}
                                placeholder="Form Name"
                            />
                            <input
                                type="text"
                                className="form-desc-input"
                                value={template.description || ''}
                                onChange={(e) => updateTemplate({ description: e.target.value })}
                                placeholder="Description (optional)"
                            />
                        </div>
                        {isDirty && <span className="unsaved-badge">Unsaved</span>}
                    </div>

                    <div className="toolbar-center">
                        <div className="history-controls">
                            <button
                                className="toolbar-btn"
                                onClick={undo}
                                disabled={!canUndo}
                                title="Undo (Ctrl+Z)"
                            >
                                ↶ Undo
                            </button>
                            <button
                                className="toolbar-btn"
                                onClick={redo}
                                disabled={!canRedo}
                                title="Redo (Ctrl+Y)"
                            >
                                ↷ Redo
                            </button>
                        </div>
                    </div>

                    <div className="toolbar-right">
                        <button
                            className="toolbar-btn danger"
                            onClick={clearCanvas}
                            disabled={template.fields.length === 0}
                            title="Clear all fields"
                        >
                            🗑️ Clear
                        </button>
                        <button
                            className="toolbar-btn secondary"
                            onClick={() => setShowPreview(true)}
                            title="Preview form"
                        >
                            👁️ Preview
                        </button>
                        <button
                            className="toolbar-btn primary"
                            onClick={saveTemplate}
                            disabled={isSaving || template.fields.length === 0}
                            title="Save form"
                        >
                            {isSaving ? '💾 Saving...' : '💾 Save'}
                        </button>
                    </div>
                </header>

                {/* Main Content */}
                <div className="form-builder-content">
                    {/* Left Sidebar - Field Palette */}
                    <aside className="form-builder-sidebar left">
                        <Droppable droppableId="palette-droppable" isDropDisabled={true}>
                            {(provided) => (
                                <div ref={provided.innerRef} {...provided.droppableProps}>
                                    <FieldPalette onFieldClick={handlePaletteFieldClick} />
                                    {provided.placeholder}
                                </div>
                            )}
                        </Droppable>
                    </aside>

                    {/* Center - Canvas */}
                    <main className="form-builder-canvas-area">
                        <FormCanvas
                            fields={template.fields}
                            selectedFieldId={selectedFieldId}
                            onSelectField={setSelectedFieldId}
                            onRemoveField={removeField}
                            onDuplicateField={duplicateField}
                            onReorderFields={reorderFields}
                            onAddField={addField}
                        />
                    </main>

                    {/* Right Sidebar - Property Editor */}
                    <aside className="form-builder-sidebar right">
                        <PropertyEditor
                            field={selectedField}
                            allFields={template.fields}
                            onUpdate={updateField}
                            onAddValidation={addValidationRule}
                            onRemoveValidation={removeValidationRule}
                            onSetConditional={setConditionalLogic}
                        />
                    </aside>
                </div>
            </DragDropContext>

            {/* Preview Modal */}
            <FormPreviewModal
                template={template}
                isOpen={showPreview}
                onClose={() => setShowPreview(false)}
            />
        </div>
    )
}
