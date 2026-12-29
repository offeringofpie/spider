import { defaultStore } from '../store/store';
import type { DocumentState, LoadedDoc } from '../store/store';
import { readEvents } from './stream';
import { eraParam, eraValue } from './era';
import type {
  ParseAttempt,
  ParseMeta,
  ParsedPost,
  SourcesResult,
} from './types';

type HistoryMode = 'push' | 'replace' | 'none';
type LoadMode = 'interactive' | 'speculative';

type LoadOptions = {
  readonly forceRefresh?: boolean;
  readonly history?: HistoryMode;
  readonly strategy?: string;
  readonly mode?: LoadMode;
};

type SourcesRequest = {
  url: string;
  title: string | null;
};

type Pending = {
  readonly url: string;
  readonly controller: AbortController;
  readonly fallback: DocumentState | null;
  mode: LoadMode;
  last: DocumentState | null;
};

const warmLimit = 5;
const warm = new Map<string, LoadedDoc>();
let pending: Pending | null = null;

const logAttempts = (
  url: string,
  attempts: readonly ParseAttempt[],
): void => {
  if (attempts.length === 0) {
    return;
  }
  console.groupCollapsed(`Spider parsed ${url} in ${attempts.length} steps`);
  console.table(attempts);
  console.groupEnd();
};

const mirror = (meta: ParseMeta): string | null => {
  return meta.strategy === 'syndication' ? meta.fetchedUrl : null;
};

const adoptPayload = (): boolean => {
  const node = document.getElementById('parse-payload');
  if (!node?.textContent) {
    return false;
  }
  node.remove();

  try {
    const { post, meta } = JSON.parse(node.textContent) as {
      post: ParsedPost;
      meta: ParseMeta;
    };
    defaultStore.setState({
      document: {
        kind: 'loaded',
        post,
        leadImageUrl: post.lead_image_url ?? null,
        paywalled: meta.paywalled,
        platform: meta.platform,
        stage: 'final',
        mirror: mirror(meta),
        alternatives: meta.alternatives ?? [],
        citedSources: meta.citedSources ?? [],
      },
    });
    shortenURL();
    return true;
  } catch {
    return false;
  }
};

const isUrl = (value: string): boolean => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

const currentQuery = (): string | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  const { pathname, search } = window.location;
  if (pathname !== '/') {
    return sessionStorage.getItem(pathname);
  }
  return new URLSearchParams(search).get('q');
};

const shortenURL = async (): Promise<void> => {
  const url = currentQuery();
  if (!url) {
    return;
  }

  try {
    const res = await fetch(`/api/link?${new URLSearchParams({ url })}`);
    if (!res.ok) {
      return;
    }

    const { path } = (await res.json()) as { path: string };
    if (currentQuery() !== url) {
      return;
    }

    sessionStorage.setItem(path, url);
    const address = new URL(window.location.href);
    address.pathname = path;
    address.searchParams.delete('q');
    history.replaceState(history.state, '', address);
  } catch (error) {
    console.warn('Failed to shorten the address:', error);
  }
};

const urlFromShare = (params: URLSearchParams): string | null => {
  const q = params.get('q');
  if (q && isUrl(q)) {
    return q;
  }

  const text = params.get('text');
  const match = text?.match(/https?:\/\/\S+/);
  return match ? match[0] : null;
};

const remember = (url: string, doc: LoadedDoc): void => {
  warm.delete(url);
  warm.set(url, doc);
  for (const oldest of warm.keys()) {
    if (warm.size <= warmLimit) {
      break;
    }
    warm.delete(oldest);
  }
};

const applyHistory = (url: string, mode: HistoryMode): void => {
  const current = new URLSearchParams(window.location.search);
  const era =
    current.get(eraParam) === eraValue ? `&${eraParam}=${eraValue}` : '';
  const target = `/?q=${encodeURIComponent(url)}${era}`;
  if (mode === 'push') {
    history.pushState({ q: url }, '', target);
  }
  if (mode === 'replace') {
    history.replaceState({ q: url }, '', target);
  }
};

