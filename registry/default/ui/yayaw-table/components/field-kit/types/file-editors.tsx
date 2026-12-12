"use client";

import { FileIcon, ImageOff, Library, Link2, Upload, X } from "lucide-react";
import { type DragEvent, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  type FileValue,
  fileProblem,
  fileValues,
  formatFileSize,
  isImageFile,
} from "../../../utils/field-types/collections";
import { safeFileUrl } from "../../../utils/field-types/registry";
import { useFieldTranslate } from "../use-field-editor";
import {
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
} from "./use-field-type";

/** An image preview that says so when the image does not load. */
export function ImagePreview({
  url,
  alt,
  className,
}: {
  url: string;
  alt: string;
  className?: string;
}) {
  const label = useFieldTypeLabel();
  const [failed, setFailed] = useState<string>();
  if (failed === url || !safeFileUrl(url)) {
    return (
      <span
        aria-label={`${alt} – ${label("types.previewUnavailable")}`}
        className={cn(
          "flex items-center justify-center gap-1 rounded-md border border-dashed bg-muted text-muted-foreground text-xs",
          className
        )}
        data-image-fallback=""
        role="img"
      >
        <ImageOff aria-hidden="true" className="size-4" />
      </span>
    );
  }
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: onError swaps broken media to the fallback.
    <img
      alt={alt}
      className={cn("rounded-md border object-cover", className)}
      data-image-preview=""
      height={64}
      onError={() => setFailed(url)}
      src={url}
      width={64}
    />
  );
}

type Status = { kind: "error" | "progress"; text: string } | undefined;

type FieldTypeLabel = ReturnType<typeof useFieldTypeLabel>;

/** The message for the first picked file that breaks the type or size rule. */
const pickedFileProblem = (
  picked: File[],
  options: { accept?: string; maxSize?: number },
  label: FieldTypeLabel,
  locale: string | undefined
) => {
  for (const file of picked) {
    const problem = fileProblem(file, options);
    if (problem === "type") {
      return label("types.fileType", {
        name: file.name,
        accept: options.accept ?? "",
      });
    }
    if (problem === "size") {
      return label("types.fileSize", {
        name: file.name,
        size: formatFileSize(options.maxSize ?? 0, locale),
      });
    }
  }
  return;
};

const uploadedFile = (result: string | FileValue, file: File): FileValue =>
  typeof result === "string"
    ? { url: result, name: file.name, size: file.size, type: file.type }
    : { size: file.size, type: file.type, ...result };

/** What the field stores: a link or file value for an image, a list or one file otherwise. */
const storedFiles = (
  next: FileValue[],
  mode: { image?: boolean; multiple: boolean; storeFileValue?: boolean }
): unknown => {
  const last = next.at(-1) ?? null;
  if (mode.multiple) {
    return next.length ? next : null;
  }
  if (mode.image && last && !mode.storeFileValue) {
    return last.url;
  }
  return last;
};

interface LibraryState {
  items: FileValue[];
  error?: boolean;
}

