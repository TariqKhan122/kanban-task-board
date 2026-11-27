import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Check,
  Columns2,
  Eye,
  FolderInput,
  Loader2,
  PenLine,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-react';
import { useNotesActions } from '../../context/NotesContext';
import type { Folder, Note } from '../../types/notes';

interface NoteEditorProps {
  note: Note;
  folders: Folder[];
  isSaving: boolean;
}

type EditorMode = 'write' | 'split' | 'preview';

/**
 * Safe inline markdown tokenizer producing React elements without dangerouslySetInnerHTML.
 */
function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-zinc-100">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={`c-${keyIdx++}`}
          className="rounded border border-zinc-800 bg-zinc-900 px-1 py-0.5 font-mono text-[12px] text-indigo-300"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={`i-${keyIdx++}`} className="italic text-zinc-200">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const label = linkMatch[1] ?? '';
        const href = linkMatch[2] ?? '#';
        const isSafeUrl =
          href.startsWith('https://') ||
          href.startsWith('http://') ||
          href.startsWith('#');
        tokens.push(
          isSafeUrl ? (
            <a
              key={`a-${keyIdx++}`}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-indigo-400 underline decoration-indigo-500/40 underline-offset-2 hover:text-indigo-300"
            >
              {label}
            </a>
          ) : (
            label
          ),
        );
      }
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

