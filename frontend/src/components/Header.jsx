import { Search, Bell } from 'lucide-react';
import { useAppUser } from '../demo/demoMode';
import './Header.css';

export default function Header({ title, subtitle, actions }) {
    const { user } = useAppUser();
    const displayName = user?.fullName || user?.firstName || user?.username || 'User';
    const initials = displayName.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase();

    return (
        <header className="top-header">
            <div className="header-left">
                <h1 className="header-title">{title}</h1>
                {subtitle && <p className="header-subtitle">{subtitle}</p>}
            </div>
            <div className="header-right">
                {actions && <div className="header-actions">{actions}</div>}
                <div className="header-search">
                    <Search size={16} />
                    <input type="text" placeholder="Search assets, transactions..." />
                </div>
                <button className="notification-btn" id="notification-bell">
                    <Bell size={18} />
                    <span className="notif-dot"></span>
                </button>
                <div className="header-avatar" title={displayName}>
                    {user?.imageUrl && user?.hasImage
                        ? <img src={user.imageUrl} alt={displayName} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                        : <span>{initials}</span>}
                </div>
            </div>
        </header>
    );
}
