/**
 * Table notice: one quiet line above the records, with an optional action,
 * that the person can dismiss. Pure and shared by the React and Vue editions
 * (synced to Vue); the look lives in `table-notice.css`.
 */

/** `table.notice`: what the line says and offers. */
export interface TableNoticeConfig {
  /** One action, at the end of the line. */
  action?: {
    label: string;
    onClick: () => Promise<void> | void;
  };
  /** Offer to hide the notice (default true). */
  dismissible?: boolean;
  /** Accessible name of the dismiss button (default "Dismiss"). */
  dismissLabel?: string;
  /**
   * Identity of the notice: once dismissed, it stays hidden until the id
   * changes. Defaults to the text.
   */
  id?: string;
  /** Called when the person dismisses the notice, to remember it. */
  onDismiss?: () => void;
  /** `false` hides the notice without removing its configuration. */
  show?: boolean;
  text: string;
}

/** The notice as drawn. */
export interface TableNotice {
  action?: TableNoticeConfig["action"];
  dismissible: boolean;
  dismissLabel: string;
  id: string;
  text: string;
}

/** The notice to draw, or undefined: none configured, hidden, empty or dismissed. */
export function resolveTableNotice(
  config: TableNoticeConfig | undefined,
  dismissedId?: string
): TableNotice | undefined {
  const text = typeof config?.text === "string" ? config.text.trim() : "";
  if (!(config && text) || config.show === false) {
    return;
  }
  const id = config.id?.trim() || text;
  if (dismissedId === id) {
    return;
  }
  const label = config.action?.label?.trim();
  return {
    action:
      label && typeof config.action?.onClick === "function"
        ? { label, onClick: config.action.onClick }
        : undefined,
    dismissible: config.dismissible !== false,
    dismissLabel: config.dismissLabel?.trim() || "Dismiss",
    id,
    text,
  };
}
