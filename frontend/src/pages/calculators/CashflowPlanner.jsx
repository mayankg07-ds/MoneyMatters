import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import CalculatorPage, { CalculatorButtons, EmptyResult } from '../../components/calculators/CalculatorPage';
import SliderField from '../../components/calculators/SliderField';
import ExplainButton from '../../components/ai/ExplainButton';
import { calculatorsApi } from '../../services/api';
import { useCalculator } from '../../hooks/useCalculator';
import { MONEY_AXIS_CHART } from '../../lib/charts';
import { inr, percent } from '../../lib/format';

const DEFAULTS = {
    incomes: [
        { name: 'Salary', monthlyAmount: 80000, category: 'Fixed' },
        { name: 'Freelance', monthlyAmount: 15000, category: 'Variable' },
    ],
    expenses: [
        { name: 'Rent', monthlyAmount: 20000, category: 'Fixed' },
        { name: 'Groceries', monthlyAmount: 8000, category: 'Variable' },
        { name: 'Utilities', monthlyAmount: 3000, category: 'Fixed' },
        { name: 'Entertainment', monthlyAmount: 5000, category: 'Discretionary' },
    ],
    projectionYears: 10, expectedIncomeGrowthPercent: 8, expectedExpenseGrowthPercent: 6,
};
const total = (items) => items.reduce((s, i) => s + Number(i.monthlyAmount || 0), 0);
const isBlank = (i) => !i.name.trim() && !Number(i.monthlyAmount);

