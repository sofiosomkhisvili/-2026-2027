import { useState } from 'react';
import { CheckCircle2, MessageSquare, Send, X } from 'lucide-react';

export function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('გთხოვთ, დაწეროთ შენიშვნა ან შეტყობინება.');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  const handleReset = () => {
    setName('');
    setMessage('');
    setError('');
    setSubmitted(false);
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="შენიშვნები და იდეები"
          className="w-[calc(100vw-2rem)] sm:w-[340px] bg-[#FFFFFF] border border-[#dce8f5] rounded-2xl shadow-[0_12px_36px_rgba(24,15,72,0.18)] overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#2b167a] text-white px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-bold leading-tight">შენიშვნები და იდეები</h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="დახურვა"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4">
            {submitted ? (
              <div className="py-5 text-center space-y-3">
                <CheckCircle2
                  className="w-10 h-10 text-[#1e7898] mx-auto"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#180f48]">
                    მადლობა{name.trim() ? `, ${name.trim()}` : ''}!
                  </p>
                  <p className="text-xs text-[#595959] leading-relaxed">
                    ეს არის ნიმუში — ასე გამოჩნდება დადასტურება გაგზავნის შემდეგ.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center justify-center px-4 py-2 min-h-[38px] text-xs font-semibold text-[#2b167a] bg-[#f0f8ff] border border-[#b9d8ee] hover:bg-[#d6eaf8] rounded-lg transition-colors cursor-pointer"
                >
                  ახალი შეტყობინება
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <p className="text-xs text-[#595959] leading-relaxed">
                  ნიმუშია — შეგიძლიათ შეამოწმოთ ფორმატი. გაგზავნილი ტექსტი ჯერ არ ინახება.
                </p>

                <div>
                  <label
                    htmlFor="feedback-name"
                    className="block text-xs font-semibold text-[#180f48] mb-1"
                  >
                    სახელი (არასავალდებულო)
                  </label>
                  <input
                    id="feedback-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="მაგ. ნინო"
                    className="w-full px-3 py-2 text-sm text-[#222222] bg-[#f8fbff] border border-[#dce8f5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2b167a]/30 focus:border-[#2b167a]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="feedback-message"
                    className="block text-xs font-semibold text-[#180f48] mb-1"
                  >
                    შეტყობინება / შენიშვნა
                  </label>
                  <textarea
                    id="feedback-message"
                    rows={3}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="დაწერეთ თქვენი შენიშვნა, კითხვა ან იდეა..."
                    className="w-full px-3 py-2 text-sm text-[#222222] bg-[#f8fbff] border border-[#dce8f5] rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#2b167a]/30 focus:border-[#2b167a]"
                  />
                  {error && (
                    <p className="mt-1 text-xs font-medium text-red-600">{error}</p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#2b167a] hover:bg-[#1e0f58] rounded-lg transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>გაგზავნა</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 px-4 py-3 min-h-[46px] text-sm font-semibold text-white bg-[#2b167a] hover:bg-[#1e0f58] rounded-full shadow-[0_6px_20px_rgba(43,22,122,0.35)] border border-white/20 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2b167a]"
      >
        {open ? (
          <>
            <X className="w-4 h-4" aria-hidden="true" />
            <span>დახურვა</span>
          </>
        ) : (
          <>
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            <span>შენიშვნები</span>
          </>
        )}
      </button>
    </div>
  );
}
