import { scrollToSection, useAuthNav } from './useAuthNav';

const COLUMNS = {
    Calculators: [
        ['SIP Calculator', '/calculators/sip'], ['EMI / Loan', '/calculators/loan'],
        ['Retirement Planner', '/calculators/retirement'], ['FD Calculator', '/calculators/fd'],
        ['RD Calculator', '/calculators/rd'], ['PPF Calculator', '/calculators/ppf'],
    ],
    Portfolio: [['Holdings', '/portfolio'], ['Transactions', '/transactions'], ['Analytics & XIRR', '/analytics'], ['Markets', '/markets']],
    'On this page': [['Calculators', '#calculators'], ['Portfolio', '#portfolio'], ['How it works', '#how-it-works']],
};

export default function LandingFooter() {
    const { goTo } = useAuthNav();
    const open = (e, target) => {
        e.preventDefault();
        if (target.startsWith('#')) scrollToSection(target.slice(1));
        else goTo(target);
    };

    return (
        <footer className="land-dark land-footer">
            <div className="landing-container">
                <div className="land-footer-grid">
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                            <span style={{ fontSize: '24px', lineHeight: 1 }}>◈</span>
                            <span className="font-display" style={{ fontWeight: 700, fontSize: '20px', letterSpacing: '0.5px' }}>MoneyMatters</span>
                        </div>
                        <p>Smart Financial Intelligence</p>
                    </div>
                    {Object.entries(COLUMNS).map(([title, links]) => (
                        <nav key={title} aria-label={title}>
                            <div className="land-footer-title">{title}</div>
                            {links.map(([label, target]) => (
                                <a key={label} href={target} onClick={(e) => open(e, target)}>{label}</a>
                            ))}
                        </nav>
                    ))}
                </div>
                <div className="land-footer-bar">
                    <div>© {new Date().getFullYear()} MoneyMatters</div>
                    <div>For information only. Not investment advice.</div>
                </div>
            </div>
        </footer>
    );
}
