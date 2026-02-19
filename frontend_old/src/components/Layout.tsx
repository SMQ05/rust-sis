import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/auth'
import './Layout.css'

export default function Layout() {
    const { user, logout, canAccess } = useAuthStore()
    const navigate = useNavigate()

    const handleLogout = () => {
        logout()
        navigate('/login')
    }

    const navItems = [
        { path: '/dashboard', label: 'Dashboard', icon: '📊' },
        { path: '/schools', label: 'Schools', icon: '🏫' },
        { path: '/users', label: 'Users', icon: '👥' },
        { path: '/forms', label: 'Forms', icon: '📝', roles: ['business_owner', 'institute_owner', 'admin'] },
        { path: '/leads', label: 'Leads', icon: '🎯', roles: ['business_owner', 'institute_owner', 'admin'] },
        { path: '/admissions-analytics', label: 'Analytics', icon: '📈', roles: ['business_owner', 'institute_owner', 'admin'] },
        { path: '/approvals', label: 'Approvals', icon: '✅', roles: ['business_owner', 'institute_owner'] },
        { path: '/integrations', label: 'Integrations', icon: '🔌', roles: ['business_owner', 'institute_owner'] },
        { path: '/settings', label: 'Settings', icon: '⚙️' },
    ]

    const filteredNavItems = navItems.filter(item => {
        if (!item.roles) return true
        return item.roles.includes(user?.role || '')
    })

    return (
        <div className="layout">
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="logo">
                        <span className="logo-icon">📚</span>
                        <span className="logo-text">SIS</span>
                    </div>
                </div>

                <nav className="sidebar-nav">
                    {filteredNavItems.map(item => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                        >
                            <span className="nav-icon">{item.icon}</span>
                            <span className="nav-label">{item.label}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <div className="user-info">
                        <div className="user-avatar">
                            {user?.first_name?.[0]}{user?.last_name?.[0]}
                        </div>
                        <div className="user-details">
                            <span className="user-name">{user?.first_name} {user?.last_name}</span>
                            <span className="user-role">{user?.role?.replace('_', ' ')}</span>
                        </div>
                    </div>
                    <button className="logout-btn" onClick={handleLogout} title="Logout">
                        🚪
                    </button>
                </div>
            </aside>

            <main className="main-content">
                <Outlet />
            </main>
        </div>
    )
}
