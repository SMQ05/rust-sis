import { useState, useRef } from 'react'
import './DocumentUpload.css'

export interface DocumentType {
    type: string
    label: string
    required: boolean
    description?: string
    acceptedTypes?: string[]
    maxSizeMB?: number
}

export interface Document {
    id: string
    document_type: string
    file_name: string
    file_url: string
    file_size: number
    mime_type: string
    ocr_status: string
    created_at: string
}

interface DocumentUploadProps {
    documents: Document[]
    documentTypes: DocumentType[]
    onUpload: (file: File, docType: string) => Promise<void>
    onDelete: (docId: string) => Promise<void>
    onPreview?: (doc: Document) => void
    uploading?: string | null
}

export default function DocumentUpload({
    documents,
    documentTypes,
    onUpload,
    onDelete,
    onPreview,
    uploading
}: DocumentUploadProps) {
    const [dragOver, setDragOver] = useState<string | null>(null)
    const fileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({})

    const getUploadedDoc = (type: string) => {
        return documents.find(doc => doc.document_type === type)
    }

    const formatFileSize = (bytes: number) => {
        if (bytes === 0) return '0 Bytes'
        const k = 1024
        const sizes = ['Bytes', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    }

    const handleDragOver = (e: React.DragEvent, docType: string) => {
        e.preventDefault()
        setDragOver(docType)
    }

    const handleDragLeave = () => {
        setDragOver(null)
    }

    const handleDrop = async (e: React.DragEvent, docType: string) => {
        e.preventDefault()
        setDragOver(null)
        
        const file = e.dataTransfer.files[0]
        if (file) {
            await onUpload(file, docType)
        }
    }

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, docType: string) => {
        const file = e.target.files?.[0]
        if (file) {
            await onUpload(file, docType)
        }
        // Reset input
        if (fileInputRefs.current[docType]) {
            fileInputRefs.current[docType]!.value = ''
        }
    }

    const getFileIcon = (mimeType: string) => {
        if (mimeType.startsWith('image/')) return '🖼️'
        if (mimeType === 'application/pdf') return '📄'
        if (mimeType.includes('word')) return '📝'
        return '📎'
    }

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'completed':
                return <span className="status-badge completed">✓ Verified</span>
            case 'processing':
                return <span className="status-badge processing">⟳ Processing</span>
            case 'failed':
                return <span className="status-badge failed">✗ Failed</span>
            default:
                return <span className="status-badge pending">⏳ Pending</span>
        }
    }

    return (
        <div className="document-upload">
            <div className="upload-header">
                <h3>Required Documents</h3>
                <p className="upload-subtitle">
                    Please upload all required documents in PDF, JPG, or PNG format
                </p>
            </div>

            <div className="documents-list">
                {documentTypes.map((docType) => {
                    const uploadedDoc = getUploadedDoc(docType.type)
                    const isDragging = dragOver === docType.type
                    const isUploading = uploading === docType.type

                    return (
                        <div
                            key={docType.type}
                            className={`document-item ${uploadedDoc ? 'uploaded' : ''} ${isDragging ? 'drag-over' : ''} ${isUploading ? 'uploading' : ''}`}
                            onDragOver={(e) => handleDragOver(e, docType.type)}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => handleDrop(e, docType.type)}
                        >
                            <div className="document-info">
                                <div className="document-icon">
                                    {uploadedDoc ? getFileIcon(uploadedDoc.mime_type) : '📋'}
                                </div>
                                <div className="document-details">
                                    <div className="document-header-row">
                                        <span className="document-name">{docType.label}</span>
                                        {docType.required && (
                                            <span className="required-tag">Required</span>
                                        )}
                                    </div>
                                    {docType.description && (
                                        <span className="document-description">{docType.description}</span>
                                    )}
                                    {uploadedDoc && (
                                        <div className="uploaded-file-info">
                                            <span className="file-name" title={uploadedDoc.file_name}>
                                                {uploadedDoc.file_name}
                                            </span>
                                            <span className="file-size">
                                                ({formatFileSize(uploadedDoc.file_size)})
                                            </span>
                                            <span className="upload-date">
                                                Uploaded {new Date(uploadedDoc.created_at).toLocaleDateString()}
                                            </span>
                                            {getStatusIcon(uploadedDoc.ocr_status)}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="document-actions">
                                {uploadedDoc ? (
                                    <>
                                        <button
                                            className="btn-preview"
                                            onClick={() => onPreview?.(uploadedDoc)}
                                            title="Preview"
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                                <circle cx="12" cy="12" r="3"></circle>
                                            </svg>
                                        </button>
                                        <button
                                            className="btn-replace"
                                            onClick={() => fileInputRefs.current[docType.type]?.click()}
                                            disabled={isUploading}
                                            title="Replace"
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M23 4v6h-6"></path>
                                                <path d="M1 20v-6h6"></path>
                                                <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"></path>
                                            </svg>
                                        </button>
                                        <button
                                            className="btn-delete"
                                            onClick={() => onDelete(uploadedDoc.id)}
                                            disabled={isUploading}
                                            title="Delete"
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path>
                                            </svg>
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        className="btn-upload"
                                        onClick={() => fileInputRefs.current[docType.type]?.click()}
                                        disabled={isUploading}
                                    >
                                        {isUploading ? (
                                            <span className="uploading-spinner"></span>
                                        ) : (
                                            <>
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"></path>
                                                    <polyline points="17 8 12 3 7 8"></polyline>
                                                    <line x1="12" y1="3" x2="12" y2="15"></line>
                                                </svg>
                                                <span>Upload</span>
                                            </>
                                        )}
                                    </button>
                                )}
                                <input
                                    type="file"
                                    ref={el => fileInputRefs.current[docType.type] = el}
                                    onChange={(e) => handleFileSelect(e, docType.type)}
                                    accept={docType.acceptedTypes?.join(',') || ".pdf,.jpg,.jpeg,.png"}
                                    style={{ display: 'none' }}
                                />
                            </div>

                            {isDragging && (
                                <div className="drop-overlay">
                                    <span>Drop file here</span>
                                </div>
                            )}
                        </div>
                    )
                })}
            </div>

            <div className="upload-footer">
                <div className="upload-stats">
                    <span className="stats-text">
                        {documents.length} of {documentTypes.length} documents uploaded
                    </span>
                    <div className="progress-bar">
                        <div 
                            className="progress-fill"
                            style={{ width: `${(documents.length / documentTypes.length) * 100}%` }}
                        />
                    </div>
                </div>
                <p className="upload-help">
                    Drag and drop files or click the upload button. Maximum file size: 10MB per file.
                </p>
            </div>
        </div>
    )
}
