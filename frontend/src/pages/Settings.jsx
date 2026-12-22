import { useState } from 'react';
import { useClerk } from '@clerk/react';
import { User, Shield } from 'lucide-react';
import Header from '../components/Header';
import { useAppUser, isDemo } from '../demo/demoMode';
import { useToast } from '../hooks/useToast';

export default function Settings() {
    const { user } = useAppUser();
    // Keyed so the form starts again from the saved names once the profile has loaded
    return (
        <>
            <Header title="Settings" subtitle="Manage your account" />
            <div className="page-content">
                <div className="two-col">
                    <ProfileCard key={user?.id || 'loading'} user={user} />
                    <SecurityCard />
                </div>
            </div>
        </>
    );
}

function ProfileCard({ user }) {
    const toast = useToast();
    const demo = isDemo();
    const [firstName, setFirstName] = useState(user?.firstName || '');
    const [lastName, setLastName] = useState(user?.lastName || '');
    const [saving, setSaving] = useState(false);
    const fullName = user?.fullName || user?.firstName || user?.username || 'User';
    const initials = fullName.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase();
    const email = user?.primaryEmailAddress?.emailAddress || '';
    const unchanged = firstName.trim() === (user?.firstName || '') && lastName.trim() === (user?.lastName || '');

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await user.update({ firstName: firstName.trim(), lastName: lastName.trim() });
            toast.success('Profile saved');
        } catch (err) {
            console.error(err);
            toast.error(err?.errors?.[0]?.longMessage || 'Could not save your profile. Please try again.');
        }
        setSaving(false);
    };

    return (
        <form className="card" onSubmit={save}>
            <div className="card-header"><h3><User size={18} style={{ marginRight: 8, verticalAlign: 'middle' }} />Profile</h3></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
                <div style={{ width: 64, height: 64, flexShrink: 0, borderRadius: '50%', overflow: 'hidden', background: '#0F172A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', fontWeight: 700, color: '#fff' }}>
                    {user?.hasImage ? <img src={user.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
                </div>
                <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>{fullName}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', overflowWrap: 'anywhere' }}>{email}</div>
                </div>
            </div>
            <div className="form-row">
                <div className="input-group"><label htmlFor="first-name">First name</label><input id="first-name" className="input-field" autoComplete="given-name" value={firstName} onChange={e => setFirstName(e.target.value)} disabled={demo} /></div>
                <div className="input-group"><label htmlFor="last-name">Last name</label><input id="last-name" className="input-field" autoComplete="family-name" value={lastName} onChange={e => setLastName(e.target.value)} disabled={demo} /></div>
            </div>
            {demo && <p className="form-hint">The demo profile cannot be edited. Sign up to create your own.</p>}
            <div className="btn-row">
                <button type="submit" className="btn btn-primary" disabled={demo || saving || unchanged}>{saving ? 'Saving…' : 'Save changes'}</button>
            </div>
        </form>
    );
}

function SecurityCard() {
    const clerk = useClerk();
    const demo = isDemo();
    return (
        <div className="card">
            <div className="card-header"><h3><Shield size={18} style={{ marginRight: 8, verticalAlign: 'middle' }} />Account and security</h3></div>
            <p className="form-hint">Change your email, password or photo, see signed-in devices, or delete your account.</p>
            <div className="btn-row">
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} disabled={demo} onClick={() => clerk.openUserProfile()}>Manage account</button>
            </div>
            {demo && <p className="form-hint" style={{ marginTop: 12 }}>Available once you sign up.</p>}
        </div>
    );
}
