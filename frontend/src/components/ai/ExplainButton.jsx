import { Sparkles, Loader2 } from 'lucide-react';
import { aiApi } from '../../services/api';
import { useAi } from '../../hooks/useAi';
import AiAnswer from './AiAnswer';

const SUGGESTED_QUESTIONS = {
  SIP_STEPUP: [
    'What if I increase my SIP by ₹1,000/month?',
    'How does 6% inflation affect my real returns?',
    'Is a 12% return realistic for Indian markets?',
    'When should I start withdrawing from this SIP?',
  ],
  RETIREMENT: [
    'Will ₹2 Crore be enough to retire?',
    'What if inflation stays above 7%?',
    'Can I retire 5 years earlier?',
    'How much should I keep in equity vs debt?',
  ],
  LOAN_ANALYZE: [
    'Should I take a longer tenure to reduce EMI?',
    'How much interest do I save with prepayment?',
    'Is this a good time to take a home loan in India?',
    'Fixed vs floating rate — which is better now?',
  ],
  LOAN_COMPARE: [
    'Which option is actually cheaper overall?',
    'What processing fees should I watch out for?',
    'Is a shorter tenure worth the higher EMI?',
    'Which lender type is safer — bank or NBFC?',
  ],
  ASSET_ALLOCATION: [
    'Is my current allocation too aggressive?',
    'What are the tax costs of rebalancing?',
    'Should I use index funds for the equity portion?',
    'How often should I rebalance?',
  ],
  CASHFLOW: [
    'Is my savings rate healthy?',
    'Where is the biggest leak in my cashflow?',
    'How big should my emergency fund be?',
    'Where should I park my monthly surplus?',
  ],
  SWP: [
    'Is this withdrawal rate safe long-term?',
    'What if returns drop by 2%?',
    'SWP vs dividend plan — which is tax-efficient?',
    'Should I keep some in debt for safety?',
  ],
  FD: [
    'What is my real return after inflation and tax?',
    'Is FD better than a debt mutual fund right now?',
    'Should I ladder my FDs?',
    'When should I lock in this rate?',
  ],
  RD: [
    'Is an RD better than a SIP in a debt fund?',
    'What is my effective post-tax return?',
    'Should I use RD for short-term goals only?',
    'How does RD compare to SIP for the same goal?',
  ],
  PPF: [
    'Is PPF still worth it vs equity over 15 years?',
    'Should I invest in PPF early in the year?',
    'Can I extend PPF after 15 years?',
    'How does PPF fit with 80C planning?',
  ],
};

/** Render with a key that changes with the result, so an old explanation never sits under new numbers. */
export default function ExplainButton({ type, inputs, result }) {
  const ai = useAi('CALCULATOR');

  return (
    <div>
      <button type="button" className="btn btn-primary" disabled={ai.loading}
        onClick={() => ai.run(() => aiApi.explainCalculator(type, inputs, result))}>
        {ai.loading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
        {ai.loading ? 'Analysing, can take 30 seconds…' : 'Explain this result with AI'}
      </button>
      <AiAnswer ai={ai} suggestions={SUGGESTED_QUESTIONS[type] || []} />
    </div>
  );
}
