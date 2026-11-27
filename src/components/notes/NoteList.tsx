import type { RefObject } from 'react';
import { ArrowUpDown, FilePlus2, Pin, Search } from 'lucide-react';
import { useNotesActions } from '../../context/NotesContext';
import type { Folder, Note, NoteSortOrder } from '../../types/notes';

interface NoteListProps {
  viewTitle: string;
  notes: Note[];
  foldersById: Record<string, Folder>;
  activeNoteId: string | null;
  searchQuery: string;
  sortOrder: NoteSortOrder;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

/** Pure render derivation of plain-text snippet from Markdown content */
function buildSnippet(markdown: string): string {
  const cleaned = markdown
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/```[\s\S]*?```/g, '[code]')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_>~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'Empty note — start writing...';
  return cleaned.length > 95 ? `${cleaned.slice(0, 95)}…` : cleaned;
}

function formatRelativeTimestamp(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function NoteList({
  viewTitle,
  notes,
  foldersById,
  activeNoteId,
  searchQuery,
  sortOrder,
  searchInputRef,
}: NoteListProps) {
  const { selectNote, setSearchQuery, setSortOrder, createNote } =
    useNotesActions();

  return (
    <section
      aria-label="Notes list"
      className="flex w-full shrink-0 flex-col border-b border-zinc-800/80 bg-zinc-950/40 lg:w-80 lg:border-r lg:border-b-0"
    >
      {/* List Header */}
      <div className="flex items-center justify-between border-b border-zinc-800/80 px-3.5 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-xs font-semibold tracking-tight text-zinc-100">
            {viewTitle}
          </h2>
          <p className="text-[11px] text-zinc-500 tabular-nums">
            {notes.length} {notes.length === 1 ? 'note' : 'notes'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void createNote()}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-indigo-500"
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          <span>New Note</span>
        </button>
      </div>

      {/* Search & Sort Controls */}
      <div className="space-y-2 border-b border-zinc-800/70 p-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes..."
            aria-label="Search notes"
            className="h-8 w-full rounded-lg border border-zinc-800 bg-zinc-900/80 pr-7 pl-8 text-xs text-zinc-100 placeholder-zinc-500 focus:border-indigo-500/60 focus:outline-none"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-zinc-700/70 bg-zinc-950 px-1 font-mono text-[10px] text-zinc-500">
            /
          </kbd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[11px] text-zinc-500">
            <ArrowUpDown className="h-3 w-3" />
            <span>Sort</span>
          </span>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as NoteSortOrder)}
            aria-label="Sort notes"
            className="h-7 rounded-md border border-zinc-800 bg-zinc-900/80 px-2 text-[11px] text-zinc-300 focus:outline-none"
          >
            <option value="updatedDesc">Recently updated</option>
            <option value="updatedAsc">Oldest updated</option>
            <option value="titleAsc">Title (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Notes Scroll Area */}
      <div className="max-h-72 flex-1 divide-y divide-zinc-800/50 overflow-y-auto lg:max-h-none">
        {notes.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <p className="text-xs font-medium text-zinc-400">No matching notes</p>
            <p className="mt-1 text-[11px] text-zinc-600">
              Try clearing your search or create a new note.
            </p>
          </div>
        ) : (
          notes.map((note) => {
            const isActive = note.id === activeNoteId;
            const folder = note.folderId ? foldersById[note.folderId] : undefined;

            return (
              <button
                key={note.id}
                type="button"
                onClick={() => selectNote(note.id)}
                aria-current={isActive ? 'true' : undefined}
                className={`block w-full px-3.5 py-3 text-left transition-colors ${
                  isActive
                    ? 'border-l-2 border-l-indigo-500 bg-zinc-900/90'
                    : 'border-l-2 border-l-transparent hover:bg-zinc-900/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="truncate text-xs font-semibold text-zinc-100">
                    {note.title.trim() || 'Untitled Note'}
                  </h3>
                  {note.isPinned && (
                    <Pin className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                  )}
                </div>

                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-400">
                  {buildSnippet(note.content)}
                </p>

                <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-zinc-500">
                  <span className="truncate rounded border border-zinc-800 bg-zinc-950/70 px-1.5 py-0.5">
                    {folder ? folder.name : 'Inbox'}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatRelativeTimestamp(note.updatedAt)}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
