import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useToastActions } from '../components/ui/Toast';
import { mockApi } from '../services/mockApi';
import type {
  ActiveFolderId,
  Folder,
  FolderColor,
  Note,
  NoteSortOrder,
  NotesPersistedData,
  NotesState,
  UpdateNotePatch,
} from '../types/notes';

export interface NotesActions {
  selectFolder: (folderId: ActiveFolderId) => void;
  selectNote: (noteId: string | null) => void;
  setSearchQuery: (query: string) => void;
  setSortOrder: (sortOrder: NoteSortOrder) => void;
  createFolder: (name: string, color?: FolderColor) => Promise<string | null>;
  renameFolder: (folderId: string, name: string) => Promise<boolean>;
  deleteFolder: (folderId: string) => Promise<boolean>;
  createNote: (folderId?: string | null) => Promise<string | null>;
  updateNote: (noteId: string, patch: UpdateNotePatch) => Promise<boolean>;
  togglePinNote: (noteId: string) => Promise<boolean>;
  deleteNote: (noteId: string) => Promise<boolean>;
  replacePersistedData: (data: NotesPersistedData) => void;
}

/**
 * Architectural Note (Split Contexts + ID-Only Selection):
 * - NotesStateContext stores normalized `notesById` and `foldersById` along with IDs
 *   (`activeFolderId`, `activeNoteId`). Smart view counts, filtered note arrays, and
 *   word/character counts are strictly derived during render.
 * - NotesActionsContext exposes stable mutation callbacks so toolbar/creation triggers
 *   do not re-render as note content updates.
 */
const NotesStateContext = createContext<NotesState | null>(null);
const NotesActionsContext = createContext<NotesActions | null>(null);

const FOLDER_COLORS: readonly FolderColor[] = [
  'indigo',
  'emerald',
  'amber',
  'rose',
  'sky',
  'violet',
];

function extractPersistedNotes(state: NotesState): NotesPersistedData {
  return {
    notesById: state.notesById,
    foldersById: state.foldersById,
    folderOrder: state.folderOrder,
  };
}

function findInitialNoteId(data: NotesPersistedData): string | null {
  const notes = Object.values(data.notesById).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  return notes[0]?.id ?? null;
}

