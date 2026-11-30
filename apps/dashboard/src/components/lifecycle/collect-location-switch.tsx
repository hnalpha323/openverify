'use client';

import { Checkbox } from '@openverify/ui';

/** 12L: the help text beside the switch. */
export const COLLECT_LOCATION_HELP =
  'Asks the person to share their device location after consent. Off by default. Coordinates are stored encrypted.';

type Document = Readonly<Record<string, unknown>>;

/** The Signal config text as an object, or `null` while it is not a JSON object. */
export function parseSignalConfig(text: string): Document | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Document)
      : null;
  } catch {
    return null;
  }
}

/** The Signal config text with `collect-location` set, keeping every other member. */
export function withCollectLocation(config: Document, on: boolean): string {
  return JSON.stringify({ ...config, 'collect-location': on }, null, 2);
}

/**
 * 12L: "Collect device location", bound to `signal-config.collect-location` in the Signal config
 * document beside it. The document stays the single source: the switch reads it and writes it, and
 * posts nothing of its own. While the document is not a JSON object the switch is disabled.
 */
export function CollectLocationSwitch({
  text,
  onChange,
}: {
  /** The Signal config document's text. */
  readonly text: string;
  readonly onChange: (text: string) => void;
}) {
  const config = parseSignalConfig(text);
  return (
    <Checkbox
      role="switch"
      label="Collect device location"
      description={
        config === null
          ? `${COLLECT_LOCATION_HELP} Fix the Signal config JSON to change this.`
          : COLLECT_LOCATION_HELP
      }
      checked={config?.['collect-location'] === true}
      disabled={config === null}
      onChange={(event) => {
        if (config !== null) {
          onChange(withCollectLocation(config, event.currentTarget.checked));
        }
      }}
    />
  );
}
