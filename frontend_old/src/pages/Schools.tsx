import { useQuery } from '@tanstack/react-query'
import { schoolsApi } from '../utils/api'
import { useAuthStore } from '../store/auth'

export default function Schools() {
    const { canAccess } = useAuthStore()

    const { data: schools, isLoading } = useQuery({
        queryKey: ['schools'],
        queryFn: schoolsApi.getAll,
    })

    if (isLoading) {
        return <div className="animate-pulse">Loading schools...</div>
    }

    return (
        <div className="animate-fade-in">
            <header className="flex justify-between items-center mb-lg">
                <div>
                    <h1>Schools</h1>
                    <p className="text-muted">Manage your educational institutions</p>
                </div>
                {canAccess('schools', 'create') && (
                    <button className="btn btn-primary">+ Add School</button>
                )}
            </header>

            {!schools?.length ? (
                <div className="card text-center" style={{ padding: '3rem' }}>
                    <p className="text-muted">No schools found. Create your first school to get started.</p>
                </div>
            ) : (
                <div className="card">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>City</th>
                                <th>Classification</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {schools.map((school: any) => (
                                <tr key={school.id}>
                                    <td>{school.name}</td>
                                    <td>{school.city || '-'}</td>
                                    <td>{school.classification || '-'}</td>
                                    <td>
                                        <span className={`badge ${school.is_active ? 'badge-success' : 'badge-error'}`}>
                                            {school.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td>
                                        <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>
                                            View
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}
