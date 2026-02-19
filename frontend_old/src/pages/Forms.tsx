import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { formTemplatesApi } from '../utils/api'
import './Forms.css'

export default function Forms() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()

    const { data: templates, isLoading } = useQuery({
        queryKey: ['form-templates'],
        queryFn: formTemplatesApi.getAll,
    })

    const deleteMutation = useMutation({
        mutationFn: formTemplatesApi.delete,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['form-templates'] })
        },
    })

    const handleDelete = async (id: string) => {
        if (confirm('Are you sure you want to delete this form template?')) {
            await deleteMutation.mutateAsync(id)
        }
    }

    if (isLoading) {
        return <div className="loading">Loading form templates...</div>
    }

    return (
        <div className="forms-page animate-fade-in">
            <header className="page-header">
                <div>
                    <h1>Form Templates</h1>
                    <p className="text-muted">Create and manage admission forms, surveys, and more</p>
                </div>
                <button
                    className="btn btn-primary"
                    onClick={() => navigate('/forms/builder')}
                >
                    <span>+</span> Create Form
                </button>
            </header>

            {templates && templates.length > 0 ? (
                <div className="templates-grid">
                    {templates.map((template) => (
                        <div key={template.id} className="template-card">
                            <div className="template-header">
                                <h3>{template.name}</h3>
                                {template.isActive && <span className="badge badge-success">Active</span>}
                            </div>
                            {template.description && (
                                <p className="template-description">{template.description}</p>
                            )}
                            <div className="template-meta">
                                <span>{template.fields.length} fields</span>
                                <span>Updated {new Date(template.updatedAt).toLocaleDateString()}</span>
                            </div>
                            <div className="template-actions">
                                <button
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => navigate(`/forms/builder/${template.id}`)}
                                >
                                    Edit
                                </button>
                                <button
                                    className="btn btn-danger btn-sm"
                                    onClick={() => handleDelete(template.id)}
                                    disabled={deleteMutation.isPending}
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="empty-state">
                    <div className="empty-icon">📝</div>
                    <h3>No Form Templates</h3>
                    <p className="text-muted">Create your first form to get started with admissions</p>
                    <button
                        className="btn btn-primary"
                        onClick={() => navigate('/forms/builder')}
                    >
                        Create Your First Form
                    </button>
                </div>
            )}
        </div>
    )
}
