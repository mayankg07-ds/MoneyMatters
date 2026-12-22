import { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import Markdown from '../Markdown';

/** The AI's answer with follow-up questions. `ai` comes from useAi(). */
export default function AiAnswer({ ai, suggestions }) {
  const [question, setQuestion] = useState('');

  const submit = (e) => {
    e.preventDefault();
    ai.ask(question);
  };

  return (
    <div aria-live="polite">
      {ai.error && <div className="form-error" role="alert">{ai.error}</div>}

      {ai.answer && (
        <div className="ai-box">
          <Markdown text={ai.answer} />

          {ai.locked ? null : (
            <>
              <div className="ai-label">Ask a follow-up</div>
              <div className="ai-suggestions">
                {suggestions.map((q) => (
                  <button type="button" key={q} className="ai-suggestion" disabled={ai.asking}
                    onClick={() => { setQuestion(q); ai.ask(q); }}>{q}</button>
                ))}
              </div>
              <form className="ai-ask" onSubmit={submit}>
                <input className="input-field" aria-label="Your question" maxLength={500} value={question}
                  onChange={(e) => setQuestion(e.target.value)} placeholder="Ask your own question..." />
                <button type="submit" className="btn btn-primary" disabled={ai.asking || !question.trim()}>
                  {ai.asking ? <Loader2 size={14} className="spin" /> : <Send size={14} />} Ask
                </button>
              </form>
            </>
          )}

          {ai.followUp && <div className="ai-box"><Markdown text={ai.followUp} /></div>}

          <p className="ai-note">
            AI can be wrong. This is general information, not financial advice.
            {ai.remaining != null && ` ${ai.remaining} AI requests left this hour.`}
          </p>
        </div>
      )}
    </div>
  );
}
