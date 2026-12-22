import { useState } from 'react';
import { aiApi } from '../services/api';
import { isDemo } from '../demo/demoMode';
import { apiErrorMessage } from '../lib/errors';

const errorText = (err) => {
  if (err?.response?.status === 429) {
    const { limit = 10, retryAfterSeconds = 60 } = err.response.data || {};
    return `You've used your ${limit} AI requests for this hour. Try again in about ${Math.ceil(retryAfterSeconds / 60)} min.`;
  }
  return apiErrorMessage(err, 'AI is unavailable right now. Please try again.');
};

/** One AI answer plus one follow-up at a time. `topic` is CALCULATOR or PORTFOLIO. */
export function useAi(topic) {
  const [state, setState] = useState({ answer: '', followUp: '', remaining: null, error: '', loading: false, asking: false });
  const patch = (next) => setState(s => ({ ...s, ...next }));

  const run = async (request) => {
    patch({ loading: true, error: '', answer: '', followUp: '' });
    try {
      const { explanation, remainingRequests } = (await request()).data.data;
      patch({ loading: false, answer: explanation, remaining: remainingRequests });
    } catch (err) {
      console.error(err);
      patch({ loading: false, error: errorText(err) });
    }
  };

  const ask = async (question) => {
    const q = question.trim();
    if (!q || state.asking) return;
    patch({ asking: true, error: '', followUp: '' });
    try {
      const { explanation, remainingRequests } = (await aiApi.followup(topic, state.answer, q)).data.data;
      patch({ asking: false, followUp: explanation, remaining: remainingRequests });
    } catch (err) {
      console.error(err);
      patch({ asking: false, error: errorText(err) });
    }
  };

  return { ...state, locked: isDemo(), run, ask };
}
