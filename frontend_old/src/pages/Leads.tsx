import { useState, useRef, useCallback, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
    DragDropContext,
    Droppable,
    Draggable,
    DropResult,
    DroppableProvided,
    DraggableProvided,
    DraggableStateSnapshot,
    DroppableStateSnapshot,
} from '@hello-pangea/dnd'
import { leadsApi, Lead, LeadStatus } from '../utils/api'
import { useRealtimeLeads } from '../hooks/useRealtimeLeads'
import './Leads.css'

const LEAD_COLUMNS: { id: LeadStatus; title: string; color: string }[] = [
    { id: 'new', title: 'New', color: '#6366f1' },
    { id: 'contacted', title: 'Contacted', color: '#f59e0b' },
    { id: 'qualified', title: 'Qualified', color: '#10b981' },
    { id: 'applied', title: 'Applied', color: '#3b82f6' },
    { id: 'enrolled', title: 'Enrolled', color: '#22c55e' },
    { id: 'rejected', title: 'Rejected', color: '#ef4444' },
]

interface Toast {
    id: number
    message: string
    type: 'info' | 'success' | 'warning' | 'error'
}

interface MovingLead {
    leadId: string
    fromStatus: LeadStatus
    toStatus: LeadStatus
    movedBy: string
    movedByName: string
}

interface ConflictInfo {
    leadId: string
    leadName: string
    localStatus: LeadStatus
    remoteStatus: LeadStatus
    remoteUser: string
}

// StrictModeDroppable wrapper for React 18 StrictMode compatibility
function StrictModeDroppable({ children, ...props }: any) {
    const [enabled, setEnabled] = useState(false)
    
    useEffect(() => {
        const animation = requestAnimationFrame(() => setEnabled(true))
        return () => {
            cancelAnimationFrame(animation)
            setEnabled(false)
        }
    }, [])
    
    if (!enabled) {
        return null
    }
    
    return <Droppable {...props}>{children}</Droppable>
}

