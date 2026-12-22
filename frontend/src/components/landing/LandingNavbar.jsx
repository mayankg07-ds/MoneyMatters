import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useAuthNav } from './useAuthNav';
import '../../pages/Landing.css';

export default function LandingNavbar({ clerkSignInSlot }) {
    const [scrolled, setScrolled] = useState(false);
    const { goTo } = useAuthNav();

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 80);
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    return (
        <motion.nav
            className="land-nav"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                height: '68px',
                zIndex: 100,
                display: 'flex',
                alignItems: 'center',
                background: scrolled ? 'rgba(255, 255, 255, 0.88)' : 'transparent',
                backdropFilter: scrolled ? 'blur(20px)' : 'none',
                WebkitBackdropFilter: scrolled ? 'blur(20px)' : 'none',
                borderBottom: scrolled ? '1px solid rgba(var(--land-ink-rgb), 0.06)' : '1px solid transparent',
                transition: 'all 0.3s ease'
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                <button type="button"
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', background: 'none' }}
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    aria-label="MoneyMatters, back to top"
                >
                    {/* Logo ◈ symbol in var(--land-accent-green) + "MoneyMatters" */}
                    <span style={{ color: 'var(--land-accent-green)', fontSize: '24px', lineHeight: 1 }}>◈</span>
                    <span className="font-display land-nav-name" style={{ fontWeight: 700, fontSize: '20px', color: 'var(--land-text-primary)', letterSpacing: '0.5px' }}>
                        MoneyMatters
                    </span>
                </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '32px' }} className="nav-links-container">
                {[['Calculators', '#calculators'], ['Portfolio', '#portfolio'], ['How it works', '#how-it-works'], ['Markets', '/markets']].map(([link, href]) => (
                    <a
                        key={link}
                        href={href}
                        onClick={href === '/markets' ? (e) => { e.preventDefault(); goTo('/markets'); } : undefined}
                        style={{
                            fontSize: '14px',
                            color: 'var(--land-text-secondary)',
                            textDecoration: 'none',
                            transition: 'color 0.2s ease',
                            position: 'relative',
                            fontWeight: 500
                        }}
                        onMouseOver={(e) => e.target.style.color = 'var(--land-text-primary)'}
                        onMouseOut={(e) => e.target.style.color = 'var(--land-text-secondary)'}
                    >
                        {link}
                    </a>
                ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, justifyContent: 'flex-end' }}>
                {clerkSignInSlot}
            </div>
        </motion.nav>
    );
}
