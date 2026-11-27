import {
  createInitialKanbanData,
  createInitialNotesData,
} from '../data/initialSeedData';
import type { KanbanPersistedData } from '../types/kanban';
import type { NotesPersistedData } from '../types/notes';

const STORAGE_KEYS = {
  kanban: 'linearflow_kanban_v1',
  notes: 'linearflow_notes_v1',
  config: 'linearflow_api_config_v1',
} as const;

export interface MockApiConfig {
  latencyMs: number;
  simulateFailure: boolean;
}

const DEFAULT_CONFIG: MockApiConfig = {
  latencyMs: 380,
  simulateFailure: false,
};

export class MockApiError extends Error {
  public readonly code: string;

  constructor(message: string, code = 'SIMULATED_NETWORK_FAILURE') {
    super(message);
    this.name = 'MockApiError';
    this.code = code;
  }
}

function readJsonFromStorage<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJsonToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota errors in restricted browser modes
  }
}

let currentConfig: MockApiConfig =
  readJsonFromStorage<MockApiConfig>(STORAGE_KEYS.config) ?? DEFAULT_CONFIG;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function simulateNetworkStep(actionLabel: string): Promise<void> {
  await wait(currentConfig.latencyMs);
  if (currentConfig.simulateFailure) {
    throw new MockApiError(
      `Simulated network error while ${actionLabel}. Rolled back to last synced state.`,
    );
  }
}

export const mockApi = {
  getConfig(): MockApiConfig {
    return { ...currentConfig };
  },

  setSimulateFailure(enabled: boolean): MockApiConfig {
    currentConfig = { ...currentConfig, simulateFailure: enabled };
    writeJsonToStorage(STORAGE_KEYS.config, currentConfig);
    return { ...currentConfig };
  },

  setLatencyMs(latencyMs: number): MockApiConfig {
    const clamped = Math.max(0, Math.min(3000, latencyMs));
    currentConfig = { ...currentConfig, latencyMs: clamped };
    writeJsonToStorage(STORAGE_KEYS.config, currentConfig);
    return { ...currentConfig };
  },

  loadWorkspace(): { kanban: KanbanPersistedData; notes: NotesPersistedData } {
    const storedKanban = readJsonFromStorage<KanbanPersistedData>(STORAGE_KEYS.kanban);
    const storedNotes = readJsonFromStorage<NotesPersistedData>(STORAGE_KEYS.notes);

    const kanban = storedKanban ?? createInitialKanbanData();
    const notes = storedNotes ?? createInitialNotesData();

    if (!storedKanban) {
      writeJsonToStorage(STORAGE_KEYS.kanban, kanban);
    }
    if (!storedNotes) {
      writeJsonToStorage(STORAGE_KEYS.notes, notes);
    }

    return { kanban, notes };
  },

  async persistKanban(
    data: KanbanPersistedData,
    actionLabel = 'saving board changes',
  ): Promise<KanbanPersistedData> {
    await simulateNetworkStep(actionLabel);
    writeJsonToStorage(STORAGE_KEYS.kanban, data);
    return data;
  },

  async persistNotes(
    data: NotesPersistedData,
    actionLabel = 'saving notes changes',
  ): Promise<NotesPersistedData> {
    await simulateNetworkStep(actionLabel);
    writeJsonToStorage(STORAGE_KEYS.notes, data);
    return data;
  },

  async resetDemoData(): Promise<{
    kanban: KanbanPersistedData;
    notes: NotesPersistedData;
  }> {
    await wait(Math.min(currentConfig.latencyMs, 220));
    const kanban = createInitialKanbanData();
    const notes = createInitialNotesData();
    writeJsonToStorage(STORAGE_KEYS.kanban, kanban);
    writeJsonToStorage(STORAGE_KEYS.notes, notes);
    return { kanban, notes };
  },
};
