import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, TrendingUp, Building2, PiggyBank, Landmark, DollarSign, ArrowRight, Banknote, Coins, ShieldCheck } from 'lucide-react';
import Header from '../components/Header';

const calculators = [
    { id: 'sip', title: 'SIP Step-up Calculator', desc: 'Calculate SIP returns with annual step-up in monthly investment amount.', icon: TrendingUp, color: '#0F172A', bg: 'rgba(15, 23, 42,0.12)', cat: 'Investment', link: '/calculators/sip' },
    { id: 'retirement', title: 'Retirement Planner', desc: 'Plan your retirement corpus based on expenses, inflation & expected returns.', icon: PiggyBank, color: '#4B5563', bg: 'rgba(75, 85, 99,0.12)', cat: 'Retirement', link: '/calculators/retirement' },
    { id: 'loan', title: 'Loan EMI Analyzer', desc: 'Calculate EMIs, total interest and view amortization schedule.', icon: Building2, color: '#9CA3AF', bg: 'rgba(156, 163, 175,0.12)', cat: 'Loans', link: '/calculators/loan' },
    { id: 'asset', title: 'Asset Allocation', desc: 'Rebalance your portfolio across equity, debt & gold.', icon: DollarSign, color: '#6B7280', bg: 'rgba(107, 114, 128,0.12)', cat: 'Investment', link: '/calculators/asset-allocation' },
    { id: 'cashflow', title: 'Cashflow Planner', desc: 'Project monthly cashflows and savings over time.', icon: Landmark, color: '#374151', bg: 'rgba(55, 65, 81,0.12)', cat: 'Budgeting', link: '/calculators/cashflow' },
    { id: 'swp', title: 'SWP Calculator', desc: 'Calculate systematic withdrawal plan for regular income from investments.', icon: Calculator, color: '#DC2626', bg: 'rgba(220, 38, 38,0.12)', cat: 'Retirement', link: '/calculators/swp' },
    { id: 'fd', title: 'FD Calculator', desc: 'Calculate Fixed Deposit maturity with compounding interest.', icon: Banknote, color: '#DC2626', bg: 'rgba(220, 38, 38,0.12)', cat: 'Savings', link: '/calculators/fd' },
    { id: 'rd', title: 'RD Calculator', desc: 'Calculate Recurring Deposit maturity with monthly deposits.', icon: Coins, color: '#0F172A', bg: 'rgba(15, 23, 42,0.12)', cat: 'Savings', link: '/calculators/rd' },
    { id: 'ppf', title: 'PPF Calculator', desc: 'Public Provident Fund calculator with tax-free returns.', icon: ShieldCheck, color: '#6B7280', bg: 'rgba(107, 114, 128,0.12)', cat: 'Tax', link: '/calculators/ppf' },
];

const categories = ['All', 'Investment', 'Retirement', 'Loans', 'Budgeting', 'Tax', 'Savings'];

export default function Calculators() {
    const [activeCat, setActiveCat] = useState('All');
    const filtered = activeCat === 'All' ? calculators : calculators.filter(c => c.cat === activeCat);

    return (
        <>
            <Header title="Financial Calculators" subtitle="Powerful tools to plan, analyze and optimize your finances" />
            <div className="page-content">
                <div className="pill-group">
                    {categories.map(c => (
                        <button type="button" key={c} aria-pressed={activeCat === c} className={`pill ${activeCat === c ? 'active' : ''}`} onClick={() => setActiveCat(c)}>{c}</button>
                    ))}
                </div>

                <div className="calc-grid">
                    {filtered.map(calc => (
                        <Link to={calc.link} key={calc.id} style={{ textDecoration: 'none' }}>
                            <div className="calc-card">
                                <div className="calc-icon" style={{ background: calc.bg, color: calc.color }}>
                                    <calc.icon size={22} />
                                </div>
                                <h3>{calc.title}</h3>
                                <p>{calc.desc}</p>
                                <div className="calc-footer">
                                    <span className="calc-category">{calc.cat}</span>
                                    <span className="calc-link">Calculate <ArrowRight size={14} /></span>
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>

                <div className="promo-banner">
                    <div>
                        <h3>Want the numbers explained?</h3>
                        <p>Every result has an “Explain with AI” button, and AI can review your whole portfolio too.</p>
                    </div>
                    <Link to="/portfolio#ai-analysis" className="btn">Analyse my portfolio</Link>
                </div>
            </div>
        </>
    );
}
