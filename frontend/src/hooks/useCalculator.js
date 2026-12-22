import { useState } from 'react';
import { apiErrorMessage } from '../lib/errors';

const IDLE = { result: null, inputs: null, error: '', loading: false, runId: 0 };

/**
 * Runs a backend calculator. There is deliberately no local fallback formula: a second copy of the maths
 * hides broken requests and drifts from the server.
 *
 * `inputs` are the values the shown result was calculated with (the sliders may have moved since), and
 * `runId` changes on every run, for use as a React key.
 */
export function useCalculator(request) {
    const [state, setState] = useState(IDLE);

    const calculate = async (inputs, payload = inputs) => {
        setState(s => ({ ...s, loading: true, error: '' }));
        try {
            const res = await request(payload);
            setState(s => ({ result: res.data.data, inputs, error: '', loading: false, runId: s.runId + 1 }));
        } catch (err) {
            console.error(err);
            const error = apiErrorMessage(err, 'Could not calculate. Please try again.');
            setState(s => ({ ...IDLE, error, runId: s.runId }));
        }
    };

    return { ...state, calculate, clear: () => setState(IDLE) };
}
