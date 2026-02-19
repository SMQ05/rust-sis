import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/auth'
import { authApi } from '../utils/api'
import './Login.css'

export default function Login() {
    const [isRegister, setIsRegister] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const navigate = useNavigate()
    const { login } = useAuthStore()

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setLoading(true)
        setError('')

        const formData = new FormData(e.currentTarget)
        const email = formData.get('email') as string
        const password = formData.get('password') as string

        try {
            let response
            if (isRegister) {
                const firstName = formData.get('first_name') as string
                const lastName = formData.get('last_name') as string
                const tenantName = formData.get('tenant_name') as string
                response = await authApi.register({
                    email,
                    password,
                    first_name: firstName,
                    last_name: lastName,
                    tenant_name: tenantName,
                })
            } else {
                response = await authApi.login(email, password)
            }

            login(response.user, response.access_token, new Date(response.expires_at))
            navigate('/dashboard')
        } catch (err: any) {
            setError(err.response?.data?.error || 'Authentication failed')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="login-page">
            <div className="login-container">
                <div className="login-header">
                    <div className="logo">
                        <span className="logo-icon">📚</span>
                        <span className="logo-text">SIS</span>
                    </div>
                    <h1>{isRegister ? 'Create Account' : 'Welcome Back'}</h1>
                    <p className="text-muted">
                        {isRegister
                            ? 'Start your school management journey'
                            : 'Sign in to your account'}
                    </p>
                </div>

                {error && <div className="error-message">{error}</div>}

                <form onSubmit={handleSubmit} className="login-form">
                    {isRegister && (
                        <>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">First Name</label>
                                    <input
                                        type="text"
                                        name="first_name"
                                        className="form-input"
                                        placeholder="John"
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Last Name</label>
                                    <input
                                        type="text"
                                        name="last_name"
                                        className="form-input"
                                        placeholder="Doe"
                                        required
                                    />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Organization Name</label>
                                <input
                                    type="text"
                                    name="tenant_name"
                                    className="form-input"
                                    placeholder="Your School or District"
                                    required
                                />
                            </div>
                        </>
                    )}

                    <div className="form-group">
                        <label className="form-label">Email</label>
                        <input
                            type="email"
                            name="email"
                            className="form-input"
                            placeholder="you@example.com"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input
                            type="password"
                            name="password"
                            className="form-input"
                            placeholder="••••••••"
                            minLength={8}
                            required
                        />
                    </div>

                    <button type="submit" className="btn btn-primary login-btn" disabled={loading}>
                        {loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
                    </button>
                </form>

                <div className="login-footer">
                    <p>
                        {isRegister ? 'Already have an account?' : "Don't have an account?"}
                        <button
                            type="button"
                            className="toggle-btn"
                            onClick={() => setIsRegister(!isRegister)}
                        >
                            {isRegister ? 'Sign in' : 'Create one'}
                        </button>
                    </p>
                </div>
            </div>
        </div>
    )
}
