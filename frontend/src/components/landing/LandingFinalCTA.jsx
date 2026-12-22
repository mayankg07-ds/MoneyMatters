import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useAuthNav } from './useAuthNav';

export default function LandingFinalCTA() {
    const { goTo, isSignedIn } = useAuthNav();
    return (
        <section style={{
            padding: 'var(--section-pad-lg)',
            background: 'radial-gradient(ellipse 60% 100% at 50% 50%, rgba(var(--land-ink-rgb), 0.08), transparent)',
            textAlign: 'center'
        }}>
            <div className="landing-container">
                <motion.h2
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="font-display"
                    style={{ fontSize: 'clamp(32px, 8.5vw, 56px)', fontWeight: 700, lineHeight: 1.1, marginBottom: '24px', letterSpacing: '-1px' }}
                >
                    Your Portfolio Isn't<br />
                    <span style={{ color: 'var(--land-accent-gold)' }}>Going to Track Itself.</span>
                </motion.h2>

                <motion.p
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.1 }}
                    style={{ color: 'var(--land-text-secondary)', fontSize: 'clamp(16px, 4.5vw, 20px)', maxWidth: '600px', margin: '0 auto 48px auto', lineHeight: 1.6 }}
                >
                    Track your holdings, measure real returns with XIRR, and plan every rupee with free calculators built for Indian investors.
                </motion.p>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.2 }}
                    className="land-cta-row"
                    style={{ justifyContent: 'center', marginBottom: '40px' }}
                >
                    {!isSignedIn && (
                        <button
                            className="land-btn land-btn-primary"
                            style={{ height: '56px', fontSize: '18px', padding: '0 40px' }}
                            onClick={() => goTo('/dashboard', { signUp: true })}
                        >
                            Create Free Account <ArrowRight size={20} style={{ marginLeft: '8px' }} />
                        </button>
                    )}
                    <button
                        className={`land-btn ${isSignedIn ? 'land-btn-primary' : 'land-btn-ghost'}`}
                        style={{ height: '56px', fontSize: '18px', padding: '0 40px' }}
                        onClick={() => goTo('/calculators')}
                    >
                        Explore Calculators
                    </button>
                </motion.div>

                {!isSignedIn && <motion.div
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.4 }}
                    style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px', justifyContent: 'center', color: 'var(--land-text-muted)', fontSize: '14px' }}
                >
                    <span>✦ No credit card required</span>
                    <span>✦ Free forever</span>
                    <span>✦ 60-second setup</span>
                </motion.div>}
            </div>
        </section>
    );
}