export function NotesProvider({
  initialData,
  children,
}: {
  initialData: NotesPersistedData;
  children: ReactNode;
}) {
  const { pushToast } = useToastActions();

  const [state, setState] = useState<NotesState>(() => ({
    ...initialData,
    activeFolderId: 'all',
    activeNoteId: findInitialNoteId(initialData),
    searchQuery: '',
    sortOrder: 'updatedDesc',
    savingNoteIds: {},
  }));

  const stateRef = useRef<NotesState>(state);

  const commitState = useCallback((updater: (prev: NotesState) => NotesState) => {
    setState((prev) => {
      const next = updater(prev);
      stateRef.current = next;
      return next;
    });
  }, []);

  const selectFolder = useCallback(
    (activeFolderId: ActiveFolderId) => {
      commitState((prev) => ({ ...prev, activeFolderId }));
    },
    [commitState],
  );

  const selectNote = useCallback(
    (activeNoteId: string | null) => {
      commitState((prev) => ({ ...prev, activeNoteId }));
    },
    [commitState],
  );

  const setSearchQuery = useCallback(
    (searchQuery: string) => {
      commitState((prev) => ({ ...prev, searchQuery }));
    },
    [commitState],
  );

  const setSortOrder = useCallback(
    (sortOrder: NoteSortOrder) => {
      commitState((prev) => ({ ...prev, sortOrder }));
    },
    [commitState],
  );

  const replacePersistedData = useCallback(
    (data: NotesPersistedData) => {
      commitState((prev) => ({
        ...prev,
        ...data,
        activeFolderId: 'all',
        activeNoteId: findInitialNoteId(data),
        savingNoteIds: {},
      }));
    },
    [commitState],
  );

  const createFolder = useCallback(
    async (name: string, color?: FolderColor): Promise<string | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;

      const snapshot = extractPersistedNotes(stateRef.current);
      const id = `fld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const chosenColor: FolderColor =
        color ??
        FOLDER_COLORS[snapshot.folderOrder.length % FOLDER_COLORS.length] ??
        'indigo';

      const newFolder: Folder = {
        id,
        name: trimmed,
        color: chosenColor,
        createdAt: now,
        updatedAt: now,
      };

      const nextPersisted: NotesPersistedData = {
        ...snapshot,
        foldersById: { ...snapshot.foldersById, [id]: newFolder },
        folderOrder: [...snapshot.folderOrder, id],
      };

      commitState((prev) => ({
        ...prev,
        ...nextPersisted,
        activeFolderId: id,
      }));

      try {
        await mockApi.persistNotes(nextPersisted, `creating folder "${trimmed}"`);
        return id;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to create folder.';
        commitState((prev) => ({
          ...prev,
          ...snapshot,
          activeFolderId:
            prev.activeFolderId === id ? 'all' : prev.activeFolderId,
        }));
        pushToast({
          variant: 'error',
          title: 'Failed to create folder — rolled back',
          description: message,
        });
        return null;
      }
    },
    [commitState, pushToast],
  );

  const renameFolder = useCallback(
    async (folderId: string, name: string): Promise<boolean> => {
      const trimmed = name.trim();
      const current = stateRef.current;
      const existing = current.foldersById[folderId];
      if (!trimmed || !existing || existing.name === trimmed) return false;

      const snapshot = extractPersistedNotes(current);
      const updatedFolder: Folder = {
        ...existing,
        name: trimmed,
        updatedAt: new Date().toISOString(),
      };

      const nextPersisted: NotesPersistedData = {
        ...snapshot,
        foldersById: {
          ...snapshot.foldersById,
          [folderId]: updatedFolder,
        },
      };

      commitState((prev) => ({ ...prev, ...nextPersisted }));

      try {
        await mockApi.persistNotes(nextPersisted, `renaming folder "${trimmed}"`);
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to rename folder.';
        commitState((prev) => ({ ...prev, ...snapshot }));
        pushToast({
          variant: 'error',
          title: 'Failed to rename folder — rolled back',
          description: message,
        });
        return false;
      }
    },
    [commitState, pushToast],
  );

  const deleteFolder = useCallback(
    async (folderId: string): Promise<boolean> => {
      const current = stateRef.current;
      const existing = current.foldersById[folderId];
      if (!existing) return false;

      const snapshot = extractPersistedNotes(current);
      const { [folderId]: _removedFolder, ...remainingFolders } = snapshot.foldersById;

      // Notes inside the deleted folder remain accessible under "All Notes" (folderId: null)
      const updatedNotesById: Record<string, Note> = {};
      for (const [noteId, note] of Object.entries(snapshot.notesById)) {
        updatedNotesById[noteId] =
          note.folderId === folderId
            ? { ...note, folderId: null, updatedAt: new Date().toISOString() }
            : note;
      }

      const nextPersisted: NotesPersistedData = {
        notesById: updatedNotesById,
        foldersById: remainingFolders,
        folderOrder: snapshot.folderOrder.filter((id) => id !== folderId),
      };

      commitState((prev) => ({
        ...prev,
        ...nextPersisted,
        activeFolderId:
          prev.activeFolderId === folderId ? 'all' : prev.activeFolderId,
      }));

      try {
        await mockApi.persistNotes(
          nextPersisted,
          `deleting folder "${existing.name}"`,
        );
        pushToast({
          variant: 'info',
          title: `Folder "${existing.name}" deleted`,
          description: 'Contained notes were moved to All Notes.',
        });
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to delete folder.';
        commitState((prev) => ({
          ...prev,
          ...snapshot,
          activeFolderId: folderId,
        }));
        pushToast({
          variant: 'error',
          title: 'Failed to delete folder — rolled back',
          description: message,
        });
        return false;
      }
    },
    [commitState, pushToast],
  );

  const createNote = useCallback(
    async (explicitFolderId?: string | null): Promise<string | null> => {
      const current = stateRef.current;
      const snapshot = extractPersistedNotes(current);
      const now = new Date().toISOString();
      const id = `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      let resolvedFolderId: string | null = null;
      if (explicitFolderId !== undefined) {
        resolvedFolderId = explicitFolderId;
      } else if (
        current.activeFolderId !== 'all' &&
        current.activeFolderId !== 'pinned' &&
        snapshot.foldersById[current.activeFolderId]
      ) {
        resolvedFolderId = current.activeFolderId;
      }

      const newNote: Note = {
        id,
        title: 'Untitled Note',
        content: '',
        folderId: resolvedFolderId,
        isPinned: current.activeFolderId === 'pinned',
        tags: [],
        createdAt: now,
        updatedAt: now,
      };

      const nextPersisted: NotesPersistedData = {
        ...snapshot,
        notesById: {
          ...snapshot.notesById,
          [id]: newNote,
        },
      };

      commitState((prev) => ({
        ...prev,
        ...nextPersisted,
        activeNoteId: id,
        savingNoteIds: { ...prev.savingNoteIds, [id]: true },
      }));

      try {
        await mockApi.persistNotes(nextPersisted, 'creating new note');
        commitState((prev) => {
          const { [id]: _done, ...restSaving } = prev.savingNoteIds;
          return { ...prev, savingNoteIds: restSaving };
        });
        return id;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to create note.';
        commitState((prev) => {
          const { [id]: _failed, ...restSaving } = prev.savingNoteIds;
          return {
            ...prev,
            ...snapshot,
            activeNoteId:
              prev.activeNoteId === id ? findInitialNoteId(snapshot) : prev.activeNoteId,
            savingNoteIds: restSaving,
          };
        });
        pushToast({
          variant: 'error',
          title: 'Failed to create note — rolled back',
          description: message,
        });
        return null;
      }
    },
    [commitState, pushToast],
  );

  const updateNote = useCallback(
    async (noteId: string, patch: UpdateNotePatch): Promise<boolean> => {
      const current = stateRef.current;
      const existing = current.notesById[noteId];
      if (!existing) return false;

      const snapshot = extractPersistedNotes(current);
      const updatedNote: Note = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };

      const nextPersisted: NotesPersistedData = {
        ...snapshot,
        notesById: {
          ...snapshot.notesById,
          [noteId]: updatedNote,
        },
      };

      commitState((prev) => ({
        ...prev,
        ...nextPersisted,
        savingNoteIds: { ...prev.savingNoteIds, [noteId]: true },
      }));

      try {
        await mockApi.persistNotes(
          nextPersisted,
          `saving "${updatedNote.title || 'Untitled Note'}"`,
        );
        commitState((prev) => {
          const { [noteId]: _done, ...restSaving } = prev.savingNoteIds;
          return { ...prev, savingNoteIds: restSaving };
        });
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to save note.';
        commitState((prev) => {
          const { [noteId]: _failed, ...restSaving } = prev.savingNoteIds;
          return {
            ...prev,
            ...snapshot,
            savingNoteIds: restSaving,
          };
        });
        pushToast({
          variant: 'error',
          title: 'Note save failed — rolled back',
          description: message,
        });
        return false;
      }
    },
    [commitState, pushToast],
  );

  const togglePinNote = useCallback(
    async (noteId: string): Promise<boolean> => {
      const existing = stateRef.current.notesById[noteId];
      if (!existing) return false;
      return updateNote(noteId, { isPinned: !existing.isPinned });
    },
    [updateNote],
  );

  const deleteNote = useCallback(
    async (noteId: string): Promise<boolean> => {
      const current = stateRef.current;
      const existing = current.notesById[noteId];
      if (!existing) return false;

      const snapshot = extractPersistedNotes(current);
      const { [noteId]: _removed, ...remainingNotes } = snapshot.notesById;

      const nextPersisted: NotesPersistedData = {
        ...snapshot,
        notesById: remainingNotes,
      };

      commitState((prev) => ({
        ...prev,
        ...nextPersisted,
        activeNoteId:
          prev.activeNoteId === noteId
            ? findInitialNoteId(nextPersisted)
            : prev.activeNoteId,
      }));

      try {
        await mockApi.persistNotes(
          nextPersisted,
          `deleting "${existing.title || 'Untitled Note'}"`,
        );
        pushToast({
          variant: 'info',
          title: 'Note deleted',
          description: existing.title || 'Untitled Note',
        });
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to delete note.';
        commitState((prev) => ({
          ...prev,
          ...snapshot,
          activeNoteId: noteId,
        }));
        pushToast({
          variant: 'error',
          title: 'Failed to delete note — restored',
          description: message,
        });
        return false;
      }
    },
    [commitState, pushToast],
  );

  const actions = useMemo<NotesActions>(
    () => ({
      selectFolder,
      selectNote,
      setSearchQuery,
      setSortOrder,
      createFolder,
      renameFolder,
      deleteFolder,
      createNote,
      updateNote,
      togglePinNote,
      deleteNote,
      replacePersistedData,
    }),
    [
      selectFolder,
      selectNote,
      setSearchQuery,
      setSortOrder,
      createFolder,
      renameFolder,
      deleteFolder,
      createNote,
      updateNote,
      togglePinNote,
      deleteNote,
      replacePersistedData,
    ],
  );

  return (
    <NotesActionsContext.Provider value={actions}>
      <NotesStateContext.Provider value={state}>
        {children}
      </NotesStateContext.Provider>
    </NotesActionsContext.Provider>
  );
}

export function useNotesState(): NotesState {
  const ctx = useContext(NotesStateContext);
  if (!ctx) {
    throw new Error('useNotesState must be used within a NotesProvider');
  }
  return ctx;
}

export function useNotesActions(): NotesActions {
  const ctx = useContext(NotesActionsContext);
  if (!ctx) {
    throw new Error('useNotesActions must be used within a NotesProvider');
  }
  return ctx;
}
