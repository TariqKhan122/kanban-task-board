import { useEffect, useMemo, useRef } from 'react';
import { FilePlus2, FileText } from 'lucide-react';
import { useNotesActions, useNotesState } from '../../context/NotesContext';
import type { Folder, Note } from '../../types/notes';
import { FolderSidebar, type FolderCounts } from './FolderSidebar';
import { NoteEditor } from './NoteEditor';
import { NoteList } from './NoteList';

/**
 * Architectural Note (Derived Views & Keyed Editor):
 * - Folder note counts, filtered/sorted note lists, and the resolved `activeNote`
 *   entity are derived during render via `useMemo` from normalized dictionaries.
 * - `<NoteEditor key={activeNote.id} ... />` ensures clean state reset when switching notes.
 */
export function NotesWorkspace() {
  const state = useNotesState();
  const { createNote } = useNotesActions();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (!isTyping && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const orderedFolders = useMemo<Folder[]>(() => {
    return state.folderOrder
      .map((id) => state.foldersById[id])
      .filter((folder): folder is Folder => folder !== undefined);
  }, [state.folderOrder, state.foldersById]);

  const folderCounts = useMemo<FolderCounts>(() => {
    const byFolderId: Record<string, number> = {};
    let all = 0;
    let pinned = 0;

    for (const note of Object.values(state.notesById)) {
      all += 1;
      if (note.isPinned) pinned += 1;
      if (note.folderId) {
        byFolderId[note.folderId] = (byFolderId[note.folderId] ?? 0) + 1;
      }
    }

    return { all, pinned, byFolderId };
  }, [state.notesById]);

  const visibleNotes = useMemo<Note[]>(() => {
    const q = state.searchQuery.trim().toLowerCase();

    const filtered = Object.values(state.notesById).filter((note) => {
      if (state.activeFolderId === 'pinned' && !note.isPinned) {
        return false;
      }
      if (
        state.activeFolderId !== 'all' &&
        state.activeFolderId !== 'pinned' &&
        note.folderId !== state.activeFolderId
      ) {
        return false;
      }

      if (q) {
        const haystack = [note.title, note.content, ...note.tags]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (state.sortOrder === 'titleAsc') {
        return (a.title || 'Untitled Note').localeCompare(
          b.title || 'Untitled Note',
        );
      }
      if (state.sortOrder === 'updatedAsc') {
        return a.updatedAt.localeCompare(b.updatedAt);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [
    state.notesById,
    state.activeFolderId,
    state.searchQuery,
    state.sortOrder,
  ]);

  const viewTitle = useMemo(() => {
    if (state.activeFolderId === 'all') return 'All Notes';
    if (state.activeFolderId === 'pinned') return 'Pinned Notes';
    return state.foldersById[state.activeFolderId]?.name ?? 'Folder';
  }, [state.activeFolderId, state.foldersById]);

  const activeNote = state.activeNoteId
    ? (state.notesById[state.activeNoteId] ?? null)
    : null;

  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col overflow-hidden lg:h-[calc(100vh-3.5rem)] lg:flex-row">
      <FolderSidebar
        folders={orderedFolders}
        activeFolderId={state.activeFolderId}
        counts={folderCounts}
      />

      <NoteList
        viewTitle={viewTitle}
        notes={visibleNotes}
        foldersById={state.foldersById}
        activeNoteId={state.activeNoteId}
        searchQuery={state.searchQuery}
        sortOrder={state.sortOrder}
        searchInputRef={searchInputRef}
      />

      {activeNote ? (
        <NoteEditor
          key={activeNote.id}
          note={activeNote}
          folders={orderedFolders}
          isSaving={Boolean(state.savingNoteIds[activeNote.id])}
        />
      ) : (
        <section className="flex flex-1 flex-col items-center justify-center bg-zinc-950 p-8 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-400">
            <FileText className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-200">
            Select or create a note
          </h3>
          <p className="mt-1 max-w-xs text-xs text-zinc-500">
            Choose a note from the list or start a fresh Markdown document for your coursework.
          </p>
          <button
            type="button"
            onClick={() => void createNote()}
            className="mt-4 flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-500"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Create Note</span>
          </button>
        </section>
      )}
    </main>
  );
}
