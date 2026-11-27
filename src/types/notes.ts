export type FolderColor = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';

export interface Folder {
  id: string;
  name: string;
  color: FolderColor;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  /** Null represents an uncategorized note visible in "All Notes" */
  folderId: string | null;
  isPinned: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type SmartFolderId = 'all' | 'pinned';

/**
 * Represents either a smart view ('all' | 'pinned') or a user folder ID.
 * No derived counts or filtered note arrays are stored alongside this ID.
 */
export type ActiveFolderId = SmartFolderId | (string & {});

export type NoteSortOrder = 'updatedDesc' | 'updatedAsc' | 'titleAsc';

export interface NotesPersistedData {
  /** Normalized note entities */
  notesById: Record<string, Note>;
  /** Normalized folder entities */
  foldersById: Record<string, Folder>;
  folderOrder: string[];
}

export interface NotesState extends NotesPersistedData {
  activeFolderId: ActiveFolderId;
  /** Store only activeNoteId; active Note entity is derived during render */
  activeNoteId: string | null;
  searchQuery: string;
  sortOrder: NoteSortOrder;
  /** Per-note optimistic persistence status */
  savingNoteIds: Record<string, boolean>;
}

export interface UpdateNotePatch {
  title?: string;
  content?: string;
  folderId?: string | null;
  isPinned?: boolean;
  tags?: string[];
}
