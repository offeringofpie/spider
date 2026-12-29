import { useSyncExternalStore } from 'react';
import type {
  Alternative,
  CitedSource,
  ParsedPost,
  ParseMeta,
} from '../lib/types';
import { pageEmbedTheme } from '../lib/embed';
import { pageEra } from '../lib/era';
import type { Era } from '../lib/era';

class Store<T extends object> {
  private state: T;
  private serverState: T;
  private subscribers: ((state: T) => void)[] = [];
  private key: string;
  private persist: (keyof T)[];

  constructor(
    initialState: T,
    serverState: T,
    key: string,
    persist: (keyof T)[],
  ) {
    this.key = key;
    this.persist = persist;
    this.serverState = serverState;
    this.state = { ...initialState, ...this.readPersisted() };
  }

  private readPersisted(): Partial<T> {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {};
    }

    try {
      const stored = localStorage.getItem(this.key);
      if (!stored) {
        return {};
      }

      const parsed = JSON.parse(stored) as Partial<T>;
      const subset: Partial<T> = {};
      for (const key of this.persist) {
        if (key in parsed) {
          subset[key] = parsed[key];
        }
      }
      return subset;
    } catch {
      return {};
    }
  }

  private saveState() {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    try {
      const subset: Partial<T> = {};
      for (const key of this.persist) subset[key] = this.state[key];
      localStorage.setItem(this.key, JSON.stringify(subset));
    } catch (error) {
      console.warn('Failed to save state to localStorage:', error);
    }
  }

  getState = (): T => {
    return this.state;
  };

  getServerState = (): T => {
    return this.serverState;
  };

  setState(newState: Partial<T>) {
    this.state = { ...this.state, ...newState };
    this.saveState();
    this.notifySubscribers();
  }

  subscribe = (callback: (state: T) => void) => {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter((cb) => cb !== callback);
    };
  };

  private notifySubscribers() {
    this.subscribers.forEach((callback) => callback(this.state));
  }
}

function useStore<T extends object>(store: Store<T>) {
  const state = useSyncExternalStore(
    store.subscribe,
    store.getState,
    store.getServerState,
  );

  return [state, store.setState.bind(store)] as const;
}

type IdleDoc = { kind: 'idle' };

type LoadingDoc = { kind: 'loading'; url: string; step: string | null };

type LoadedDoc = {
  kind: 'loaded';
  post: ParsedPost;
  leadImageUrl: string | null;
  paywalled: boolean;
  platform: ParseMeta['platform'];
  stage: 'draft' | 'final';
  mirror: string | null;
  alternatives: Alternative[];
  citedSources: CitedSource[];
};

type ErrorDoc = {
  kind: 'error';
  message: string;
  url: string;
  alternatives: Alternative[];
  citedSources: CitedSource[];
};

type DocumentState = IdleDoc | LoadingDoc | LoadedDoc | ErrorDoc;

type TtsState = 'idle' | 'speaking' | 'paused';

type DefaultState = {
  theme: string;
  embedTheme: string | null;
  font: string;
  document: DocumentState;
  initialized: boolean;
  ttsState: TtsState;
  showTranslateBar: boolean;
  showSettings: boolean;
  textSize: string;
  lineHeight: string;
  era: Era;
};

const defaults: DefaultState = {
  theme: 'abyss',
  embedTheme: null,
  font: 'font-mono',
  era: 'none',
  document: { kind: 'idle' },
  initialized: false,
  ttsState: 'idle',
  showTranslateBar: false,
  showSettings: false,
  textSize: 'prose-xl',
  lineHeight: 'leading-relaxed',
};

const storageKey = 'default-state';

const defaultStore = new Store<DefaultState>(
  { ...defaults, embedTheme: pageEmbedTheme(), era: pageEra() },
  defaults,
  storageKey,
  ['theme', 'font', 'textSize', 'lineHeight'],
);

export { defaultStore, storageKey, useStore };
export type { ParsedPost, DocumentState, LoadedDoc, DefaultState };