function MarkdownPreview({ content }: { content: string }) {
  const blocks = useMemo(() => {
    const lines = content.split('\n');
    const nodes: ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i] ?? '';

      // Fenced code blocks
      if (line.trimStart().startsWith('```')) {
        const lang = line.trim().slice(3).trim();
        const codeLines: string[] = [];
        i += 1;
        while (i < lines.length && !(lines[i] ?? '').trimStart().startsWith('```')) {
          codeLines.push(lines[i] ?? '');
          i += 1;
        }
        nodes.push(
          <div key={`code-${i}`} className="my-3 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/90">
            {lang && (
              <div className="border-b border-zinc-800 px-3 py-1 font-mono text-[10px] text-zinc-500 uppercase">
                {lang}
              </div>
            )}
            <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-zinc-200">
              <code>{codeLines.join('\n')}</code>
            </pre>
          </div>,
        );
        i += 1;
        continue;
      }

      if (line.startsWith('### ')) {
        nodes.push(
          <h3 key={`h3-${i}`} className="mt-4 mb-1.5 text-sm font-semibold text-zinc-100">
            {renderInlineMarkdown(line.slice(4))}
          </h3>,
        );
        i += 1;
        continue;
      }

      if (line.startsWith('## ')) {
        nodes.push(
          <h2 key={`h2-${i}`} className="mt-5 mb-2 text-base font-semibold tracking-tight text-zinc-100">
            {renderInlineMarkdown(line.slice(3))}
          </h2>,
        );
        i += 1;
        continue;
      }

      if (line.startsWith('# ')) {
        nodes.push(
          <h1 key={`h1-${i}`} className="mt-2 mb-3 text-xl font-bold tracking-tight text-zinc-50">
            {renderInlineMarkdown(line.slice(2))}
          </h1>,
        );
        i += 1;
        continue;
      }

      if (line.startsWith('> ')) {
        nodes.push(
          <blockquote
            key={`bq-${i}`}
            className="my-2.5 border-l-2 border-indigo-500/60 bg-indigo-500/5 py-1.5 pr-3 pl-3.5 text-xs leading-relaxed text-zinc-300 italic"
          >
            {renderInlineMarkdown(line.slice(2))}
          </blockquote>,
        );
        i += 1;
        continue;
      }

      // Checklist item
      const checkMatch = /^-\s+\[([ xX])\]\s+(.*)$/.exec(line);
      if (checkMatch) {
        const checked = (checkMatch[1] ?? '').toLowerCase() === 'x';
        const label = checkMatch[2] ?? '';
        nodes.push(
          <div key={`chk-${i}`} className="my-1 flex items-start gap-2 text-xs text-zinc-300">
            <span
              className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                checked
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-zinc-700 bg-zinc-900'
              }`}
            >
              {checked && <Check className="h-2.5 w-2.5" />}
            </span>
            <span className={checked ? 'text-zinc-500 line-through' : ''}>
              {renderInlineMarkdown(label)}
            </span>
          </div>,
        );
        i += 1;
        continue;
      }

      if (line.startsWith('- ') || line.startsWith('* ')) {
        nodes.push(
          <li key={`ul-${i}`} className="my-1 ml-4 list-disc text-xs leading-relaxed text-zinc-300">
            {renderInlineMarkdown(line.slice(2))}
          </li>,
        );
        i += 1;
        continue;
      }

      const olMatch = /^\d+\.\s+(.*)$/.exec(line);
      if (olMatch) {
        nodes.push(
          <li key={`ol-${i}`} className="my-1 ml-4 list-decimal text-xs leading-relaxed text-zinc-300">
            {renderInlineMarkdown(olMatch[1] ?? '')}
          </li>,
        );
        i += 1;
        continue;
      }

      if (!line.trim()) {
        nodes.push(<div key={`sp-${i}`} className="h-2" />);
        i += 1;
        continue;
      }

      nodes.push(
        <p key={`p-${i}`} className="my-1.5 text-xs leading-relaxed text-zinc-300">
          {renderInlineMarkdown(line)}
        </p>,
      );
      i += 1;
    }

    return nodes;
  }, [content]);

  if (!content.trim()) {
    return (
      <p className="text-xs text-zinc-600 italic">
        Nothing to preview yet. Switch to Write or Split mode to compose Markdown.
      </p>
    );
  }

  return <div className="prose-invert max-w-none">{blocks}</div>;
}

/**
 * Architectural Note (Resetting State with `key` + Colocated Drafts):
 * Mounted in NotesWorkspace with `<NoteEditor key={activeNote.id} note={activeNote} />`.
 * Switching notes remounts this component so `draftTitle`, `draftContent`, and
 * `hasPendingDebounce` reset cleanly without `useEffect` prop synchronization.
 */
export function NoteEditor({ note, folders, isSaving }: NoteEditorProps) {
  const { updateNote, togglePinNote, deleteNote } = useNotesActions();

  const [draftTitle, setDraftTitle] = useState(note.title);
  const [draftContent, setDraftContent] = useState(note.content);
  const [mode, setMode] = useState<EditorMode>('split');
  const [hasPendingDebounce, setHasPendingDebounce] = useState(false);

  const debounceTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const persistDraft = useCallback(
    async (nextTitle: string, nextContent: string) => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      setHasPendingDebounce(false);

      const ok = await updateNote(note.id, {
        title: nextTitle,
        content: nextContent,
      });

      // If simulated API failed and rolled back, reset open draft to committed snapshot
      if (!ok && isMountedRef.current) {
        setDraftTitle(note.title);
        setDraftContent(note.content);
      }
    },
    [note.id, note.title, note.content, updateNote],
  );

  const scheduleAutoSave = useCallback(
    (nextTitle: string, nextContent: string) => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      setHasPendingDebounce(true);
      debounceTimerRef.current = window.setTimeout(() => {
        void persistDraft(nextTitle, nextContent);
      }, 650);
    },
    [persistDraft],
  );

  const handleTitleChange = (value: string) => {
    setDraftTitle(value);
    scheduleAutoSave(value, draftContent);
  };

  const handleContentChange = (value: string) => {
    setDraftContent(value);
    scheduleAutoSave(draftTitle, value);
  };

  // Derived metrics computed purely during render
  const { wordCount, charCount, readingMinutes } = useMemo(() => {
    const trimmed = draftContent.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    return {
      wordCount: words,
      charCount: draftContent.length,
      readingMinutes: Math.max(1, Math.ceil(words / 200)),
    };
  }, [draftContent]);

  const isDirty = draftTitle !== note.title || draftContent !== note.content;

  return (
    <section
      aria-label="Note editor"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          void persistDraft(draftTitle, draftContent);
        }
      }}
      className="flex min-w-0 flex-1 flex-col bg-zinc-950"
    >
      {/* Top Editor Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Move to Folder Selector */}
          <div className="relative flex items-center">
            <FolderInput className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
            <select
              value={note.folderId ?? ''}
              onChange={(e) =>
                void updateNote(note.id, {
                  folderId: e.target.value || null,
                })
              }
              aria-label="Move note to folder"
              className="h-8 rounded-lg border border-zinc-800 bg-zinc-900/80 pr-2.5 pl-8 text-xs text-zinc-200 transition-colors focus:border-indigo-500/60 focus:outline-none"
            >
              <option value="">Inbox (No Folder)</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </div>

          {/* Pin Toggle */}
          <button
            type="button"
            onClick={() => void togglePinNote(note.id)}
            aria-pressed={note.isPinned}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              note.isPinned
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {note.isPinned ? (
              <>
                <PinOff className="h-3.5 w-3.5" />
                <span>Pinned</span>
              </>
            ) : (
              <>
                <Pin className="h-3.5 w-3.5" />
                <span>Pin</span>
              </>
            )}
          </button>

          {/* Auto-Save Indicator */}
          <div className="flex items-center gap-1.5 rounded-full border border-zinc-800/80 bg-zinc-900/70 px-2.5 py-1 text-[11px]">
            {isSaving ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-indigo-400" />
                <span className="text-indigo-300">Saving...</span>
              </>
            ) : hasPendingDebounce || isDirty ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                <span className="text-amber-300">Unsaved changes</span>
              </>
            ) : (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span className="text-zinc-400">Saved</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Switcher */}
          <div className="flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
            <button
              type="button"
              onClick={() => setMode('write')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                mode === 'write'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <PenLine className="h-3 w-3" />
              <span>Write</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('split')}
              className={`hidden items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors md:flex ${
                mode === 'split'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Columns2 className="h-3 w-3" />
              <span>Split</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                mode === 'preview'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Eye className="h-3 w-3" />
              <span>Preview</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void deleteNote(note.id)}
            aria-label="Delete note"
            title="Delete note"
            className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-1.5 text-zinc-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Title Input */}
      <div className="border-b border-zinc-800/60 px-6 py-4">
        <input
          type="text"
          value={draftTitle}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="Untitled Note"
          aria-label="Note title"
          className="w-full bg-transparent text-xl font-semibold tracking-tight text-zinc-100 placeholder-zinc-600 focus:outline-none"
        />
      </div>

      {/* Markdown Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
        {(mode === 'write' || mode === 'split') && (
          <div
            className={`flex min-h-[280px] flex-col ${
              mode === 'write' ? 'md:col-span-2' : 'border-b border-zinc-800/70 md:border-r md:border-b-0'
            }`}
          >
            <textarea
              value={draftContent}
              onChange={(e) => handleContentChange(e.target.value)}
              placeholder="Write Markdown notes... (# Heading, - [ ] Checklist, ```code```, > quote)"
              aria-label="Note markdown content"
              className="h-full w-full flex-1 resize-none bg-transparent p-6 font-mono text-xs leading-relaxed text-zinc-200 placeholder-zinc-600 focus:outline-none"
            />
          </div>
        )}

        {(mode === 'preview' || mode === 'split') && (
          <div
            className={`overflow-y-auto bg-zinc-900/20 p-6 ${
              mode === 'preview' ? 'md:col-span-2' : ''
            }`}
          >
            <MarkdownPreview content={draftContent} />
          </div>
        )}
      </div>

      {/* Derived Stats Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 bg-zinc-950 px-6 py-2.5 text-[11px] text-zinc-500 tabular-nums">
        <div className="flex items-center gap-4">
          <span>{wordCount} words</span>
          <span>{charCount} characters</span>
          <span>~{readingMinutes} min read</span>
        </div>
        <div className="flex items-center gap-2">
          <span>Auto-saves after 650ms ·</span>
          <kbd className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
            Ctrl/⌘ + S
          </kbd>
        </div>
      </footer>
    </section>
  );
}
