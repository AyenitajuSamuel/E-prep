import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import { generateTutorResponse, type TutorTurn } from '@/services/geminiService';
import { useAuth } from '@/contexts/AuthContext';
import { getBillingAccess, type BillingAccess } from '@/services/billingService';

type TutorMessage = TutorTurn & {
  id: string;
  pending?: boolean;
};

const suggestions = [
  'Explain quadratic equations simply',
  'How do I balance chemical equations?',
  'Give me a JAMB-style question on motion',
  'Help me remember the parts of a cell',
];

const AITutorPage = () => {
  const { user, loading: authLoading } = useAuth();
  const [billingAccess, setBillingAccess] = useState<BillingAccess | null>(null);
  const [accessLoading, setAccessLoading] = useState(true);
  const [accessError, setAccessError] = useState(false);
  const [accessRetry, setAccessRetry] = useState(0);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setAccessLoading(false);
      return;
    }

    let active = true;
    setAccessLoading(true);
    setAccessError(false);
    getBillingAccess(user.id, user.created_at)
      .then(access => { if (active) setBillingAccess(access); })
      .catch(() => { if (active) setAccessError(true); })
      .finally(() => { if (active) setAccessLoading(false); });
    return () => { active = false; };
  }, [authLoading, user?.id, user?.created_at, accessRetry]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending]);

  const sendMessage = async (value: string) => {
    const content = value.trim();
    if (!content || isSending) return;

    const userMessage: TutorMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
    };
    const pendingMessage: TutorMessage = {
      id: `tutor-${Date.now()}`,
      role: 'assistant',
      content: '',
      pending: true,
    };
    const conversation = [...messages, userMessage];
    setMessages([...conversation, pendingMessage]);
    setInput('');
    setIsSending(true);

    try {
      const response = await generateTutorResponse(conversation.map(({ role, content: turnContent }) => ({
        role,
        content: turnContent,
      })));
      setMessages(current => current.map(message => message.id === pendingMessage.id
        ? { ...message, content: response, pending: false }
        : message));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The tutor could not respond just now. Please try again.';
      setMessages(current => current.map(item => item.id === pendingMessage.id
        ? { ...item, content: message, pending: false }
        : item));
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(input);
    }
  };

  const startNewChat = () => {
    if (!isSending) setMessages([]);
  };

  if (authLoading || accessLoading) {
    return (
      <div className="ui-page">
        <main className="study-main ai-tutor-main min-h-screen">
          <div className="mx-auto max-w-[720px]">
            <section role="status" className="ui-panel rounded-2xl p-6 text-[16px] text-slate-600">
              Checking your AI Tutor access…
            </section>
          </div>
        </main>
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="ui-page">
        <main className="study-main ai-tutor-main min-h-screen">
          <div className="mx-auto max-w-[720px]">
            <section className="ui-panel rounded-2xl p-6 sm:p-8">
              <h1 className="text-[28px] font-semibold text-[#172947]">We couldn’t check your access</h1>
              <p className="mt-2 text-[16px] leading-6 text-slate-600">Try again to check whether your paid exam plan includes the AI Tutor.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => { setAccessLoading(true); setAccessRetry(value => value + 1); }}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2E69BF] px-5 text-[15px] font-bold text-white transition hover:bg-[#1E4E90]"
                >
                  Check again
                </button>
                <Link to="/subscription" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#D6E1EF] px-5 text-[15px] font-semibold text-[#172947] transition hover:bg-[#F4F7FC]">
                  View exam plans
                </Link>
              </div>
            </section>
          </div>
        </main>
      </div>
    );
  }

  if (!billingAccess?.paidActive) {
    return (
      <div className="ui-page">
        <main className="study-main ai-tutor-main min-h-screen">
          <div className="mx-auto max-w-[720px]">
            <section className="ui-panel rounded-2xl p-6 sm:p-8">
              <div className="mb-5 grid h-12 w-12 place-items-center rounded-xl bg-[#EAF2FC] text-[#2E69BF]">
                <LockOutlinedIcon aria-hidden="true" />
              </div>
              <h1 className="text-[30px] font-semibold tracking-[-.02em] text-[#172947]">Unlock the AI Tutor</h1>
              <p className="mt-2 text-[16px] leading-6 text-slate-600">AI Tutor access is included with any active paid exam plan.</p>
              {billingAccess?.trialActive && (
                <p className="mt-4 rounded-xl border border-[#D9E5F2] bg-[#F4F8FD] p-4 text-[15px] leading-6 text-slate-700">
                  Your three-day trial includes AI-generated and PDF quizzes. Choose a paid exam plan to unlock the AI Tutor and exam-specific past questions.
                </p>
              )}
              <Link to="/subscription" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2E69BF] px-5 text-[15px] font-bold text-white transition hover:bg-[#1E4E90] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7CCE8]">
                View exam plans
              </Link>
            </section>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="ui-page">
      <main className="study-main ai-tutor-main min-h-screen">
        <div className="ai-tutor-layout">
          <header className="ai-tutor-heading">
            <div>
              <h1>AI tutor</h1>
            </div>
            <button
              type="button"
              onClick={startNewChat}
              disabled={!messages.length || isSending}
              className="ai-tutor-new-chat"
            >
              <RestartAltRoundedIcon sx={{ fontSize: 18 }} /> New chat
            </button>
          </header>

          <section aria-label="AI tutor conversation" className="ai-tutor-shell">
            <div className={`ai-tutor-messages${messages.length ? ' has-conversation' : ''}`} aria-live="polite">
              {!messages.length ? (
                <div className="ai-tutor-empty">
                  <div className="ai-tutor-empty-copy">
                    <h3>What are you working on?</h3>
                    <p>Ask for an explanation, a worked example, or a practice question for your next exam.</p>
                    <h4>Try a prompt</h4>
                    <div className="ai-tutor-suggestions">
                    {suggestions.map(prompt => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="ai-tutor-suggestion"
                      >
                        {prompt}
                      </button>
                    ))}
                    </div>
                  </div>
                  <figure className="ai-tutor-art">
                    {/* Source: SketchValley AI Learning & Education Robot with Teacher (https://sketchvalley.com/illustration/ai-learning-education-robot-with-teacher/); commercial use allowed, no attribution required. */}
                    <img src="/ai-learning-robot-teacher.webp" width={900} height={640} alt="A teacher with a book and pencil beside a friendly AI learning assistant" />
                  </figure>
                </div>
              ) : (
                <div className="ai-tutor-transcript">
                  {messages.map(message => (
                    <div key={message.id} className={`ai-tutor-message-row ${message.role === 'user' ? 'is-user' : 'is-assistant'}`}>
                      <div className={`ai-tutor-message ${message.role === 'user' ? 'is-user' : 'is-assistant'}`}>
                        <p className="ai-tutor-message-label">
                          {message.role === 'user' ? 'You' : 'iWanPass tutor'}
                        </p>
                        {message.pending ? (
                          <p className="ai-tutor-message-content is-pending">Thinking through this…</p>
                        ) : (
                          <p className="ai-tutor-message-content">{message.content}</p>
                        )}
                      </div>
                    </div>
                  ))}
                  <div ref={bottomRef} />
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className="ai-tutor-composer">
              <div className="ai-tutor-composer-field">
                <label className="sr-only" htmlFor="tutor-message">Your question</label>
                <textarea
                  id="tutor-message"
                  rows={2}
                  value={input}
                  onChange={event => setInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask your tutor a question…"
                  className="ai-tutor-input"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isSending}
                  aria-label="Send question"
                  className="ai-tutor-send"
                >
                  <SendRoundedIcon sx={{ fontSize: 19 }} />
                </button>
              </div>
              <p className="ai-tutor-composer-hint">Press Enter to send · Shift + Enter for a new line</p>
            </form>
          </section>
          <p className="ai-tutor-footnote">Use the tutor to support your study; check important facts against your course materials.</p>
        </div>
      </main>
    </div>
  );
};

export default AITutorPage;
