import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { usersApi } from '../utils/api'
import { useAuthStore } from '../store/auth'

export default function Users() {
    const { canAccess, user: currentUser } = useAuthStore()
    const queryClient = useQueryClient()

    const { data: users, isLoading } = useQuery({
        queryKey: ['users'],
        queryFn: usersApi.getAll,
    })

    const removeMutation = useMutation({
        mutationFn: (id: string) => usersApi.requestRemoval(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] })
            queryClient.invalidateQueries({ queryKey: ['approvals'] })
        },
    })

    const handleRemove = (userId: string) => {
        if (confirm('This will submit a removal request for approval. Continue?')) {
            removeMutation.mutate(userId)
        }
    }

    if (isLoading) {
        return <div className="animate-pulse">Loading users...</div>
    }

    return (
        <div className="animate-fade-in">
            <header className="flex justify-between items-center mb-lg">
                <div>
                    <h1>Users</h1>
                    <p className="text-muted">Manage user accounts and permissions</p>
                </div>
                {canAccess('users', 'create') && (
                    <button className="btn btn-primary">+ Add User</button>
                )}
            </header>

            {!users?.length ? (
                <div className="card text-center" style={{ padding: '3rem' }}>
                    <p className="text-muted">No users found.</p>
                </div>
            ) : (
                <div className="card">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Role</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((user: any) => (
                                <tr key={user.id}>
                                    <td>{user.first_name} {user.last_name}</td>
                                    <td>{user.email}</td>
                                    <td>
                                        <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                                            {user.role.replace('_', ' ')}
                                        </span>
                                    </td>
                                    <td>
                                        <span className={`badge ${user.is_active ? 'badge-success' : 'badge-error'}`}>
                                            {user.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td className="flex gap-sm">
                                        {canAccess('users', 'update') && user.id !== currentUser?.id && (
                                            <button className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>
                                                Edit
                                            </button>
                                        )}
                                        {canAccess('users', 'delete') && user.id !== currentUser?.id && (
                                            <button
                                                className="btn btn-danger"
                                                style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                                onClick={() => handleRemove(user.id)}
                                                disabled={removeMutation.isPending}
                                            >
                                                Remove
                                            </button>
                                        )}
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