export default function Leads() {
    const queryClient = useQueryClient()
    const [showAddModal, setShowAddModal] = useState(false)
    const [showImportModal, setShowImportModal] = useState(false)
    const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
    const [importFile, setImportFile] = useState<File | null>(null)
    const [importResult, setImportResult] = useState<any>(null)
    const [importPreview, setImportPreview] = useState<any>(null)
    const [availableSheets, setAvailableSheets] = useState<string[]>([])
    const [selectedSheet, setSelectedSheet] = useState<string>('')
    const [headerRow, setHeaderRow] = useState<number>(1)
    const [isPreviewLoading, setIsPreviewLoading] = useState(false)
    const [toasts, setToasts] = useState<Toast[]>([])
    const [movingLeads, setMovingLeads] = useState<Map<string, MovingLead>>(new Map())
    const [conflict, setConflict] = useState<ConflictInfo | null>(null)
    const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)
    const toastIdCounter = useRef(0)

    // Show toast notification
    const showToast = useCallback((message: string, type: Toast['type'] = 'info') => {
        const id = ++toastIdCounter.current
        setToasts((prev) => [...prev, { id, message, type }])
        
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id))
        }, 4000)
    }, [])

    // Handle real-time lead moves from WebSocket
    const handleLeadMoved = useCallback((leadId: string, oldStatus: LeadStatus, newStatus: LeadStatus, movedBy: string, movedByName?: string) => {
        // Check if user is currently dragging this lead (conflict detection)
        if (draggingLeadId === leadId) {
            const lead = leads.find(l => l.id === leadId)
            if (lead) {
                setConflict({
                    leadId,
                    leadName: `${lead.student_first_name} ${lead.student_last_name}`,
                    localStatus: oldStatus,
                    remoteStatus: newStatus,
                    remoteUser: movedByName || movedBy,
                })
            }
            return
        }

        // Add to moving leads for animation
        const moveInfo: MovingLead = {
            leadId,
            fromStatus: oldStatus,
            toStatus: newStatus,
            movedBy,
            movedByName: movedByName || movedBy,
        }
        
        setMovingLeads(prev => new Map(prev).set(leadId, moveInfo))
        
        // Remove from moving leads after animation
        setTimeout(() => {
            setMovingLeads(prev => {
                const next = new Map(prev)
                next.delete(leadId)
                return next
            })
        }, 600)
    }, [draggingLeadId])

    // Enable real-time lead updates
    const { isConnected } = useRealtimeLeads({
        showToast,
        onLeadMoved: handleLeadMoved,
    })

    const { data: leads = [], isLoading } = useQuery({
        queryKey: ['leads'],
        queryFn: leadsApi.getAll,
    })

    const { data: stats = {} } = useQuery({
        queryKey: ['leads', 'stats'],
        queryFn: leadsApi.getStats,
    })

    const createMutation = useMutation({
        mutationFn: leadsApi.create,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['leads'] })
            setShowAddModal(false)
            showToast('Lead created successfully', 'success')
        },
    })

    const updateStatusMutation = useMutation({
        mutationFn: ({ id, status }: { id: string; status: LeadStatus }) =>
            leadsApi.updateStatus(id, status),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['leads'] })
            queryClient.invalidateQueries({ queryKey: ['leads', 'stats'] })
        },
        onError: (error) => {
            showToast('Failed to update lead status', 'error')
            console.error('Update error:', error)
        },
    })

    const importMutation = useMutation({
        mutationFn: ({ file, sheet, headerRow }: { file: File; sheet?: string; headerRow?: number }) => 
            leadsApi.importLeads(file, undefined, sheet, headerRow),
        onSuccess: (result: any) => {
            setImportResult(result)
            queryClient.invalidateQueries({ queryKey: ['leads'] })
            queryClient.invalidateQueries({ queryKey: ['leads', 'stats'] })
            showToast(`Imported ${result.imported} leads successfully`, 'success')
        },
    })

    // Handle drag end
    const onDragEnd = useCallback((result: DropResult) => {
        setDraggingLeadId(null)
        
        if (!result.destination) {
            return
        }

        const sourceStatus = result.source.droppableId as LeadStatus
        const destinationStatus = result.destination.droppableId as LeadStatus
        const leadId = result.draggableId

        // No change in status
        if (sourceStatus === destinationStatus) {
            return
        }

        // Optimistic update
        const previousLeads = queryClient.getQueryData<Lead[]>(['leads'])
        
        queryClient.setQueryData<Lead[]>(['leads'], (old) => {
            if (!old) return old
            return old.map((lead) =>
                lead.id === leadId ? { ...lead, status: destinationStatus } : lead
            )
        })

        // Update stats optimistically
        queryClient.setQueryData<Record<string, number>>(['leads', 'stats'], (old) => {
            if (!old) return old
            return {
                ...old,
                [sourceStatus]: Math.max(0, (old[sourceStatus] || 0) - 1),
                [destinationStatus]: (old[destinationStatus] || 0) + 1,
            }
        })

        // Make the API call
        updateStatusMutation.mutate(
            { id: leadId, status: destinationStatus },
            {
                onError: () => {
                    // Revert on error
                    queryClient.setQueryData(['leads'], previousLeads)
                    queryClient.invalidateQueries({ queryKey: ['leads', 'stats'] })
                },
            }
        )
    }, [queryClient, updateStatusMutation])

    const onDragStart = useCallback((start: any) => {
        setDraggingLeadId(start.draggableId)
    }, [])

    const handleFileSelect = async (file: File | null) => {
        setImportFile(file)
        setImportPreview(null)
        setAvailableSheets([])
        setSelectedSheet('')
        
        if (file) {
            const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls')
            
            if (isExcel) {
                setIsPreviewLoading(true)
                try {
                    const preview = await leadsApi.previewImport(file, undefined, headerRow)
                    setImportPreview(preview)
                    if (preview.available_sheets && preview.available_sheets.length > 0) {
                        setAvailableSheets(preview.available_sheets)
                        setSelectedSheet(preview.available_sheets[0])
                    }
                } catch (error) {
                    showToast('Failed to preview file', 'error')
                    console.error('Preview error:', error)
                } finally {
                    setIsPreviewLoading(false)
                }
            }
        }
    }

    const handleSheetChange = async (sheet: string) => {
        setSelectedSheet(sheet)
        if (importFile) {
            setIsPreviewLoading(true)
            try {
                const preview = await leadsApi.previewImport(importFile, sheet, headerRow)
                setImportPreview(preview)
            } catch (error) {
                showToast('Failed to update preview', 'error')
            } finally {
                setIsPreviewLoading(false)
            }
        }
    }

    const handleHeaderRowChange = async (row: number) => {
        setHeaderRow(row)
        if (importFile) {
            setIsPreviewLoading(true)
            try {
                const preview = await leadsApi.previewImport(importFile, selectedSheet, row)
                setImportPreview(preview)
            } catch (error) {
                showToast('Failed to update preview', 'error')
            } finally {
                setIsPreviewLoading(false)
            }
        }
    }

    const handleImport = () => {
        if (importFile) {
            importMutation.mutate({ 
                file: importFile, 
                sheet: selectedSheet || undefined, 
                headerRow: headerRow > 1 ? headerRow : undefined 
            })
        }
    }

    const handleCloseImportModal = () => {
        setShowImportModal(false)
        setImportFile(null)
        setImportResult(null)
        setImportPreview(null)
        setAvailableSheets([])
        setSelectedSheet('')
        setHeaderRow(1)
    }

    const handleAddLead = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        createMutation.mutate({
            first_name: formData.get('first_name') as string,
            last_name: formData.get('last_name') as string,
            email: formData.get('email') as string,
            phone: formData.get('phone') as string,
            student_first_name: formData.get('student_first_name') as string,
            student_last_name: formData.get('student_last_name') as string,
            grade_applying: formData.get('grade_applying') as string,
            source: formData.get('source') as string,
        })
    }

    const getLeadsByStatus = (status: LeadStatus) =>
        leads.filter((lead: Lead) => lead.status === status)

    const resolveConflict = (useLocal: boolean) => {
        if (!conflict) return
        
        if (useLocal) {
            // User chose to keep their local change, re-apply it
            updateStatusMutation.mutate({
                id: conflict.leadId,
                status: conflict.localStatus,
            })
        } else {
            // User accepted remote change, update cache
            queryClient.setQueryData<Lead[]>(['leads'], (old) => {
                if (!old) return old
                return old.map((lead) =>
                    lead.id === conflict.leadId
                        ? { ...lead, status: conflict.remoteStatus }
                        : lead
                )
            })
        }
        
        setConflict(null)
    }

    const isExcelFile = importFile?.name.endsWith('.xlsx') || importFile?.name.endsWith('.xls')

    if (isLoading) {
        return <div className="loading">Loading leads...</div>
    }

    return (
        <div className="leads-page">
            {/* Connection Status Indicator */}
            <div className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
                <span className="status-dot"></span>
                {isConnected ? 'Live' : 'Offline'}
            </div>

            {/* Toast Notifications */}
            <div className="toast-container">
                {toasts.map((toast) => (
                    <div key={toast.id} className={`toast toast-${toast.type}`}>
                        {toast.message}
                    </div>
                ))}
            </div>

            {/* Conflict Resolution Modal */}
            {conflict && (
                <div className="modal-overlay" onClick={() => setConflict(null)}>
                    <div className="modal conflict-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>⚠️ Conflict Detected</h2>
                            <button className="modal-close" onClick={() => setConflict(null)}>×</button>
                        </div>
                        <div className="conflict-content">
                            <p>
                                <strong>{conflict.leadName}</strong> was moved by{' '}
                                <strong>{conflict.remoteUser}</strong> while you were editing.
                            </p>
                            <div className="conflict-options">
                                <div className="conflict-option">
                                    <span className="conflict-label">Your change:</span>
                                    <span className={`badge badge-${conflict.localStatus}`}>
                                        {conflict.localStatus}
                                    </span>
                                </div>
                                <div className="conflict-option">
                                    <span className="conflict-label">{conflict.remoteUser}&apos;s change:</span>
                                    <span className={`badge badge-${conflict.remoteStatus}`}>
                                        {conflict.remoteStatus}
                                    </span>
                                </div>
                            </div>
                            <p className="conflict-help">Which version would you like to keep?</p>
                            <div className="modal-actions">
                                <button
                                    className="btn btn-secondary"
                                    onClick={() => resolveConflict(false)}
                                >
                                    Use {conflict.remoteUser}&apos;s version
                                </button>
                                <button
                                    className="btn btn-primary"
                                    onClick={() => resolveConflict(true)}
                                >
                                    Keep my version
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <header className="leads-header">
                <div>
                    <h1>Admissions Pipeline</h1>
                    <p className="text-muted">Manage prospective students through the enrollment funnel</p>
                </div>
                <div className="leads-actions">
                    <button className="btn btn-secondary" onClick={() => setShowImportModal(true)}>📥 Import Leads</button>
                    <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
                        + Add Lead
                    </button>
                </div>
            </header>

            <DragDropContext onDragEnd={onDragEnd} onDragStart={onDragStart}>
                <div className="kanban-board">
                    {LEAD_COLUMNS.map((column) => (
                        <StrictModeDroppable
                            key={column.id}
                            droppableId={column.id}
                            type="LEAD"
                        >
                            {(provided: DroppableProvided, snapshot: DroppableStateSnapshot) => (
                                <div
                                    ref={provided.innerRef}
                                    {...provided.droppableProps}
                                    className={`kanban-column ${snapshot.isDraggingOver ? 'dragging-over' : ''}`}
                                >
                                    <div
                                        className="column-header"
                                        style={{ borderTopColor: column.color }}
                                    >
                                        <span className="column-title">{column.title}</span>
                                        <span className="column-count">{stats[column.id] || 0}</span>
                                    </div>
                                    <div className={`column-cards ${snapshot.isDraggingOver ? 'dragging-over' : ''}`}>
                                        {getLeadsByStatus(column.id).map((lead: Lead, index: number) => {
                                            const moveInfo = movingLeads.get(lead.id)
                                            const isMoving = moveInfo !== undefined
                                            
                                            return (
                                                <Draggable
                                                    key={lead.id}
                                                    draggableId={lead.id}
                                                    index={index}
                                                >
                                                    {(
                                                        provided: DraggableProvided,
                                                        snapshot: DraggableStateSnapshot
                                                    ) => (
                                                        <div
                                                            ref={provided.innerRef}
                                                            {...provided.draggableProps}
                                                            {...provided.dragHandleProps}
                                                            className={`lead-card 
                                                                ${snapshot.isDragging ? 'is-dragging' : ''} 
                                                                ${isMoving ? 'is-moving' : ''} 
                                                                ${moveInfo?.toStatus === column.id ? 'move-destination' : ''}
                                                                ${moveInfo?.fromStatus === column.id ? 'move-source' : ''}`
                                                            }
                                                            onClick={() => !snapshot.isDragging && setSelectedLead(lead)}
                                                            style={{
                                                                ...provided.draggableProps.style,
                                                            }}
                                                            data-moving-by={isMoving ? moveInfo?.movedByName : undefined}
                                                        >
                                                            <div className="drag-handle">
                                                                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                                                                    <circle cx="2" cy="2" r="1.5" />
                                                                    <circle cx="6" cy="2" r="1.5" />
                                                                    <circle cx="10" cy="2" r="1.5" />
                                                                    <circle cx="2" cy="6" r="1.5" />
                                                                    <circle cx="6" cy="6" r="1.5" />
                                                                    <circle cx="10" cy="6" r="1.5" />
                                                                    <circle cx="2" cy="10" r="1.5" />
                                                                    <circle cx="6" cy="10" r="1.5" />
                                                                    <circle cx="10" cy="10" r="1.5" />
                                                                </svg>
                                                            </div>
                                                            {isMoving && (
                                                                <div className="moving-indicator">
                                                                    <span className="moving-dot"></span>
                                                                    Moving by {moveInfo?.movedByName}
                                                                </div>
                                                            )}
                                                            <div className="lead-student">
                                                                {lead.student_first_name} {lead.student_last_name}
                                                            </div>
                                                            <div className="lead-grade">{lead.grade_applying}</div>
                                                            <div className="lead-contact">
                                                                {lead.first_name} {lead.last_name}
                                                            </div>
                                                            {lead.next_follow_up_at && (
                                                                <div className="lead-followup">
                                                                    📅 {new Date(lead.next_follow_up_at).toLocaleDateString()}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </Draggable>
                                            )
                                        })}
                                        {provided.placeholder}
                                    </div>
                                </div>
                            )}
                        </StrictModeDroppable>
                    ))}
                </div>
            </DragDropContext>

            {/* Add Lead Modal */}
            {showAddModal && (
                <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Add New Lead</h2>
                            <button className="modal-close" onClick={() => setShowAddModal(false)}>×</button>
                        </div>
                        <form onSubmit={handleAddLead} className="modal-form">
                            <div className="form-section">
                                <h3>Parent/Guardian Information</h3>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>First Name *</label>
                                        <input type="text" name="first_name" required />
                                    </div>
                                    <div className="form-group">
                                        <label>Last Name *</label>
                                        <input type="text" name="last_name" required />
                                    </div>
                                </div>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>Email</label>
                                        <input type="email" name="email" />
                                    </div>
                                    <div className="form-group">
                                        <label>Phone</label>
                                        <input type="tel" name="phone" />
                                    </div>
                                </div>
                            </div>
                            <div className="form-section">
                                <h3>Student Information</h3>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>Student First Name</label>
                                        <input type="text" name="student_first_name" />
                                    </div>
                                    <div className="form-group">
                                        <label>Student Last Name</label>
                                        <input type="text" name="student_last_name" />
                                    </div>
                                </div>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label>Grade Applying For</label>
                                        <select name="grade_applying">
                                            <option value="">Select Grade</option>
                                            <option value="Pre-K">Pre-K</option>
                                            <option value="Kindergarten">Kindergarten</option>
                                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                                                <option key={g} value={`Grade ${g}`}>Grade {g}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label>Lead Source</label>
                                        <select name="source">
                                            <option value="website">Website</option>
                                            <option value="referral">Referral</option>
                                            <option value="walk_in">Walk-in</option>
                                            <option value="event">Event</option>
                                            <option value="advertisement">Advertisement</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={createMutation.isPending}>
                                    {createMutation.isPending ? 'Creating...' : 'Create Lead'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Lead Detail Drawer */}
            {selectedLead && (
                <div className="drawer-overlay" onClick={() => setSelectedLead(null)}>
                    <div className="drawer" onClick={(e) => e.stopPropagation()}>
                        <div className="drawer-header">
                            <h2>{selectedLead.student_first_name} {selectedLead.student_last_name}</h2>
                            <button className="drawer-close" onClick={() => setSelectedLead(null)}>×</button>
                        </div>
                        <div className="drawer-content">
                            <div className="detail-section">
                                <h3>Student Details</h3>
                                <p><strong>Grade:</strong> {selectedLead.grade_applying}</p>
                                <p><strong>Status:</strong> <span className={`badge badge-${selectedLead.status}`}>{selectedLead.status}</span></p>
                            </div>
                            <div className="detail-section">
                                <h3>Parent/Guardian</h3>
                                <p><strong>Name:</strong> {selectedLead.first_name} {selectedLead.last_name}</p>
                                <p><strong>Email:</strong> {selectedLead.email || 'N/A'}</p>
                                <p><strong>Phone:</strong> {selectedLead.phone || 'N/A'}</p>
                            </div>
                            <div className="detail-section">
                                <h3>Tracking</h3>
                                <p><strong>Source:</strong> {selectedLead.source}</p>
                                <p><strong>Created:</strong> {new Date(selectedLead.created_at).toLocaleDateString()}</p>
                                {selectedLead.next_follow_up_at && (
                                    <p><strong>Next Follow-up:</strong> {new Date(selectedLead.next_follow_up_at).toLocaleDateString()}</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Import Modal */}
            {showImportModal && (
                <div className="modal-overlay" onClick={handleCloseImportModal}>
                    <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>📥 Import Leads</h2>
                            <button className="modal-close" onClick={handleCloseImportModal}>×</button>
                        </div>
                        <div className="modal-form">
                            {!importResult ? (
                                <>
                                    <div className="import-dropzone"
                                        onClick={() => fileInputRef.current?.click()}
                                        onDragOver={(e) => e.preventDefault()}
                                        onDrop={(e) => {
                                            e.preventDefault()
                                            const file = e.dataTransfer.files[0]
                                            if (file) handleFileSelect(file)
                                        }}
                                    >
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            accept=".csv,.xlsx,.xls"
                                            onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                                            style={{ display: 'none' }}
                                        />
                                        {importFile ? (
                                            <div className="file-selected">
                                                <span className="file-icon">📄</span>
                                                <div className="file-info">
                                                    <span className="file-name">{importFile.name}</span>
                                                    <span className="file-type">
                                                        {isExcelFile ? 'Excel Spreadsheet' : 'CSV File'}
                                                        {importPreview && ` • ${importPreview.total_rows} rows`}
                                                    </span>
                                                </div>
                                                <button onClick={(e) => { e.stopPropagation(); handleFileSelect(null); }}>✕</button>
                                            </div>
                                        ) : (
                                            <div className="dropzone-content">
                                                <span className="upload-icon">📤</span>
                                                <p>Drag & drop CSV or Excel file or click to browse</p>
                                                <span className="file-types">Supports .csv, .xlsx, .xls</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Excel Options */}
                                    {isExcelFile && importFile && (
                                        <div className="import-options">
                                            {availableSheets.length > 0 && (
                                                <div className="form-group">
                                                    <label>Sheet</label>
                                                    <select 
                                                        value={selectedSheet} 
                                                        onChange={(e) => handleSheetChange(e.target.value)}
                                                        disabled={isPreviewLoading}
                                                    >
                                                        {availableSheets.map((sheet) => (
                                                            <option key={sheet} value={sheet}>{sheet}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}
                                            <div className="form-group">
                                                <label>Header Row</label>
                                                <input 
                                                    type="number" 
                                                    min={1} 
                                                    max={20}
                                                    value={headerRow}
                                                    onChange={(e) => handleHeaderRowChange(parseInt(e.target.value) || 1)}
                                                    disabled={isPreviewLoading}
                                                />
                                                <span className="help-text">Row containing column headers</span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Preview Table */}
                                    {importPreview && (
                                        <div className="import-preview">
                                            <h4>Preview</h4>
                                            <div className="preview-table-container">
                                                <table className="preview-table">
                                                    <thead>
                                                        <tr>
                                                            {importPreview.headers.map((header: string, i: number) => (
                                                                <th key={i}>{header}</th>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {importPreview.preview_rows.slice(0, 5).map((row: string[], rowIdx: number) => (
                                                            <tr key={rowIdx}>
                                                                {row.map((cell: string, cellIdx: number) => (
                                                                    <td key={cellIdx}>{cell}</td>
                                                                ))}
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                            {importPreview.preview_rows.length > 5 && (
                                                <p className="preview-more">
                                                    ...and {importPreview.total_rows - 5} more rows
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {isPreviewLoading && (
                                        <div className="preview-loading">
                                            <span className="spinner"></span>
                                            Loading preview...
                                        </div>
                                    )}

                                    <div className="import-help">
                                        <button
                                            type="button"
                                            className="btn-link"
                                            onClick={() => leadsApi.downloadTemplate()}
                                        >
                                            📋 Download CSV Template
                                        </button>
                                    </div>
                                    <div className="modal-actions">
                                        <button type="button" className="btn btn-secondary" onClick={handleCloseImportModal}>
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-primary"
                                            disabled={!importFile || importMutation.isPending || isPreviewLoading}
                                            onClick={handleImport}
                                        >
                                            {importMutation.isPending ? 'Importing...' : `Import ${importPreview ? importPreview.total_rows : ''} Leads`}
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="import-results">
                                    <div className="result-summary">
                                        <div className="result-stat success">
                                            <span className="stat-value">{importResult.imported}</span>
                                            <span className="stat-label">Imported</span>
                                        </div>
                                        <div className="result-stat warning">
                                            <span className="stat-value">{importResult.duplicates}</span>
                                            <span className="stat-label">Duplicates</span>
                                        </div>
                                        <div className="result-stat error">
                                            <span className="stat-value">{importResult.errors}</span>
                                            <span className="stat-label">Errors</span>
                                        </div>
                                    </div>
                                    {importResult.sheet_used && (
                                        <div className="result-sheet-info">
                                            <span>📑 Sheet used: <strong>{importResult.sheet_used}</strong></span>
                                        </div>
                                    )}
                                    {importResult.error_details && importResult.error_details.length > 0 && (
                                        <div className="result-details">
                                            <h4>Errors</h4>
                                            <ul>
                                                {importResult.error_details.slice(0, 5).map((e: any, i: number) => (
                                                    <li key={i}>Row {e.row}: {e.reason}</li>
                                                ))}
                                                {importResult.error_details.length > 5 && (
                                                    <li>...and {importResult.error_details.length - 5} more</li>
                                                )}
                                            </ul>
                                        </div>
                                    )}
                                    <div className="modal-actions">
                                        <button type="button" className="btn btn-primary" onClick={handleCloseImportModal}>
                                            Done
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
