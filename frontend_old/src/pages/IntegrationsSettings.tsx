import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { providersApi, PaymentProvider, CommunicationProvider } from '../utils/api'
import './IntegrationsSettings.css'

type Tab = 'payment' | 'communication'

interface ProviderConfig {
    api_key?: string
    api_secret?: string
    merchant_id?: string
    account_sid?: string
    auth_token?: string
    from_number?: string
    from_email?: string
}

export default function IntegrationsSettings() {
    const queryClient = useQueryClient()
    const [activeTab, setActiveTab] = useState<Tab>('payment')
    const [configuring, setConfiguring] = useState<string | null>(null)
    const [configForm, setConfigForm] = useState<ProviderConfig>({})

    // Fetch providers
    const { data: paymentProviders = [], isLoading: loadingPayment } = useQuery({
        queryKey: ['payment-providers'],
        queryFn: providersApi.getPaymentProviders,
    })

    const { data: communicationProviders = [], isLoading: loadingComm } = useQuery({
        queryKey: ['communication-providers'],
        queryFn: providersApi.getCommunicationProviders,
    })

    const { data: availableProviders } = useQuery({
        queryKey: ['available-providers'],
        queryFn: providersApi.getAvailable,
    })

    // Toggle mutations
    const togglePaymentMutation = useMutation({
        mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
            providersApi.togglePaymentProvider(id, enabled),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['payment-providers'] }),
    })

    const toggleCommMutation = useMutation({
        mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
            providersApi.toggleCommunicationProvider(id, enabled),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['communication-providers'] }),
    })

    // Create provider mutations
    const createPaymentMutation = useMutation({
        mutationFn: providersApi.createPaymentProvider,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['payment-providers'] }),
    })

    const createCommMutation = useMutation({
        mutationFn: providersApi.createCommunicationProvider,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['communication-providers'] }),
    })

    const handleAddProvider = (type: string, providerType: 'payment' | 'communication') => {
        if (providerType === 'payment') {
            createPaymentMutation.mutate({
                provider_type: type,
                display_name: type.charAt(0).toUpperCase() + type.slice(1).replace('_', ' '),
                is_sandbox: true,
            })
        } else {
            createCommMutation.mutate({
                provider_type: type,
                channel: type === 'twilio' ? 'sms' : type === 'sendgrid' ? 'email' : 'whatsapp',
                display_name: type.charAt(0).toUpperCase() + type.slice(1).replace('_', ' '),
                monthly_quota: 1000,
            })
        }
    }

    const handleToggle = (id: string, enabled: boolean, type: 'payment' | 'communication') => {
        if (type === 'payment') {
            togglePaymentMutation.mutate({ id, enabled })
        } else {
            toggleCommMutation.mutate({ id, enabled })
        }
    }

    const renderPaymentProviders = () => {
        const available = availableProviders?.payment_providers || []
        const configured = paymentProviders.map((p: PaymentProvider) => p.provider_type)

        return (
            <div className="providers-grid">
                {/* Configured providers */}
                {paymentProviders.map((provider: PaymentProvider) => (
                    <div key={provider.id} className={`provider-card ${provider.is_enabled_by_owner ? 'enabled' : 'disabled'}`}>
                        <div className="provider-header">
                            <div className="provider-icon">
                                {getProviderIcon(provider.provider_type)}
                            </div>
                            <div className="provider-info">
                                <h3>{provider.display_name}</h3>
                                <span className="provider-type">{getRegionLabel(provider.provider_type)}</span>
                            </div>
                            <label className="toggle-switch">
                                <input
                                    type="checkbox"
                                    checked={provider.is_enabled_by_owner}
                                    onChange={(e) => handleToggle(provider.id, e.target.checked, 'payment')}
                                />
                                <span className="slider"></span>
                            </label>
                        </div>

                        <div className="provider-status">
                            {provider.has_api_key ? (
                                <span className="status configured">✓ API Key Configured</span>
                            ) : (
                                <span className="status pending">⚠ Needs Configuration</span>
                            )}
                            {provider.is_sandbox && <span className="badge sandbox">Sandbox</span>}
                        </div>

                        <div className="provider-actions">
                            <button
                                className="btn-configure"
                                onClick={() => setConfiguring(provider.id)}
                            >
                                Configure
                            </button>
                            <button className="btn-test">Test Connection</button>
                        </div>
                    </div>
                ))}

                {/* Available providers not yet configured */}
                {available
                    .filter((p: any) => !configured.includes(p.type))
                    .map((provider: any) => (
                        <div key={provider.type} className="provider-card available">
                            <div className="provider-header">
                                <div className="provider-icon">
                                    {getProviderIcon(provider.type)}
                                </div>
                                <div className="provider-info">
                                    <h3>{provider.name}</h3>
                                    <span className="provider-type">{provider.region}</span>
                                </div>
                            </div>
                            <button
                                className="btn-add"
                                onClick={() => handleAddProvider(provider.type, 'payment')}
                            >
                                + Add Provider
                            </button>
                        </div>
                    ))}
            </div>
        )
    }

    const renderCommunicationProviders = () => {
        const available = availableProviders?.communication_providers || []
        const configured = communicationProviders.map((p: CommunicationProvider) => p.provider_type)

        return (
            <div className="providers-grid">
                {/* Configured providers */}
                {communicationProviders.map((provider: CommunicationProvider) => (
                    <div key={provider.id} className={`provider-card ${provider.is_enabled_by_owner ? 'enabled' : 'disabled'}`}>
                        <div className="provider-header">
                            <div className="provider-icon">
                                {getChannelIcon(provider.channel)}
                            </div>
                            <div className="provider-info">
                                <h3>{provider.display_name}</h3>
                                <span className="provider-type">{provider.channel.toUpperCase()}</span>
                            </div>
                            <label className="toggle-switch">
                                <input
                                    type="checkbox"
                                    checked={provider.is_enabled_by_owner}
                                    onChange={(e) => handleToggle(provider.id, e.target.checked, 'communication')}
                                />
                                <span className="slider"></span>
                            </label>
                        </div>

                        <div className="provider-status">
                            {provider.has_credentials ? (
                                <span className="status configured">✓ Credentials Set</span>
                            ) : (
                                <span className="status pending">⚠ Needs Configuration</span>
                            )}
                            <span className="quota">
                                {provider.quota_used}/{provider.monthly_quota} msgs
                            </span>
                        </div>

                        <div className="provider-actions">
                            <button
                                className="btn-configure"
                                onClick={() => setConfiguring(provider.id)}
                            >
                                Configure
                            </button>
                            <button className="btn-test">Test Send</button>
                        </div>
                    </div>
                ))}

                {/* Available providers not yet configured */}
                {available
                    .filter((p: any) => !configured.includes(p.type))
                    .map((provider: any) => (
                        <div key={provider.type} className="provider-card available">
                            <div className="provider-header">
                                <div className="provider-icon">
                                    {getChannelIcon(provider.channels[0])}
                                </div>
                                <div className="provider-info">
                                    <h3>{provider.name}</h3>
                                    <span className="provider-type">{provider.channels.join(', ')}</span>
                                </div>
                            </div>
                            <button
                                className="btn-add"
                                onClick={() => handleAddProvider(provider.type, 'communication')}
                            >
                                + Add Provider
                            </button>
                        </div>
                    ))}
            </div>
        )
    }

    return (
        <div className="integrations-settings">
            <div className="page-header">
                <h1>🔌 Integrations</h1>
                <p>Configure payment gateways and communication channels for your institutions</p>
            </div>

            <div className="tabs">
                <button
                    className={`tab ${activeTab === 'payment' ? 'active' : ''}`}
                    onClick={() => setActiveTab('payment')}
                >
                    💳 Payment Providers
                </button>
                <button
                    className={`tab ${activeTab === 'communication' ? 'active' : ''}`}
                    onClick={() => setActiveTab('communication')}
                >
                    📱 Communication
                </button>
            </div>

            <div className="tab-content">
                {activeTab === 'payment' ? (
                    loadingPayment ? (
                        <div className="loading">Loading payment providers...</div>
                    ) : (
                        renderPaymentProviders()
                    )
                ) : (
                    loadingComm ? (
                        <div className="loading">Loading communication providers...</div>
                    ) : (
                        renderCommunicationProviders()
                    )
                )}
            </div>

            {/* Configuration Modal */}
            {configuring && (
                <div className="modal-overlay" onClick={() => setConfiguring(null)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <h2>Configure Provider</h2>
                        <form className="config-form">
                            <div className="form-group">
                                <label>API Key</label>
                                <input
                                    type="password"
                                    placeholder="Enter API Key"
                                    value={configForm.api_key || ''}
                                    onChange={e => setConfigForm({ ...configForm, api_key: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>API Secret</label>
                                <input
                                    type="password"
                                    placeholder="Enter API Secret"
                                    value={configForm.api_secret || ''}
                                    onChange={e => setConfigForm({ ...configForm, api_secret: e.target.value })}
                                />
                            </div>
                            <div className="form-actions">
                                <button type="button" onClick={() => setConfiguring(null)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn-primary">
                                    Save Configuration
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

// Helper functions
function getProviderIcon(type: string): string {
    const icons: Record<string, string> = {
        stripe: '💳',
        paypal: '🅿️',
        easypaisa: '📱',
        jazzcash: '📲',
        bank_transfer: '🏦',
    }
    return icons[type] || '💰'
}

function getChannelIcon(channel: string): string {
    const icons: Record<string, string> = {
        whatsapp: '💬',
        sms: '📱',
        email: '📧',
        push: '🔔',
    }
    return icons[channel] || '📨'
}

function getRegionLabel(type: string): string {
    if (['stripe', 'paypal'].includes(type)) return 'International'
    if (['easypaisa', 'jazzcash'].includes(type)) return 'Pakistan'
    return 'Local'
}
