import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { approvalsApi } from '../utils/api'

export default function Approvals() {
    const queryClient = useQueryClient()

    const { data: approvals, isLoading } = useQuery({
        queryKey: ['approvals'],
        queryFn: approvalsApi.getAll,
    })

    const processMutation = useMutation({
        mutationFn: ({ id, action }: { id: string; action: 'approve' | 'deny' }) =>
            approvalsApi.process(id, action),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['approvals'] })
            queryClient.invalidateQueries({ queryKey: ['users'] })
        },
    })

    const handleProcess = (id: string, action: 'approve' | 'deny') => {
        const message = action === 'approve'
            ? 'Are you sure you want to approve this request? This action cannot be undone.'
            : 'Are you sure you want to deny this request?'

        if (confirm(message)) {
            processMutation.mutate({ id, action })
        }
    }

    if (isLoading) {
        return <div className="animate-pulse">Loading approvals...</div>
    }

    const pendingApprovals = approvals?.filter((a: any) => a.status === 'pending') || []
    const processedApprovals = approvals?.filter((a: any) => a.status !== 'pending') || []

    return (
        <div className="animate-fade-in">
            <header className="mb-lg">
                <h1>Approval Workflows</h1>
                <p className="text-muted">Review and process pending requests</p>
            </header>

            <div className="card mb-lg">
                <div className="card-header">
                    <h3 className="card-title">Pending Requests</h3>
                    <span className="badge badge-warning">{pendingApprovals.length}</span>
                </div>

                {!pendingApprovals.length ? (
                    <p className="text-muted text-center" style={{ padding: '2rem' }}>
                        No pending approvals
                    </p>
                ) : (
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Requested By</th>
                                <th>Entity Type</th>
                                <th>Action</th>
                                <th>Reason</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {pendingApprovals.map((approval: any) => (
                                <tr key={approval.id}>
                                    <td>{approval.requestor?.first_name} {approval.requestor?.last_name}</td>
                                    <td style={{ textTransform: 'capitalize' }}>{approval.entity_type}</td>
                                    <td style={{ textTransform: 'capitalize' }}>{approval.action}</td>
                                    <td>{approval.reason || '-'}</td>
                                    <td className="flex gap-sm">
                                        <button
                                            className="btn btn-primary"
                                            style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}
                                            onClick={() => handleProcess(approval.id, 'approve')}
                                            disabled={processMutation.isPending}
                                        >
                                            ✓ Approve
                                        </button>
                                        <button
                                            className="btn btn-danger"
                                            style={{ padding: '0.25rem 0.75rem', fontSize: '0.75rem' }}
                                            onClick={() => handleProcess(approval.id, 'deny')}
                                            disabled={processMutation.isPending}
                                        >
                                            ✗ Deny
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {processedApprovals.length > 0 && (
                <div className="card">
                    <div className="card-header">
                        <h3 className="card-title">Processed Requests</h3>
                    </div>
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Requested By</th>
                                <th>Entity Type</th>
                                <th>Action</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {processedApprovals.map((approval: any) => (
                                <tr key={approval.id}>
                                    <td>{approval.requestor?.first_name} {approval.requestor?.last_name}</td>
                                    <td style={{ textTransform: 'capitalize' }}>{approval.entity_type}</td>
                                    <td style={{ textTransform: 'capitalize' }}>{approval.action}</td>
                                    <td>
                                        <span className={`badge ${approval.status === 'approved' ? 'badge-success' : 'badge-error'}`}>
                                            {approval.status}
                                        </span>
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