async function run(
  url: string,
  params: URLSearchParams,
  active: Pending,
): Promise<void> {
  const publish = (doc: DocumentState) => {
    active.last = doc;
    if (active.mode === 'interactive') {
      defaultStore.setState({ document: doc });
    }
  };

  try {
    const res = await fetch(`/api/parse?${params}`, {
      headers: { accept: 'application/x-ndjson' },
      signal: active.controller.signal,
    });

    let words = -1;
    for await (const event of readEvents(res)) {
      if (active.controller.signal.aborted) {
        return;
      }
      if (event.type === 'step') {
        publish({ kind: 'loading', url, step: event.step });
      }
      if (event.type === 'article') {
        const next = event.post.word_count ?? 0;
        if (event.stage === 'final' || next > words) {
          words = next;
          const doc: LoadedDoc = {
            kind: 'loaded',
            post: event.post,
            leadImageUrl: event.post.lead_image_url ?? null,
            paywalled: event.meta.paywalled,
            platform: event.meta.platform,
            stage: event.stage,
            mirror: mirror(event.meta),
            alternatives: event.meta.alternatives ?? [],
            citedSources: event.meta.citedSources ?? [],
          };
          publish(doc);
          if (event.stage === 'final' && active.mode === 'speculative') {
            remember(url, doc);
          }
          if (event.stage === 'final' && active.mode === 'interactive') {
            shortenURL();
          }
        }
      }
      if (event.type === 'done') {
        logAttempts(url, event.attempts);
      }
      if (event.type === 'failed') {
        logAttempts(url, event.attempts);
        publish(
          active.fallback ?? {
            kind: 'error',
            message: event.error,
            url,
            alternatives: event.alternatives ?? [],
            citedSources: event.citedSources ?? [],
          },
        );
      }
    }
  } catch (error) {
    if (active.controller.signal.aborted) {
      return;
    }
    publish(
      active.fallback ?? {
        kind: 'error',
        message: 'Failed to reach parser.',
        url,
        alternatives: [],
        citedSources: [],
      },
    );
  } finally {
    if (pending === active) {
      pending = null;
    }
  }
}

async function loadArticle(
  url: string,
  options: LoadOptions = {},
): Promise<void> {
  const {
    forceRefresh = false,
    history: historyMode = 'push',
    strategy,
    mode = 'interactive',
  } = options;
  if (!isUrl(url)) {
    return;
  }

  const previous = defaultStore.getState().document;
  const fallback =
    strategy && previous.kind === 'loaded' && previous.post.url === url
      ? previous
      : null;

  if (mode === 'interactive') {
    applyHistory(url, historyMode);
  }

  const bypass = forceRefresh || Boolean(strategy);
  const ready = warm.get(url);
  if (mode === 'interactive' && ready && !bypass) {
    warm.delete(url);
    defaultStore.setState({ document: ready });
    shortenURL();
    window.scrollTo({ top: 0 });
    return;
  }

  if (pending) {
    if (pending.url === url && !bypass) {
      if (mode === 'interactive' && pending.mode === 'speculative') {
        pending.mode = 'interactive';
        window.scrollTo({ top: 0 });
        defaultStore.setState({
          document: pending.last ?? { kind: 'loading', url, step: null },
        });
      }
      return;
    }
    if (mode === 'speculative') {
      return;
    }
    pending.controller.abort();
    pending = null;
  }

  if (mode === 'interactive') {
    defaultStore.setState({ document: { kind: 'loading', url, step: null } });
    window.scrollTo({ top: 0 });
  }

  const params = new URLSearchParams({ q: url, stream: '1' });
  if (strategy) {
    params.set('strategy', strategy);
  }
  if (bypass) {
    params.set('fresh', '1');
    params.set('_t', String(Date.now()));
  }

  const active: Pending = {
    url,
    mode,
    controller: new AbortController(),
    fallback,
    last: null,
  };
  pending = active;
  await run(url, params, active);
}

const sourcesQuery = (request: SourcesRequest): string => {
  const params = new URLSearchParams({ url: request.url });
  if (request.title) {
    params.set('title', request.title);
  }
  return params.toString();
};

const fetchSources = async (
  query: string,
  signal: AbortSignal,
): Promise<SourcesResult> => {
  const res = await fetch(`/api/sources?${query}`, { signal });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as SourcesResult;
};

export {
  loadArticle,
  adoptPayload,
  isUrl,
  currentQuery,
  mirror,
  urlFromShare,
  sourcesQuery,
  fetchSources,
};
export type { SourcesRequest };
