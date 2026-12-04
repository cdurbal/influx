"use client";

import {
  useImperativeHandle,
  useRef,
  type ChangeEvent,
  type ReactNode,
  type Ref,
} from "react";
import { cn } from "@/components/ui/class-names";
import {
  CircleAlertIcon,
  FileCheckIcon,
  LoaderCircleIcon,
  PlusIcon,
} from "@/components/ui/icons";
import { Button } from "./Button";
import {
  FILE_UPLOAD_ACTIONS_CLASSES,
  FILE_UPLOAD_ADD_CLASSES,
  FILE_UPLOAD_BODY_CLASSES,
  FILE_UPLOAD_DETAIL_CLASSES,
  FILE_UPLOAD_REASON_CLASSES,
  FILE_UPLOAD_HELP_CLASSES,
  FILE_UPLOAD_LIST_CLASSES,
  FILE_UPLOAD_NAME_CLASSES,
  FILE_UPLOAD_ROOT_CLASSES,
  FILE_UPLOAD_ROW_CLASSES,
  FILE_UPLOAD_TEXT_CLASSES,
  fileUploadIconClasses,
  type FileUploadState,
} from "./file-upload-list-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

const STATE_ICONS = {
  sending: LoaderCircleIcon,
  done: FileCheckIcon,
  failed: CircleAlertIcon,
} as const;

/** An action of a line: its visible label, and the name a screen reader hears when the label alone is ambiguous. */
export type FileUploadAction = { label: string; accessibleName?: string };

/**
 * One line of the list. `id` keys it and goes, with the `data-*` and `aria-*` given, on its line (EC-RUI-A-1):
 * nothing of a line comes from a file, the screen writes its name and its state (F0 Q4, RUI-S §3).
 */
export type FileUploadFile = PassThroughProps & {
  id: string;
  /** What names the file, already translated: never the name of the file chosen. */
  name: string;
  state: FileUploadState;
  /** The state in words (« Déposé », « Envoi en cours »), already translated. */
  detail: string;
  /** Why a file was not taken, written as an error under its state. */
  error?: ReactNode;
  /** Sends the same file again, when it is worth it. */
  retry?: FileUploadAction;
  /** Takes the file off the list (withdraws a stored one, dismisses a failed one); absent, the line is read only. */
  remove?: FileUploadAction;
};

/** What a screen may ask of the list: the focus on the first action of a line, or on « Ajouter ». */
export type FileUploadListHandle = {
  /** False when the line has no action to hold the focus. */
  focusAction: (id: string) => boolean;
  focusAdd: () => void;
};

export type FileUploadListProps = {
  files: readonly FileUploadFile[];
  /**
   * The files chosen, as bytes without a name (`Blob`, sliced from each `File`): neither the name, the type nor
   * the date of a file leaves this component (RUI-S §3). Absent, nothing can be added (a list read only).
   */
  onAdd?: (files: readonly Blob[]) => void;
  onRetry?: (id: string) => void;
  onRemove?: (id: string) => void;
  /** The types the picker offers; the server reads the real type in the bytes and decides. */
  accept?: string;
  addLabel?: string;
  /** The sentence under « Ajouter ». */
  addHelp?: string;
  /** A gesture runs: the actions say it (`aria-disabled`) and refuse a second one. */
  busy?: boolean;
  controls?: Ref<FileUploadListHandle>;
  className?: string;
};

/**
 * The files of a deposit (C64): one line per file with its icon, its name, its state and its action, a failed file
 * on its own line that never removes another (E14.3-CA04), and the button that adds files. The file picker is
 * hidden (visible, a browser writes the name of the file chosen) and emptied after each choice; it keeps no
 * file, shows no thumbnail and makes no address of a file. It holds no logic of the domain and no words: the
 * screen gives the lines, their labels and what each action does, and announces what changed (C29).
 */
