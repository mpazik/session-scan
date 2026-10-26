import { resolve } from "node:path";
import { withContext } from "./context.js";
import { discover as discoverAdapters, discoverSessions as discoverSessionFiles, streamSession } from "./parser/index.js";
import type { DiscoverOptions } from "./parser/index.js";
import { filter, type FilterCriteria } from "./pipeline/filter.js";
import { trim, type TrimOptions } from "./pipeline/trim.js";
import type { ContextualEvent } from "./scanner.js";

export interface ScanSessionOptions {
  /** Adapter-native inclusive session head. */
  head?: string;
  /** Skip adapter detection and use this source. */
  source?: string;
  /** Additional adapter module paths to load. */
  adapters?: string[];
  /** Semantic event and turn filters. */
  filter?: FilterCriteria;
  /** Presentation payload trimming. */
  trim?: TrimOptions;
}

/** Path of the bundled Pi reference adapter (Pi is not a built-in adapter). */
export const piReferenceAdapter = resolve(import.meta.dirname, `../examples/adapters/pi.${import.meta.url.endsWith(".ts") ? "ts" : "js"}`);

/**
 * Discover session files across registered adapters, including the bundled
 * Pi reference adapter, as the CLI and `scanSession` do.
 */
export async function* discoverSessions(
  options: DiscoverOptions & { source?: string; adapters?: string[] } = {},
): AsyncGenerator<string> {
  const { adapters = [], ...discoverOptions } = options;
  await discoverAdapters({ extra: [piReferenceAdapter, ...adapters] });
  yield* discoverSessionFiles(discoverOptions);
}

/**
 * Stream one session as canonical, contextual events.
 *
 * This is the programmatic equivalent of the CLI's single-file path through
 * adapter discovery, head selection, filtering, and trimming.
 */
export async function* scanSession(
  file: string,
  options: ScanSessionOptions = {},
): AsyncGenerator<ContextualEvent> {
  await discoverAdapters({
    extra: [piReferenceAdapter, ...(options.adapters ?? [])],
  });

  const events = filter(
    withContext(streamSession(file, {
      source: options.source,
      head: options.head,
    })),
    options.filter ?? {},
  );
  yield* trim(events, options.trim ?? {});
}
