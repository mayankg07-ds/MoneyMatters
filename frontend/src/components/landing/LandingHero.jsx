import { motion } from 'motion/react';
import { ArrowRight, PlayCircle } from 'lucide-react';
import wolfImage from '../../assets/WolfofWallStreet.webp';
import { useNavigate } from 'react-router-dom';
import { useAuthNav } from './useAuthNav';
import { enterDemo } from '../../demo/demoMode';

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.15, delayChildren: 0.2 }
    }
};

const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] } }
};

export default function LandingHero() {
    const { goTo, isSignedIn } = useAuthNav();
    const navigate = useNavigate();
    // Demo: skip sign-in and explore a sample portfolio (see src/demo/)
    const startDemo = () => {
        enterDemo();
        navigate('/dashboard');
    };
    return (
        <section className="land-hero" style={{
            background: `
        radial-gradient(ellipse 80% 60% at 10% 50%, rgba(15, 23, 42, 0.04), transparent),
        radial-gradient(ellipse 60% 80% at 90% 20%, rgba(156, 163, 175, 0.12), transparent),
        #FFFFFF
      `,
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center'
        }}>
            <div className="landing-container land-split">

                {/* LEFT SIDE: Copy */}
                <motion.div
                    style={{ flex: '55 1 0', minWidth: 0, zIndex: 10 }}
                    variants={containerVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true }}
                >
                    <motion.div variants={itemVariants} style={{ marginBottom: '24px' }}>
                        <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '6px 16px',
                            borderRadius: '100px',
                            background: 'rgba(var(--land-ink-rgb), 0.03)',
                            border: '1px solid rgba(var(--land-ink-rgb), 0.08)',
                            fontSize: '13px',
                            color: 'var(--land-text-secondary)',
                            letterSpacing: '0.5px'
                        }}>
                            <span style={{ color: 'var(--land-accent-gold)' }}>✦</span> Smart Financial Intelligence — Built for India
                        </span>
                    </motion.div>

                    <motion.h1 variants={itemVariants} className="font-display" style={{
                        fontSize: 'clamp(40px, 11vw, 72px)',
                        lineHeight: 1.05,
                        fontWeight: 700,
                        marginBottom: '24px',
                        letterSpacing: '-1.5px'
                    }}>
                        YOUR WEALTH,<br />
                        <span className="shimmer-text">PRECISELY</span><br />
                        CALCULATED.
                    </motion.h1>

                    <motion.p variants={itemVariants} style={{
                        fontSize: '18px',
                        color: 'var(--land-text-secondary)',
                        maxWidth: '480px',
                        lineHeight: 1.7,
                        marginBottom: '40px'
                    }}>
                        India's most comprehensive financial intelligence platform.
                        SIP planners, loan analyzers, retirement models — all in one
                        place. Built for investors who mean business.
                    </motion.p>

                    <motion.div variants={itemVariants} className="land-cta-row" style={{ marginBottom: '48px' }}>
                        <button className="land-btn land-btn-primary" style={{ height: '52px', fontSize: '16px', padding: '0 32px' }} onClick={() => goTo('/calculators')}>
                            Start Calculating <ArrowRight size={18} style={{ marginLeft: '8px' }} />
                        </button>
                        {isSignedIn ? (
                            <button className="land-btn land-btn-ghost" style={{ height: '52px', fontSize: '16px', padding: '0 32px' }} onClick={() => navigate('/dashboard')}>
                                ◎ Open My Dashboard
                            </button>
                        ) : (
                            <button className="land-btn land-btn-ghost" style={{ height: '52px', fontSize: '16px', padding: '0 32px' }} onClick={startDemo}>
                                <PlayCircle size={18} style={{ marginRight: '8px' }} /> Try Live Demo
                            </button>
                        )}
                    </motion.div>

                    <motion.div variants={itemVariants} style={{
                        display: 'flex',
                        borderTop: '1px solid var(--land-border-subtle)',
                        paddingTop: '24px',
                        gap: '16px clamp(20px, 6vw, 40px)'
                    }}>
                        {[
                            { val: '9', lbl: 'Calculators' },
                            { val: '₹0', lbl: 'Cost' },
                            { val: 'NSE + BSE', lbl: 'Coverage' }
                        ].map((stat, i) => (
                            <div key={i}>
                                <div className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: 'var(--land-text-primary)', marginBottom: '4px' }}>{stat.val}</div>
                                <div style={{ fontSize: '12px', color: 'var(--land-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>{stat.lbl}</div>
                            </div>
                        ))}
                    </motion.div>
                </motion.div>

                {/* RIGHT SIDE: Painting */}
                <motion.div
                    className="land-hero-art"
                    style={{ flex: '45 1 0', minWidth: 0, position: 'relative', perspective: '1000px' }}
                    initial={{ opacity: 0, x: 40 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 1, delay: 0.4, ease: "easeOut" }}
                >
                    {/* Main Painting Container */}
                    <motion.div
                        style={{
                            borderRadius: '20px',
                            border: '1px solid #E5E7EB',
                            boxShadow: '0 40px 80px rgba(15, 23, 42, 0.18)',
                            overflow: 'hidden',
                            height: 'clamp(300px, 80vw, 520px)',
                            position: 'relative',
                            transformOrigin: 'center center'
                        }}
                        initial={{ rotate: 2 }}
                        whileHover={{ rotate: 0, scale: 1.02, transition: { duration: 0.6, ease: "easeOut" } }}
                    >
                        <img
                            src={wolfImage}
                            alt=""
                            width="800"
                            height="800"
                            decoding="async"
                            fetchPriority="high"
                            style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                objectPosition: 'center 15%',
                                filter: 'contrast(1.05) saturate(1.1)'
                            }}
                        />
                        {/* Dark gradient overlay to blend bottom */}
                        <div style={{
                            position: 'absolute', inset: 0,
                            background: 'linear-gradient(to top, rgba(15, 23, 42, 0.45), transparent 40%)'
                        }}></div>
                    </motion.div>

                    {/* Floating Card */}
                    <motion.div
                        className="land-dark land-hero-card"
                        style={{
                            position: 'absolute',
                            background: '#0F172A',
                            border: '1px solid rgba(var(--land-ink-rgb), 0.12)',
                            borderRadius: '16px',
                            padding: '16px 20px',
                            boxShadow: '0 20px 40px rgba(15, 23, 42, 0.3)',
                            zIndex: 20
                        }}
                        animate={{ y: [0, -8, 0] }}
                        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', fontSize: '13px', color: 'var(--land-text-secondary)' }}>
                            📈 Sample Portfolio
                        </div>
                        <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--land-accent-green)', letterSpacing: '-0.5px', marginBottom: '8px' }}>
                            ₹ 4,20,847 <span style={{ fontSize: '16px', background: 'rgba(var(--land-ink-rgb), 0.1)', padding: '2px 6px', borderRadius: '4px' }}>↑ +18.4%</span>
                        </div>
                        <div className="font-mono" style={{ fontSize: '11px', color: 'var(--land-text-secondary)' }}>
                            XIRR: 22.3% <span style={{ color: 'rgba(var(--land-ink-rgb), 0.2)', margin: '0 8px' }}>|</span> CAGR: 19.1%
                        </div>
                    </motion.div>

                </motion.div>
            </div>
        </section>
    );
}
