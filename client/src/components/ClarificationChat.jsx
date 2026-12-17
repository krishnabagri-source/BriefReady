import { useState } from 'react';
import { BotMessageSquare, Check, Clock, Send, Sparkles } from 'lucide-react';
import './ClarificationChat.css';

const STARTER_PROMPTS = [
  'Explain unclear items and hidden risks',
  'What should I ask the client next?',
  'Suggest missing details to confirm',
];

export function ClarificationChat({
  brief,
  onSendMessage,
  onApplyProposedUpdate,
}) {
  const [messages, setMessages] = useState(() => [
    {
      id: 'chat-welcome',
      role: 'assistant',
      text: `Hi! I'm your BriefReady Clarification Assistant for "${brief.title}". Ask me to explain ambiguities, suggest follow-up questions, or paste a client reply and I'll stage updates for your approval—nothing is ever auto-confirmed.`,
      suggestedDetailsToConfirm: (brief.analysis?.clarificationQuestions || [])
        .filter((q) => q.status !== 'answered')
        .slice(0, 3)
        .map((q) => q.text),
      proposedUpdates: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resolvedIds, setResolvedIds] = useState(() => new Set());
  const [isApplying, setIsApplying] = useState(false);

  const submitMessage = async (rawMessage) => {
    const trimmed = (rawMessage ?? input).trim();
    if (!trimmed || isSending) return;
    if (trimmed.length > 1000) {
      setErrorMsg('Message cannot exceed 1,000 characters.');
      return;
    }

    setErrorMsg('');
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg]
      .filter((m) => m.id !== 'chat-welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    if (rawMessage === undefined) setInput('');
    setIsSending(true);

    try {
      const res = await onSendMessage(trimmed, nextHistory.slice(0, -1));
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          followUpQuestion: res.followUpQuestion || null,
          suggestedDetailsToConfirm: res.suggestedDetailsToConfirm || [],
          proposedUpdates: res.proposedUpdates || [],
          isDemo: Boolean(res.isDemo),
        },
      ]);
    } catch (err) {
      setErrorMsg(err.message || 'Could not reach the clarification assistant.');
    } finally {
      setIsSending(false);
    }
  };

  const handleApproveUpdate = async (msgId, update) => {
    if (isApplying) return;
    const key = `${msgId}:${update.questionId}`;
    setIsApplying(true);
    try {
      await onApplyProposedUpdate(update);
      setResolvedIds((prev) => new Set(prev).add(key));
    } finally {
      setIsApplying(false);
    }
  };

  const handleKeepPending = (msgId, update) => {
    const key = `${msgId}:${update.questionId}:dismissed`;
    setResolvedIds((prev) => new Set(prev).add(key));
  };

  return (
    <section className="card chat-panel" aria-label="AI Clarification Assistant">
      <div className="chat-panel__head">
        <div className="chat-panel__title-row">
          <BotMessageSquare size={19} color="var(--gold-700)" aria-hidden="true" />
          <div>
            <h2 className="chat-panel__title">AI Clarification Assistant</h2>
            <p className="chat-panel__sub">
              Discuss unclear requirements or paste client replies. Updates require your approval; unanswered items remain Pending.
            </p>
          </div>
        </div>
      </div>

      <div className="chat-starters" role="group" aria-label="Suggested chat prompts">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="q-chip"
            disabled={isSending}
            onClick={() => submitMessage(prompt)}
          >
            <Sparkles size={13} aria-hidden="true" />
            <span>{prompt}</span>
          </button>
        ))}
      </div>

      <div className="chat-messages" aria-live="polite">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`chat-bubble ${
              msg.role === 'user' ? 'chat-bubble--user' : 'chat-bubble--assistant'
            }`}
          >
            <div className="chat-bubble__role">
              {msg.role === 'user' ? 'You' : 'BriefReady Assistant'}
              {msg.isDemo && (
                <span className="chat-bubble__demo-tag">Demo assistant</span>
              )}
            </div>
            <p className="chat-bubble__text">{msg.text}</p>

            {msg.followUpQuestion && (
              <div className="chat-followup">
                <strong>Next Pending Question:</strong> {msg.followUpQuestion}
              </div>
            )}

            {Array.isArray(msg.suggestedDetailsToConfirm) &&
              msg.suggestedDetailsToConfirm.length > 0 && (
                <div className="chat-suggestions">
                  <span className="chat-suggestions__label">Details to confirm:</span>
                  <div className="chat-suggestions__list">
                    {msg.suggestedDetailsToConfirm.map((detail) => (
                      <button
                        key={detail}
                        type="button"
                        className="chat-suggestion-chip"
                        disabled={isSending}
                        onClick={() => setInput(detail)}
                      >
                        {detail}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {Array.isArray(msg.proposedUpdates) && msg.proposedUpdates.length > 0 && (
              <div className="chat-proposals">
                {msg.proposedUpdates.map((update) => {
                  const appliedKey = `${msg.id}:${update.questionId}`;
                  const dismissedKey = `${msg.id}:${update.questionId}:dismissed`;
                  const isApplied = resolvedIds.has(appliedKey);
                  const isDismissed = resolvedIds.has(dismissedKey);

                  return (
                    <div key={appliedKey} className="chat-proposal-card">
                      <div className="chat-proposal-card__q">{update.questionText}</div>
                      <div className="chat-proposal-card__a">
                        <strong>Proposed answer:</strong> {update.proposedAnswer}
                      </div>
                      {update.rationale && (
                        <div className="chat-proposal-card__why">{update.rationale}</div>
                      )}
                      <div className="chat-proposal-card__actions">
                        {isApplied ? (
                          <span className="status-badge status-badge--confirmed">
                            <Check size={13} /> Applied to Brief
                          </span>
                        ) : isDismissed ? (
                          <span className="status-badge status-badge--pending">
                            <Clock size={13} /> Kept Pending
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isApplying}
                              onClick={() => handleApproveUpdate(msg.id, update)}
                            >
                              <Check size={14} /> Approve &amp; Apply to Brief
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={isApplying}
                              onClick={() => handleKeepPending(msg.id, update)}
                            >
                              <Clock size={14} /> Keep Pending
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      {errorMsg && (
        <div className="chat-error" role="alert">
          {errorMsg}
        </div>
      )}

      <form
        className="chat-input-form"
        onSubmit={(e) => {
          e.preventDefault();
          submitMessage();
        }}
      >
        <label htmlFor="clarification-chat-input" className="sr-only">
          Message the clarification assistant
        </label>
        <input
          id="clarification-chat-input"
          type="text"
          className="q-custom-input"
          placeholder="Ask about unclear items or type a client answer (e.g. Use Stripe for payments)..."
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            if (errorMsg) setErrorMsg('');
          }}
          maxLength={1050}
          disabled={isSending}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={isSending || !input.trim()}
        >
          <Send size={15} aria-hidden="true" />
          <span>{isSending ? 'Thinking…' : 'Send'}</span>
        </button>
      </form>
    </section>
  );
}
