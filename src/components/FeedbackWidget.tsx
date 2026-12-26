import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Inbox,
  LogOut,
  MessageSquare,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';

const MAX_AUTHOR_NAME = 80;
const MAX_MESSAGE = 2000;
const MAX_PAGE_URL = 300;
const FEEDBACK_COLLECTION = 'feedback';

interface FeedbackRecord {
  id: string;
  authorName: string;
  message: string;
  pageUrl: string;
  status: 'new' | 'read';
  createdAt: Timestamp | null;
}

function generateFeedbackId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `fb-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

function getSafeCurrentPageUrl(): string {
  const raw = `${window.location.pathname || '/'}${window.location.search || ''}`;
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  return normalized.slice(0, MAX_PAGE_URL);
}

function formatFeedbackDate(ts: Timestamp | null): string {
  if (!ts) return '';
  try {
    return ts.toDate().toLocaleString('ka-GE', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'form' | 'inbox'>('form');

  // Form state
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Auth & admin inbox state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [items, setItems] = useState<FeedbackRecord[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState('');

  const isAdminUser =
    Boolean(user) &&
    user?.emailVerified === true &&
    user?.email?.toLowerCase() === ADMIN_EMAIL;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadInbox = async () => {
    setLoadingInbox(true);
    setInboxError('');
    try {
      const q = query(
        collection(db, FEEDBACK_COLLECTION),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      const records: FeedbackRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          authorName: typeof data.authorName === 'string' ? data.authorName : '',
          message: typeof data.message === 'string' ? data.message : '',
          pageUrl: typeof data.pageUrl === 'string' ? data.pageUrl : './',
          status: data.status === 'read' ? 'read' : 'new',
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
        };
      });
      setItems(records);
    } catch (err) {
      setInboxError('შეტყობინებების ჩატვირთვა ვერ მოხერხდა.');
      try {
        handleFirestoreError(err, OperationType.LIST, FEEDBACK_COLLECTION);
      } catch {
        // Error logged with structured context
      }
    } finally {
      setLoadingInbox(false);
    }
  };

  useEffect(() => {
    if (open && view === 'inbox' && authReady && isAdminUser) {
      void loadInbox();
    }
  }, [open, view, authReady, isAdminUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().slice(0, MAX_AUTHOR_NAME);
    const cleanMessage = message.trim();

    if (!cleanMessage) {
      setError('გთხოვთ, დაწეროთ შენიშვნა ან შეტყობინება.');
      return;
    }
    if (cleanMessage.length > MAX_MESSAGE) {
      setError(`შეტყობინება არ უნდა აღემატებოდეს ${MAX_MESSAGE} სიმბოლოს.`);
      return;
    }

    setError('');
    setSubmitting(true);
    const feedbackId = generateFeedbackId();
    const docPath = `${FEEDBACK_COLLECTION}/${feedbackId}`;

    try {
      await setDoc(doc(db, FEEDBACK_COLLECTION, feedbackId), {
        authorName: cleanName,
        message: cleanMessage,
        pageUrl: getSafeCurrentPageUrl(),
        status: 'new',
        createdAt: serverTimestamp(),
      });
      setSubmitted(true);
    } catch (err) {
      const errText = err instanceof Error ? err.message : '';
      if (errText.includes('Quota exceeded')) {
        setError('დღიური ლიმიტი ამოიწურა. გთხოვთ სცადოთ ხვალ.');
      } else {
        setError('გაგზავნა ვერ მოხერხდა. გთხოვთ სცადოთ თავიდან.');
      }
      try {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      } catch {
        // Error logged with structured context
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkRead = async (record: FeedbackRecord) => {
    if (record.status === 'read') return;
    const docPath = `${FEEDBACK_COLLECTION}/${record.id}`;
    try {
      await updateDoc(doc(db, FEEDBACK_COLLECTION, record.id), { status: 'read' });
      setItems((prev) =>
        prev.map((item) =>
          item.id === record.id ? { ...item, status: 'read' } : item
        )
      );
    } catch (err) {
      setInboxError('სტატუსის განახლება ვერ მოხერხდა.');
      try {
        handleFirestoreError(err, OperationType.UPDATE, docPath);
      } catch {
        // Error logged with structured context
      }
    }
  };

  const handleDelete = async (id: string) => {
    const docPath = `${FEEDBACK_COLLECTION}/${id}`;
    try {
      await deleteDoc(doc(db, FEEDBACK_COLLECTION, id));
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setInboxError('წაშლა ვერ მოხერხდა.');
      try {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      } catch {
        // Error logged with structured context
      }
    }
  };

  const handleAdminSignIn = async () => {
    setInboxError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setInboxError('ავტორიზაცია ვერ მოხერხდა.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setItems([]);
      setView('form');
    } catch {
      // Ignore transient sign-out error
    }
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
          className="w-[calc(100vw-2rem)] sm:w-[360px] max-h-[78vh] flex flex-col bg-[#FFFFFF] border border-[#dce8f5] rounded-2xl shadow-[0_12px_36px_rgba(24,15,72,0.18)] overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#2b167a] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              {view === 'inbox' ? (
                <Inbox className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <h2 className="text-sm font-bold leading-tight">
                {view === 'inbox' ? 'შემოსული შეტყობინებები' : 'შენიშვნები და იდეები'}
              </h2>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setView((prev) => (prev === 'form' ? 'inbox' : 'form'))}
                title={view === 'form' ? 'შემოსული შეტყობინებები' : 'უკან ფორმაზე'}
                className="px-2 py-1 text-[11px] font-semibold rounded-lg text-white/90 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                {view === 'form' ? 'შემოსული' : 'ფორმა'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="დახურვა"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-4 overflow-y-auto flex-1">
            {view === 'inbox' ? (
              <div className="space-y-3">
                {!authReady ? (
                  <p className="text-xs text-[#595959] text-center py-6">იტვირთება...</p>
                ) : !user ? (
                  <div className="py-5 text-center space-y-3">
                    <p className="text-xs text-[#595959] leading-relaxed">
                      შემოსული შენიშვნების სანახავად შედით ადმინისტრატორის Google ანგარიშით.
                    </p>
                    <button
                      type="button"
                      onClick={handleAdminSignIn}
                      className="inline-flex items-center justify-center px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#2b167a] hover:bg-[#1e0f58] rounded-lg transition-colors cursor-pointer"
                    >
                      Google-ით შესვლა
                    </button>
                    {inboxError && (
                      <p className="text-xs text-red-600">{inboxError}</p>
                    )}
                  </div>
                ) : !isAdminUser ? (
                  <div className="py-5 text-center space-y-3">
                    <p className="text-xs text-[#595959] leading-relaxed">
                      წვდომა მხოლოდ კლუბის ადმინისტრატორისთვისაა.
                    </p>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#2b167a] bg-[#f0f8ff] border border-[#b9d8ee] hover:bg-[#d6eaf8] rounded-lg cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>გამოსვლა</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#e8f0f8]">
                      <span className="text-[11px] text-[#595959] truncate">
                        {user.email}
                      </span>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2b167a] hover:underline shrink-0 cursor-pointer"
                      >
                        <LogOut className="w-3 h-3" aria-hidden="true" />
                        <span>გამოსვლა</span>
                      </button>
                    </div>

                    {inboxError && (
                      <p className="text-xs text-red-600">{inboxError}</p>
                    )}

                    {loadingInbox ? (
                      <p className="text-xs text-[#595959] text-center py-6">
                        შეტყობინებები იტვირთება...
                      </p>
                    ) : items.length === 0 ? (
                      <p className="text-xs text-[#595959] text-center py-6">
                        ჯერ შეტყობინებები არ არის.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {items.map((item) => (
                          <div
                            key={item.id}
                            className={`rounded-xl border p-3 space-y-2 ${
                              item.status === 'new'
                                ? 'bg-[#f0f8ff] border-[#3399bb]/50'
                                : 'bg-[#FFFFFF] border-[#dce8f5]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#180f48] truncate">
                                {item.authorName || 'ანონიმური'}
                              </span>
                              <span className="text-[11px] text-[#595959] shrink-0">
                                {formatFeedbackDate(item.createdAt)}
                              </span>
                            </div>

                            <p className="text-xs sm:text-[13px] text-[#222222] leading-relaxed whitespace-pre-wrap break-words">
                              {item.message}
                            </p>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <span className="text-[10px] text-[#64748B] truncate max-w-[160px]">
                                {item.pageUrl}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {item.status === 'new' && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkRead(item)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#1e7898] bg-[#FFFFFF] border border-[#b9d8ee] hover:bg-[#d6eaf8] rounded-md cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" aria-hidden="true" />
                                    <span>წაკითხულია</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDelete(item.id)}
                                  aria-label="წაშლა"
                                  className="inline-flex items-center justify-center w-7 h-7 text-[#64748B] hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : submitted ? (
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
                    თქვენი შეტყობინება წარმატებით გაიგზავნა.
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
                    maxLength={MAX_AUTHOR_NAME}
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
                    maxLength={MAX_MESSAGE}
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
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#2b167a] hover:bg-[#1e0f58] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'იგზავნება...' : 'გაგზავნა'}</span>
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
        className="inline-flex items-center gap-2 px-4 py-3 min-h-[46px] text-sm font-bold text-[#180f48] bg-[#facc15] hover:bg-[#eab308] rounded-full shadow-[0_6px_20px_rgba(24,15,72,0.3)] border border-[#180f48]/20 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2b167a]"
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
