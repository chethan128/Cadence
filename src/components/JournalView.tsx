import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Paperclip,
  PenLine,
  Trash2,
  X,
} from 'lucide-react';
import type { JournalEntry, JournalMood } from '../types/tracker';
import { getMonthCalendarDays } from '../utils/trackerLogic';

interface JournalViewProps {
  entries: JournalEntry[];
  todayISO: string;
  onSaveEntry: (entry: Omit<JournalEntry, 'id' | 'ownerId'>, existingId?: string) => Promise<void>;
  onDeleteEntry: (entry: JournalEntry) => Promise<void>;
}

const PROMPTS = [
  'What moved the needle most today, and what deserves first focus tomorrow?',
  'What obstacle did I resolve or learn from today?',
  'What did I intentionally say no to today to protect deep work?',
  'What energized me most, and what drained focus?',
];

const MOODS: JournalMood[] = ['Energized', 'Focused', 'Calm', 'Tired', 'Stressed'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-slate-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function renderSafeMarkdown(text: string) {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    if (line.startsWith('## ')) {
      return (
        <h3 key={i} className="text-sm font-semibold text-slate-900 dark:text-white mt-3 mb-1">
          {renderInlineFormatting(line.slice(3))}
        </h3>
      );
    }
    if (line.startsWith('# ')) {
      return (
        <h2 key={i} className="text-base font-bold text-slate-900 dark:text-white mt-3 mb-1">
          {renderInlineFormatting(line.slice(2))}
        </h2>
      );
    }
    if (line.startsWith('> ')) {
      return (
        <blockquote
          key={i}
          className="pl-3 py-1 my-1 text-sm italic text-slate-600 dark:text-slate-300 bg-slate-100/70 dark:bg-slate-900/70 rounded-md"
        >
          {renderInlineFormatting(line.slice(2))}
        </blockquote>
      );
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      return (
        <li key={i} className="ml-4 list-disc text-sm text-slate-700 dark:text-slate-300">
          {renderInlineFormatting(line.slice(2))}
        </li>
      );
    }
    if (!line.trim()) {
      return <div key={i} className="h-2" />;
    }
    return (
      <p key={i} className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        {renderInlineFormatting(line)}
      </p>
    );
  });
}

function shiftYearMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function JournalView({
  entries,
  todayISO,
  onSaveEntry,
  onDeleteEntry,
}: JournalViewProps) {
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [calendarMonth, setCalendarMonth] = useState(todayISO.slice(0, 7));
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeEntry = useMemo(
    () => entries.find((e) => e.date === selectedDate),
    [entries, selectedDate]
  );

  const entryDateSet = useMemo(() => new Set(entries.map((e) => e.date)), [entries]);
  const calendarCells = useMemo(() => getMonthCalendarDays(calendarMonth), [calendarMonth]);

  const monthLabel = useMemo(() => {
    const [y, m] = calendarMonth.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [calendarMonth]);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [prompt, setPrompt] = useState(PROMPTS[0]);
  const [mood, setMood] = useState<JournalMood>('Focused');
  const [attachmentLabels, setAttachmentLabels] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setCalendarMonth(selectedDate.slice(0, 7));
  }, [selectedDate]);

  useEffect(() => {
    if (activeEntry) {
      setTitle(activeEntry.title);
      setContent(activeEntry.content);
      setPrompt(activeEntry.prompt || PROMPTS[0]);
      setMood(activeEntry.mood);
      setAttachmentLabels(activeEntry.attachmentLabels || []);
    } else {
      setTitle('');
      setContent('');
      setPrompt(PROMPTS[0]);
      setMood('Focused');
      setAttachmentLabels([]);
    }
    setStatusMsg('');
    setErrorMsg('');
  }, [activeEntry, selectedDate]);

  const sortedHistory = useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date)),
    [entries]
  );

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [content]);

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => (prev ? `${prev}\n${snippet}` : snippet));
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const next = `${content.slice(0, start)}${snippet}${content.slice(end)}`;
    setContent(next);
    window.setTimeout(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    }, 10);
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const labels = files.map(
      (f) => `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)`
    );
    setAttachmentLabels((prev) => [...prev, ...labels].slice(0, 5));
    e.target.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter an entry title.');
      return;
    }
    setErrorMsg('');
    await onSaveEntry(
      {
        date: selectedDate,
        title: title.trim(),
        content: content.trim(),
        prompt,
        mood,
        attachmentLabels,
      },
      activeEntry?.id
    );
    setStatusMsg(`Saved reflection for ${selectedDate}`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Calendar & Entry History */}
      <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {monthLabel}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setCalendarMonth((m) => shiftYearMonth(m, -1))}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setCalendarMonth((m) => shiftYearMonth(m, 1))}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="text-[11px] font-medium text-slate-400 py-1">
                {wd}
              </span>
            ))}
            {calendarCells.map((cell, idx) => {
              if (!cell.dateISO || !cell.dayNum) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }
              const isSelected = cell.dateISO === selectedDate;
              const hasEntry = entryDateSet.has(cell.dateISO);
              const isToday = cell.dateISO === todayISO;
              return (
                <button
                  key={cell.dateISO}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateISO!)}
                  aria-label={`Select ${cell.dateISO}${hasEntry ? ' (has entry)' : ''}`}
                  className={`h-8 rounded-lg text-xs font-mono tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white font-semibold'
                      : hasEntry
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                      : isToday
                      ? 'border border-indigo-400 text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cell.dayNum}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <label htmlFor="journal-date" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Jump to Date
          </label>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              id="journal-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || todayISO)}
              className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Journal History ({sortedHistory.length})
          </h2>
          {sortedHistory.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No journal entries saved yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
              {sortedHistory.map((entry) => {
                const selected = entry.date === selectedDate;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(entry.date)}
                      className={`w-full text-left py-2.5 px-2.5 rounded-lg transition-colors cursor-pointer ${
                        selected
                          ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {entry.date} · {entry.mood}
                      </p>
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate mt-0.5">
                        {entry.title}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Main Editor */}
      <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Daily Reflection · <span className="font-mono">{selectedDate}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
              {wordCount} words · Markdown supported
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('write')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                  mode === 'write'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>Write</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                  mode === 'preview'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </div>
            {activeEntry && (
              <button
                type="button"
                onClick={() => void onDeleteEntry(activeEntry)}
                aria-label={`Delete journal entry for ${selectedDate}`}
                className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div role="status" className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-700 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="journal-prompt" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Reflection Prompt
              </label>
              <select
                id="journal-prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {PROMPTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="journal-mood" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Energy / Mood
              </label>
              <select
                id="journal-mood"
                value={mood}
                onChange={(e) => setMood(e.target.value as JournalMood)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                {MOODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="journal-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Entry Title
            </label>
            <input
              id="journal-title"
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Summarize today in one clear headline..."
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          {mode === 'write' ? (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="journal-content" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Notes &amp; Reflections
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertSnippet('## ')}
                    className="px-2 py-1 text-[11px] font-mono text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    H2
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet('**bold**')}
                    className="px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Bold
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet('- ')}
                    className="px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    List
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet('> ')}
                    className="px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSnippet(`## ${prompt}\n- `)}
                    className="px-2 py-1 text-[11px] text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 rounded hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                  >
                    Use Prompt
                  </button>
                </div>
              </div>
              <textarea
                ref={textareaRef}
                id="journal-content"
                rows={10}
                maxLength={10000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="## Key Wins&#10;- Shipped feature milestone&#10;&#10;## Next Focus&#10;..."
                className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 font-sans leading-relaxed"
              />
            </div>
          ) : (
            <div className="min-h-[220px] p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              {content.trim() ? (
                <div className="space-y-1">{renderSafeMarkdown(content)}</div>
              ) : (
                <p className="text-xs text-slate-500">Nothing written yet to preview.</p>
              )}
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Attachments ({attachmentLabels.length}/5)
              </span>
              <label className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer">
                <Paperclip className="w-3.5 h-3.5" />
                <span>Attach File</span>
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,.md,.txt,.csv"
                  onChange={handleFileAttach}
                  className="sr-only"
                />
              </label>
            </div>
            {attachmentLabels.length > 0 && (
              <ul className="space-y-1.5">
                {attachmentLabels.map((label, index) => (
                  <li
                    key={`${label}-${index}`}
                    className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <span className="flex items-center gap-2 truncate text-slate-700 dark:text-slate-300">
                      <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachmentLabels((prev) => prev.filter((_, idx) => idx !== index))
                      }
                      aria-label={`Remove attachment ${label}`}
                      className="text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 cursor-pointer"
            >
              Save Journal Entry
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
