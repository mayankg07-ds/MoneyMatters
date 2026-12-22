import { Link } from 'react-router-dom';
import { useAppUser } from '../demo/demoMode';
import StockSearch from './markets/StockSearch';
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
            {actions && <div className="header-actions">{actions}</div>}
            <div className="header-tools">
                <StockSearch />
                <Link to="/settings" className="header-avatar" title={`${displayName}: settings`} aria-label="Open settings">
                    {user?.imageUrl && user?.hasImage
                        ? <img src={user.imageUrl} alt="" />
                        : <span>{initials}</span>}
                </Link>
            </div>
        </header>
    );
}