export function FileUploadList({
  files,
  onAdd,
  onRetry,
  onRemove,
  accept,
  addLabel,
  addHelp,
  busy = false,
  controls,
  className,
  ...rest
}: FileUploadListProps & PassThroughProps) {
  const picker = useRef<HTMLInputElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const actions = useRef(new Map<string, HTMLButtonElement>());

  useImperativeHandle(
    controls,
    () => ({
      focusAction: (id) => {
        const action = actions.current.get(id);
        action?.focus();
        return action !== undefined;
      },
      focusAdd: () => add.current?.focus(),
    }),
    [],
  );

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    // Bytes alone: a slice of a file is a Blob that carries neither its name nor its type.
    const chosen = Array.from(event.target.files ?? [], (file) => file.slice());
    event.target.value = "";
    if (chosen.length > 0) {
      onAdd?.(chosen);
    }
  };

  /** Keeps the first action of a line, the one the focus is sent to. */
  const holdAction = (id: string) => (element: HTMLButtonElement | null) => {
    if (element === null) {
      actions.current.delete(id);
    } else {
      actions.current.set(id, element);
    }
  };

  return (
    <div
      {...passThroughOf(rest)}
      className={cn(FILE_UPLOAD_ROOT_CLASSES, className)}
    >
      {files.length === 0 ? null : (
        <ul className={FILE_UPLOAD_LIST_CLASSES}>
          {files.map(
            ({ id, name, state, detail, error, retry, remove, ...line }) => {
              const Icon = STATE_ICONS[state];
              return (
                <li
                  key={id}
                  {...passThroughOf(line)}
                  id={id}
                  data-file-state={state}
                  className={FILE_UPLOAD_ROW_CLASSES}
                >
                  <Icon
                    aria-hidden="true"
                    className={fileUploadIconClasses(state)}
                  />
                  <div className={FILE_UPLOAD_BODY_CLASSES}>
                    <div className={FILE_UPLOAD_TEXT_CLASSES}>
                      <span className={FILE_UPLOAD_NAME_CLASSES}>{name}</span>
                      <span className={FILE_UPLOAD_DETAIL_CLASSES}>
                        {detail}
                      </span>
                      {error === undefined ? null : (
                        <span className={FILE_UPLOAD_REASON_CLASSES}>
                          {error}
                        </span>
                      )}
                    </div>
                    {retry === undefined && remove === undefined ? null : (
                      <div className={FILE_UPLOAD_ACTIONS_CLASSES}>
                        {retry === undefined ? null : (
                          <Button
                            ref={holdAction(id)}
                            variant="text"
                            aria-label={retry.accessibleName}
                            aria-disabled={busy}
                            onClick={() => {
                              if (!busy) {
                                onRetry?.(id);
                              }
                            }}
                          >
                            {retry.label}
                          </Button>
                        )}
                        {remove === undefined ? null : (
                          <Button
                            ref={
                              retry === undefined ? holdAction(id) : undefined
                            }
                            variant="text"
                            aria-label={remove.accessibleName}
                            aria-disabled={busy}
                            onClick={() => {
                              if (!busy) {
                                onRemove?.(id);
                              }
                            }}
                          >
                            {remove.label}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            },
          )}
        </ul>
      )}
      {onAdd === undefined || addLabel === undefined ? null : (
        <div className={FILE_UPLOAD_ADD_CLASSES}>
          <input
            ref={picker}
            type="file"
            accept={accept}
            multiple
            hidden
            onChange={pick}
          />
          <Button
            ref={add}
            variant="secondary"
            icon={
              <PlusIcon aria-hidden="true" className="size-(--size-icon-sm)" />
            }
            aria-disabled={busy}
            onClick={() => {
              if (!busy) {
                picker.current?.click();
              }
            }}
          >
            {addLabel}
          </Button>
          {addHelp === undefined ? null : (
            <p className={FILE_UPLOAD_HELP_CLASSES}>{addHelp}</p>
          )}
        </div>
      )}
    </div>
  );
}