export default function CashflowPlanner() {
    const [form, setForm] = useState(DEFAULTS);
    const [missing, setMissing] = useState('');
    const { result, inputs, error, loading, runId, calculate, clear } = useCalculator(calculatorsApi.cashflow);
    const set = (field) => (value) => setForm(f => ({ ...f, [field]: value }));

    const run = () => {
        // Rows added but never filled in are ignored; half-filled ones need fixing
        const clean = (items) => items.filter(i => !isBlank(i)).map(i => ({ ...i, name: i.name.trim(), monthlyAmount: Number(i.monthlyAmount || 0) }));
        const incomes = clean(form.incomes), expenses = clean(form.expenses);
        const incomplete = [...incomes, ...expenses].some(i => !i.name || !(i.monthlyAmount > 0));
        const problem = incomplete ? 'Every row needs a name and an amount above zero.'
            : !incomes.length || !expenses.length ? 'Add at least one income and one expense.' : '';
        setMissing(problem);
        if (!problem) calculate({ ...form, incomes, expenses });
    };

    const projections = result?.projections || [];

    return (
        <CalculatorPage title="Cashflow Planner" subtitle="Project monthly cashflows and savings over time" form={
            <>
                <ItemList title="Income" items={form.incomes} onChange={set('incomes')} />
                <ItemList title="Expense" items={form.expenses} onChange={set('expenses')} />
                <SliderField label="Years to Project" value={form.projectionYears} onChange={v => set('projectionYears')(Math.round(v))} min={1} max={30} />
                <SliderField label="Income Growth" value={form.expectedIncomeGrowthPercent} onChange={set('expectedIncomeGrowthPercent')} min={0} max={30} step={0.5} suffix="%" />
                <SliderField label="Expense Growth" value={form.expectedExpenseGrowthPercent} onChange={set('expectedExpenseGrowthPercent')} min={0} max={20} step={0.5} suffix="%" />
                <CalculatorButtons label="Project Cashflow" busyLabel="Projecting..." loading={loading} error={missing || error}
                    onCalculate={run} onReset={() => { setForm(DEFAULTS); setMissing(''); clear(); }} />
            </>
        }>
            {!result ? <EmptyResult icon="📊">Add your incomes and expenses, then tap Project Cashflow</EmptyResult> : (
                <>
                    <div className={`calc-result-hero ${result.currentNetCashflow >= 0 ? '' : 'negative'}`}>
                        <div className="hero-label">Net Monthly Cashflow</div>
                        <div className="hero-value">{inr(result.currentNetCashflow)}</div>
                        <div className="hero-facts">
                            <div><small>Savings Rate</small>{percent(result.currentSavingsRate, 1)}</div>
                            <div><small>Saved in {inputs.projectionYears} years</small>{inr(result.totalSavingsOverPeriod)}</div>
                        </div>
                    </div>
                    <div className="result-row">
                        <div className="result-card"><div className="result-label">Monthly Income</div><div className="result-value">{inr(result.currentMonthlyIncome)}</div></div>
                        <div className="result-card"><div className="result-label">Monthly Expense</div><div className="result-value" style={{ color: '#DC2626' }}>{inr(result.currentMonthlyExpense)}</div></div>
                    </div>
                    <div className="card">
                        <h3 style={{ marginBottom: 16 }}>Yearly Income, Expense and Savings</h3>
                        <div className="chart-box">
                            <Bar options={MONEY_AXIS_CHART} data={{
                                labels: projections.map(p => `Y${p.year}`),
                                datasets: [
                                    { label: 'Income', data: projections.map(p => p.annualIncome), backgroundColor: '#0F172A', borderRadius: 3 },
                                    { label: 'Expense', data: projections.map(p => p.annualExpense), backgroundColor: '#DC2626', borderRadius: 3 },
                                    { label: 'Savings', data: projections.map(p => p.annualSavings), backgroundColor: '#9CA3AF', borderRadius: 3 },
                                ],
                            }} />
                        </div>
                    </div>
                    <div className="card">
                        <div className="card-header"><h3>Yearly Projection</h3></div>
                        <div className="data-table-wrapper">
                            <table className="data-table">
                                <thead><tr><th>Year</th><th>Monthly Inc.</th><th>Monthly Exp.</th><th>Net/mo</th><th>Annual Savings</th><th>Savings Rate</th></tr></thead>
                                <tbody>
                                    {projections.map(p => (
                                        <tr key={p.year}>
                                            <td>{p.year}</td>
                                            <td>{inr(p.monthlyIncome)}</td>
                                            <td>{inr(p.monthlyExpense)}</td>
                                            <td style={{ fontWeight: 600 }}>{inr(p.monthlyNetCashflow)}</td>
                                            <td style={{ fontWeight: 600 }}>{inr(p.annualSavings)}</td>
                                            <td>{percent(p.savingsRate, 1)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    <ExplainButton key={runId} type="CASHFLOW" inputs={inputs} result={{
                        ...result, incomeVsExpenseChart: undefined, savingsChart: undefined, savingsRateChart: undefined,
                    }} />
                </>
            )}
        </CalculatorPage>
    );
}

function ItemList({ title, items, onChange }) {
    const update = (idx, field, value) => onChange(items.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
    return (
        <section style={{ marginBottom: 24 }}>
            <div className="card-header" style={{ marginBottom: 12 }}>
                <h3>{title}</h3>
                <span style={{ fontWeight: 600 }}>{inr(total(items))}/mo</span>
            </div>
            {items.map((item, i) => (
                <div key={i} className="item-row with-category">
                    <input className="input-field" aria-label={`${title} name`} placeholder="Name" value={item.name} onChange={e => update(i, 'name', e.target.value)} />
                    <input className="input-field" aria-label={`${item.name || title} per month in rupees`} placeholder="₹/month" type="number" inputMode="decimal" min="0" value={item.monthlyAmount} onChange={e => update(i, 'monthlyAmount', e.target.value)} />
                    <select className="select-field" aria-label={`${item.name || title} category`} value={item.category} onChange={e => update(i, 'category', e.target.value)}>
                        <option value="Fixed">Fixed</option>
                        <option value="Variable">Variable</option>
                        <option value="Discretionary">Discretionary</option>
                    </select>
                    <button type="button" className="btn-icon" disabled={items.length <= 1} aria-label={`Remove ${item.name || title}`}
                        onClick={() => onChange(items.filter((_, n) => n !== i))}><Trash2 size={14} /></button>
                </div>
            ))}
            <button type="button" className="btn btn-secondary" style={{ width: '100%' }}
                onClick={() => onChange([...items, { name: '', monthlyAmount: '', category: 'Fixed' }])}><Plus size={14} /> Add {title}</button>
        </section>
    );
}