/** The picked files: previewed, linked, replaced or removed. */
function FileItems({
  files,
  image,
  label: listLabel,
  disabled,
  busy,
  onReplace,
  onRemove,
}: {
  files: FileValue[];
  image?: boolean;
  label: string;
  disabled?: boolean;
  busy: boolean;
  onReplace?: () => void;
  onRemove: (index: number) => void;
}) {
  const label = useFieldTypeLabel();
  const { locale } = useFieldTranslate();
  if (files.length === 0) {
    return null;
  }
  return (
    <ul aria-label={listLabel} className="flex flex-col gap-1.5">
      {files.map((file, index) => (
        <li
          className="flex items-center gap-2 rounded-md border p-1.5"
          data-file-item={file.name}
          key={`${file.url}-${file.name}`}
        >
          {image || isImageFile(file) ? (
            <ImagePreview
              alt={file.name}
              className="size-12 shrink-0"
              url={file.url}
            />
          ) : (
            <FileIcon
              aria-hidden="true"
              className="size-5 shrink-0 text-muted-foreground"
            />
          )}
          <span className="min-w-0 flex-1 truncate text-sm">
            {safeFileUrl(file.url) ? (
              <a
                className="underline-offset-2 hover:underline"
                href={file.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                {file.name}
              </a>
            ) : (
              file.name
            )}
            {file.size ? (
              <span className="ml-1 text-muted-foreground text-xs">
                {formatFileSize(file.size, locale)}
              </span>
            ) : null}
          </span>
          {onReplace ? (
            <Button
              disabled={disabled || busy}
              onClick={onReplace}
              size="sm"
              type="button"
              variant="ghost"
            >
              {label("types.replace")}
            </Button>
          ) : null}
          <Button
            aria-label={label("types.removeItem", { item: file.name })}
            className="max-sm:size-11"
            data-file-remove=""
            disabled={disabled || busy}
            onClick={() => onRemove(index)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <X aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** The host's stored files, picked with a button each. */
function FileLibrary({
  library,
  onPick,
}: {
  library: LibraryState;
  onPick: (item: FileValue) => void;
}) {
  const label = useFieldTypeLabel();
  return (
    <ul
      aria-label={label("types.library")}
      className="grid max-h-56 grid-cols-3 gap-2 overflow-auto rounded-md border p-2"
    >
      {library.items.map((item) => (
        <li key={`${item.url}-${item.name}`}>
          <button
            className="flex w-full flex-col items-center gap-1 rounded-md p-1 text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            data-library-item={item.name}
            onClick={() => onPick(item)}
            type="button"
          >
            {isImageFile(item) ? (
              <ImagePreview
                alt={item.name}
                className="size-14"
                url={item.url}
              />
            ) : (
              <FileIcon
                aria-hidden="true"
                className="size-6 text-muted-foreground"
              />
            )}
            <span className="w-full truncate">{item.name}</span>
          </button>
        </li>
      ))}
      {library.items.length === 0 ? (
        <li className="col-span-3 text-muted-foreground text-sm">
          {label(library.error ? "types.libraryFailed" : "types.libraryEmpty")}
        </li>
      ) : null}
    </ul>
  );
}

/** Upload progress, or the reason a file was refused. */
function FileStatus({
  id,
  status,
}: {
  id: string;
  status: NonNullable<Status>;
}) {
  const error = status.kind === "error";
  return (
    <p
      className={cn(
        "text-xs",
        error ? "text-destructive" : "text-muted-foreground"
      )}
      id={id}
      role={error ? "alert" : "status"}
    >
      {status.text}
    </p>
  );
}

/** The drop area; the labelled file input behind it is the keyboard path. */
function FileDropzone({
  inputId,
  image,
  maxSize,
  disabled,
  onFiles,
}: {
  inputId: string;
  image?: boolean;
  maxSize?: number;
  disabled?: boolean;
  onFiles: (files: File[]) => Promise<void>;
}) {
  const label = useFieldTypeLabel();
  const { locale } = useFieldTranslate();
  const [dragging, setDragging] = useState(false);
  const onDrop = async (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!disabled) {
      await onFiles([...event.dataTransfer.files]);
    }
  };
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: dropping is a shortcut; the labelled file input is the keyboard path.
    <label
      className={cn(
        "flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed p-3 text-center text-muted-foreground text-sm focus-within:ring-3 focus-within:ring-ring/50",
        dragging && "border-ring bg-muted"
      )}
      data-dropzone=""
      htmlFor={inputId}
      onDragLeave={() => setDragging(false)}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDrop={onDrop}
    >
      <Upload aria-hidden="true" className="size-5" />
      {label(image ? "types.dropImage" : "types.dropFiles")}
      {maxSize ? (
        <span className="text-xs">≤ {formatFileSize(maxSize, locale)}</span>
      ) : null}
    </label>
  );
}

/** A link typed by hand; Enter or the button adds it. */
function FileLinkInput({
  id,
  describedBy,
  invalid,
  disabled,
  image,
  onAdd,
}: {
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
  image?: boolean;
  onAdd: (url: string) => boolean;
}) {
  const label = useFieldTypeLabel();
  const [link, setLink] = useState("");
  const submit = () => {
    const url = link.trim();
    if (url && onAdd(url)) {
      setLink("");
    }
  };
  return (
    <div className="flex min-w-48 flex-1 gap-1">
      <Input
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-label={label(image ? "types.imageUrl" : "types.fileUrl")}
        disabled={disabled}
        id={id}
        inputMode="url"
        onChange={(event) => setLink(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            submit();
          }
        }}
        placeholder="https://"
        type="url"
        value={link}
      />
      <Button
        aria-label={label("types.addLink")}
        disabled={disabled || !link.trim()}
        onClick={submit}
        size="icon"
        type="button"
        variant="outline"
      >
        <Link2 aria-hidden="true" />
      </Button>
    </div>
  );
}

/**
 * Files or one image: drop or pick (type and size checked), sent with the
 * host's `upload` action, picked from the host's `library`, or added by
 * link; each file previewed, replaced or removed.
 */
export function FileEditor(
  props: FieldTypeEditorBaseProps & { image?: boolean }
) {
  const { options, value, onValueChange, image } = props;
  const label = useFieldTypeLabel();
  const inputId = useId();
  const statusId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<Status>();
  const [library, setLibrary] = useState<LibraryState | null>(null);
  const files = fileValues(value);
  const multiple = !image && options.multiple === true;
  const { locale } = useFieldTranslate();
  useEffect(() => () => request.current?.abort(), []);
  const store = (next: FileValue[]) =>
    onValueChange(
      storedFiles(next, {
        image,
        multiple,
        storeFileValue: options.storeFileValue,
      })
    );
  const add = (added: FileValue[]) =>
    store(multiple ? [...files, ...added] : added);
  const upload = async (picked: File[]) => {
    const problem = pickedFileProblem(picked, options, label, locale);
    if (problem) {
      setStatus({ kind: "error", text: problem });
      return;
    }
    const checked = picked;
    const max = multiple ? options.maxFiles : undefined;
    if (max !== undefined && files.length + checked.length > max) {
      setStatus({ kind: "error", text: label("types.fileCount", { max }) });
      return;
    }
    if (!options.upload) {
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const uploaded: FileValue[] = [];
    try {
      for (const file of checked) {
        setStatus({
          kind: "progress",
          text: label("types.uploading", { name: file.name }),
        });
        // Files are sent one after another so the progress names each.
        const result = await options.upload(file, {
          signal: controller.signal,
          row: props.row,
        });
        uploaded.push(uploadedFile(result, file));
      }
      if (!controller.signal.aborted) {
        add(uploaded);
        setStatus(undefined);
      }
    } catch {
      if (!controller.signal.aborted) {
        setStatus({
          kind: "error",
          text: label("types.uploadFailed", {
            name: checked[uploaded.length]?.name ?? "",
          }),
        });
      }
    }
  };
  const addLink = (url: string) => {
    if (!safeFileUrl(url)) {
      setStatus({ kind: "error", text: label("types.invalidUrl") });
      return false;
    }
    setStatus(undefined);
    add(fileValues(url));
    return true;
  };
  const openLibrary = async () => {
    if (!options.library) {
      return;
    }
    if (library) {
      setLibrary(null);
      return;
    }
    const controller = new AbortController();
    try {
      setLibrary({
        items: await options.library("", {
          signal: controller.signal,
          row: props.row,
        }),
      });
    } catch {
      setLibrary({ items: [], error: true });
    }
  };
  const remove = (index: number) =>
    store(files.filter((_, position) => position !== index));
  const canUpload = Boolean(options.upload);
  const busy = status?.kind === "progress";
  return (
    <div
      className="flex flex-col gap-2"
      data-field-type={image ? "image" : "file"}
      data-slot="field-type-editor"
    >
      <FileItems
        busy={busy}
        disabled={props.disabled}
        files={files}
        image={image}
        label={props.label}
        onRemove={remove}
        onReplace={
          canUpload && !multiple ? () => picker.current?.click() : undefined
        }
      />
      {canUpload && (multiple || files.length === 0) ? (
        <FileDropzone
          disabled={props.disabled}
          image={image}
          inputId={inputId}
          maxSize={options.maxSize}
          onFiles={upload}
        />
      ) : null}
      <input
        accept={options.accept ?? (image ? "image/*" : undefined)}
        aria-describedby={
          [props.describedBy, status && statusId].filter(Boolean).join(" ") ||
          undefined
        }
        aria-label={label(image ? "types.chooseImage" : "types.chooseFile")}
        className="sr-only"
        disabled={props.disabled || !canUpload || busy}
        id={inputId}
        multiple={multiple}
        onChange={async (event) => {
          const picked = [...(event.target.files ?? [])];
          event.target.value = "";
          await upload(picked);
        }}
        ref={picker}
        tabIndex={canUpload ? 0 : -1}
        type="file"
      />
      <div className="flex flex-wrap gap-2">
        <FileLinkInput
          describedBy={props.describedBy}
          disabled={props.disabled || busy}
          id={props.id}
          image={image}
          invalid={props.invalid}
          onAdd={addLink}
        />
        {options.library ? (
          <Button
            aria-expanded={Boolean(library)}
            className="gap-1"
            data-file-library=""
            disabled={props.disabled || busy}
            onClick={openLibrary}
            size="sm"
            type="button"
            variant="outline"
          >
            <Library aria-hidden="true" />
            {label("types.library")}
          </Button>
        ) : null}
      </div>
      {library ? (
        <FileLibrary
          library={library}
          onPick={(item) => {
            add([item]);
            setLibrary(null);
          }}
        />
      ) : null}
      {status ? <FileStatus id={statusId} status={status} /> : null}
    </div>
  );
}
