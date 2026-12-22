import { useState } from 'react';
import { Sparkles, Loader2, ChevronDown, ChevronUp } from 'lucide-react';
import { aiApi } from '../../services/api';
import { useAi } from '../../hooks/useAi';
import AiAnswer from './AiAnswer';

const SUGGESTED_QUESTIONS = [
  'Which stock should I consider selling first?',
  'Is my portfolio too concentrated in one sector?',
  'Am I beating Nifty50 returns?',
  'Which stock has the best growth potential?',
  'Should I add more stocks or switch to index funds?',
  'What is the biggest risk in my portfolio right now?',
  'Which stocks are trading below their 200-day average?',
  'Do I have enough dividend-paying stocks?',
];

export default function PortfolioAnalyser() {
  const [open, setOpen] = useState(true);
  const ai = useAi('PORTFOLIO');

  return (
    <div className="card" id="ai-analysis">
      <button type="button" className="ai-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Sparkles size={20} />
        <span>
          <strong>AI Portfolio Analysis</strong>
          <small>Fundamentals, risks and ideas for your holdings</small>
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {open && (
        <>
          <button type="button" className="btn btn-primary" style={{ marginTop: 16 }} disabled={ai.loading}
            onClick={() => ai.run(() => aiApi.analysePortfolio())}>
            {ai.loading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
            {ai.loading ? 'Analysing, can take 30 seconds…' : ai.answer ? 'Analyse again' : 'Analyse my portfolio'}
          </button>
          <AiAnswer ai={ai} suggestions={SUGGESTED_QUESTIONS} />
        </>
      )}
    </div>
  );
}
