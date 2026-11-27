import { useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  Check,
  Folder as FolderIcon,
  FolderPlus,
  Layers,
  Pencil,
  Pin,
  Trash2,
  X,
} from 'lucide-react';
import { useNotesActions } from '../../context/NotesContext';
import type { ActiveFolderId, Folder, FolderColor } from '../../types/notes';

export interface FolderCounts {
  all: number;
  pinned: number;
  byFolderId: Record<string, number>;
}

interface FolderSidebarProps {
  folders: Folder[];
  activeFolderId: ActiveFolderId;
  counts: FolderCounts;
}

const FOLDER_DOT_COLOR: Record<FolderColor, string> = {
  indigo: 'bg-indigo-400',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  sky: 'bg-sky-400',
  violet: 'bg-violet-400',
};

/**
 * Architectural Note (State Colocation):
 * Inline folder creation (`isCreating`, `newFolderName`) and inline rename state
 * (`renamingId`, `renameDraft`) are colocated inside FolderSidebar. Keystrokes
 * never propagate to NotesWorkspace, NoteList, or NoteEditor.
 */
export function FolderSidebar({
  folders,
  activeFolderId,
  counts,
}: FolderSidebarProps) {
  const { selectFolder, createFolder, renameFolder, deleteFolder } =
    useNotesActions();

  const [isCreating, setIsCreating] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    void createFolder(trimmed);
    setNewFolderName('');
    setIsCreating(false);
  };

  const handleCreateKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setNewFolderName('');
      setIsCreating(false);
    }
  };

  const beginRename = (folder: Folder) => {
    setRenamingId(folder.id);
    setRenameDraft(folder.name);
  };

  const commitRename = () => {
    if (!renamingId) return;
    const targetId = renamingId;
    const trimmed = renameDraft.trim();
    setRenamingId(null);
    if (trimmed) {
      void renameFolder(targetId, trimmed);
    }
  };

  const handleRenameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitRename();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setRenamingId(null);
      setRenameDraft('');
    }
  };

  return (
    <aside
      aria-label="Note folders"
      className="flex w-full shrink-0 flex-col border-b border-zinc-800/80 bg-zinc-950/70 lg:w-64 lg:border-r lg:border-b-0"
    >
      {/* Smart Views */}
      <div className="p-3">
        <p className="mb-2 px-2 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
          Smart Views
        </p>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => selectFolder('all')}
            aria-current={activeFolderId === 'all' ? 'page' : undefined}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
              activeFolderId === 'all'
                ? 'bg-zinc-800/90 text-zinc-100 ring-1 ring-zinc-700/70'
                : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
            }`}
          >
            <span className="flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-indigo-400" />
              <span>All Notes</span>
            </span>
            <span className="rounded-md bg-zinc-900/90 px-1.5 py-0.5 text-[11px] text-zinc-400 tabular-nums">
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => selectFolder('pinned')}
            aria-current={activeFolderId === 'pinned' ? 'page' : undefined}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
              activeFolderId === 'pinned'
                ? 'bg-zinc-800/90 text-zinc-100 ring-1 ring-zinc-700/70'
                : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
            }`}
          >
            <span className="flex items-center gap-2">
              <Pin className="h-3.5 w-3.5 text-amber-400" />
              <span>Pinned</span>
            </span>
            <span className="rounded-md bg-zinc-900/90 px-1.5 py-0.5 text-[11px] text-zinc-400 tabular-nums">
              {counts.pinned}
            </span>
          </button>
        </div>
      </div>

      <div className="mx-3 border-t border-zinc-800/80" />

      {/* Custom Folders */}
      <div className="flex flex-1 flex-col overflow-y-auto p-3">
        <div className="mb-2 flex items-center justify-between px-2">
          <p className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
            Homework Folders
          </p>
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            aria-label="Create new folder"
            title="New folder"
            className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreateSubmit} className="mb-2 flex items-center gap-1 px-1">
            <input
              autoFocus
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={handleCreateKeyDown}
              placeholder="Folder name..."
              aria-label="New folder name"
              className="h-7 min-w-0 flex-1 rounded-md border border-indigo-500/60 bg-zinc-900 px-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!newFolderName.trim()}
              aria-label="Confirm folder creation"
              className="rounded-md bg-indigo-600 p-1 text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setNewFolderName('');
              }}
              aria-label="Cancel folder creation"
              className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </form>
        )}

        <div className="space-y-1">
          {folders.length === 0 ? (
            <p className="px-2 py-3 text-xs text-zinc-600">
              No folders yet. Create one to organize notes.
            </p>
          ) : (
            folders.map((folder) => {
              const isActive = activeFolderId === folder.id;
              const isRenaming = renamingId === folder.id;
              const folderCount = counts.byFolderId[folder.id] ?? 0;

              return (
                <div
                  key={folder.id}
                  className={`group flex items-center justify-between rounded-lg px-2 py-1.5 transition-colors ${
                    isActive
                      ? 'bg-zinc-800/90 text-zinc-100 ring-1 ring-zinc-700/70'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  {isRenaming ? (
                    <input
                      autoFocus
                      type="text"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={handleRenameKeyDown}
                      aria-label={`Rename ${folder.name}`}
                      className="h-6 min-w-0 flex-1 rounded border border-indigo-500/60 bg-zinc-950 px-1.5 text-xs text-zinc-100 focus:outline-none"
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => selectFolder(folder.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-medium"
                      >
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${FOLDER_DOT_COLOR[folder.color]}`}
                        />
                        <FolderIcon className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        <span className="truncate">{folder.name}</span>
                      </button>

                      <div className="ml-1 flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => beginRename(folder)}
                          aria-label={`Rename folder ${folder.name}`}
                          title="Rename folder"
                          className="rounded p-1 text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 hover:bg-zinc-800 hover:text-zinc-200"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteFolder(folder.id)}
                          aria-label={`Delete folder ${folder.name}`}
                          title="Delete folder"
                          className="rounded p-1 text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 hover:bg-rose-500/15 hover:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                        <span className="ml-0.5 rounded bg-zinc-900/90 px-1.5 py-0.5 text-[11px] text-zinc-400 tabular-nums">
                          {folderCount}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
