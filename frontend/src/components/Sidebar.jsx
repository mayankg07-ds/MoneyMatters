import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useClerk } from '@clerk/react';
import { useAppUser, isDemo, exitDemo } from '../demo/demoMode';
import { stopDemoTour } from '../demo/demoTour';
import './Sidebar.css';
import {
    LayoutDashboard,
    PieChart,
    Calculator,
    BarChart3,
    CandlestickChart,
    ArrowLeftRight,
    Settings,
    LogOut,
    Menu,
    X,
    ChevronsLeft,
    ChevronsRight,
} from 'lucide-react';

const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/portfolio', label: 'Portfolio', icon: PieChart },
    { path: '/calculators', label: 'Calculators', icon: Calculator },
    { path: '/markets', label: 'Markets', icon: CandlestickChart },
    { path: '/analytics', label: 'Analytics', icon: BarChart3 },
    { path: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
];

export default function Sidebar({ collapsed = false, onToggleCollapse }) {
    const location = useLocation();
    const { signOut } = useClerk();
    const { user } = useAppUser();
    const navigate = useNavigate();
    const demo = isDemo();
    const [mobileOpen, setMobileOpen] = useState(false);
    const userName = user?.fullName || user?.firstName || user?.username || 'User';
    const email = user?.primaryEmailAddress?.emailAddress;
    const initials = userName.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase();

    const isActive = (path) => {
        if (path === '/calculators') return location.pathname.startsWith('/calculators');
        if (path === '/markets') return location.pathname.startsWith('/markets');
        return location.pathname === path;
    };

    const handleLogout = () => {
        if (demo) {
            stopDemoTour();
            exitDemo();
            navigate('/');
            return;
        }
        signOut({ redirectUrl: '/login' });
    };

    const closeMobile = () => setMobileOpen(false);

    return (
        <>
            {/* Mobile hamburger toggle */}
            <button type="button" className={`sidebar-toggle ${mobileOpen ? 'open' : ''}`} onClick={() => setMobileOpen(!mobileOpen)}
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileOpen}>
                {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            {/* Overlay for mobile */}
            {mobileOpen && <div className="sidebar-overlay" onClick={closeMobile}></div>}

            <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
                <div className="sidebar-brand">
                    <NavLink to="/" title="Back to home" className="sidebar-logo" onClick={closeMobile}>
                        <span className="sidebar-logo-mark">◈</span>
                        <span className="font-display sidebar-logo-text">MoneyMatters</span>
                    </NavLink>
                    <button
                        className="sidebar-collapse-btn"
                        onClick={onToggleCollapse}
                        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        aria-expanded={!collapsed}
                    >
                        {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
                    </button>
                </div>

                <nav className="sidebar-nav">
                    {navItems.map(({ path, label, icon: Icon }) => (
                        <NavLink
                            key={path}
                            to={path}
                            className={`nav-link ${isActive(path) ? 'active' : ''}`}
                            onClick={closeMobile}
                            title={collapsed ? label : undefined}
                        >
                            <Icon size={18} />
                            <span>{label}</span>
                        </NavLink>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <NavLink to="/settings" className="nav-link" onClick={closeMobile} title={collapsed ? 'Settings' : undefined}>
                        <Settings size={18} />
                        <span>Settings</span>
                    </NavLink>
                    <button className="nav-link logout-btn" onClick={handleLogout} title={collapsed ? (demo ? 'Exit Demo' : 'Logout') : undefined}>
                        <LogOut size={18} />
                        <span>{demo ? 'Exit Demo' : 'Logout'}</span>
                    </button>

                    <div className="sidebar-user" title={collapsed ? userName : undefined}>
                        <div className="user-avatar">
                            {user?.hasImage && user?.imageUrl
                                ? <img src={user.imageUrl} alt={userName} />
                                : initials}
                        </div>
                        <div className="user-info">
                            <span className="user-name">{userName}</span>
                            <span className="user-role">{demo ? 'Demo Mode' : email}</span>
                        </div>
                    </div>
                </div>
            </aside>
        </>
    );
}
