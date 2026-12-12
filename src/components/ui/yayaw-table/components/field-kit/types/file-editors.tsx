"use client";

import { FileIcon, ImageOff, Library, Link2, Upload, X } from "lucide-react";
import { type DragEvent, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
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
        className={cn(
          "flex items-center justify-center gap-1 rounded-md border border-dashed bg-muted text-muted-foreground text-xs",
          className
        )}
        data-image-fallback=""
        role="img"
        aria-label={`${alt} – ${label("types.previewUnavailable")}`}
      >
        <ImageOff aria-hidden="true" className="size-4" />
      </span>
    );
  }
  return (
    // biome-ignore lint/performance/noImgElement: registry components stay framework-agnostic.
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

/**
 * Files or one image: drop or pick (type and size checked), sent with the
 * host's `upload` action, picked from the host's `library`, or added by
 * link; each file previewed, replaced or removed.
 */
export function FileEditor(props: FieldTypeEditorBaseProps & { image?: boolean }) {
  const { options, value, onValueChange, image } = props;
  const label = useFieldTypeLabel();
  const inputId = useId();
  const statusId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<Status>();
  const [link, setLink] = useState("");
  const [library, setLibrary] = useState<{ items: FileValue[]; error?: boolean } | null>(null);
  const files = fileValues(value);
  const multiple = !image && options.multiple === true;
  const { locale } = useFieldTranslate();
  useEffect(() => () => request.current?.abort(), []);
  const store = (next: FileValue[]) => {
    if (image) {
      const first = next.at(-1);
      onValueChange(first ? (options.storeFileValue ? first : first.url) : null);
      return;
    }
    if (multiple) {
      onValueChange(next.length ? next : null);
    } else {
      onValueChange(next.at(-1) ?? null);
    }
  };
  const add = (added: FileValue[]) => store(multiple ? [...files, ...added] : added);
  const upload = async (picked: File[]) => {
    const checked: File[] = [];
    for (const file of picked) {
      const problem = fileProblem(file, options);
      if (problem) {
        setStatus({
          kind: "error",
          text:
            problem === "type"
              ? label("types.fileType", { name: file.name, accept: options.accept ?? "" })
              : label("types.fileSize", {
                  name: file.name,
                  size: formatFileSize(options.maxSize ?? 0, locale),
                }),
        });
        return;
      }
      checked.push(file);
    }
    const max = multiple ? options.maxFiles : 1;
    if (multiple && max !== undefined && files.length + checked.length > max) {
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
        setStatus({ kind: "progress", text: label("types.uploading", { name: file.name }) });
        // biome-ignore lint/nursery/noAwaitInLoop: files are sent one after another so progress names each.
        const result = await options.upload(file, { signal: controller.signal, row: props.row });
        uploaded.push(
          typeof result === "string"
            ? { url: result, name: file.name, size: file.size, type: file.type }
            : { size: file.size, type: file.type, ...result }
        );
      }
      if (!controller.signal.aborted) {
        add(uploaded);
        setStatus(undefined);
      }
    } catch {
      if (!controller.signal.aborted) {
        setStatus({
          kind: "error",
          text: label("types.uploadFailed", { name: checked[uploaded.length]?.name ?? "" }),
        });
      }
    }
  };
  const onDrop = async (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!props.disabled) {
      await upload([...event.dataTransfer.files]);
    }
  };
  const addLink = () => {
    const url = link.trim();
    if (!url) {
      return;
    }
    if (!safeFileUrl(url)) {
      setStatus({ kind: "error", text: label("types.invalidUrl") });
      return;
    }
    setStatus(undefined);
    setLink("");
    add(fileValues(url));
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
      setLibrary({ items: await options.library("", { signal: controller.signal, row: props.row }) });
    } catch {
      setLibrary({ items: [], error: true });
    }
  };
  const remove = (index: number) => store(files.filter((_, position) => position !== index));
  const canUpload = Boolean(options.upload);
  const busy = status?.kind === "progress";
  return (
    <div
      className="flex flex-col gap-2"
      data-field-type={image ? "image" : "file"}
      data-slot="field-type-editor"
    >
      {files.length ? (
        <ul className="flex flex-col gap-1.5" aria-label={props.label}>
          {files.map((file, index) => (
            <li className="flex items-center gap-2 rounded-md border p-1.5" data-file-item={file.name} key={`${file.url}-${file.name}`}>
              {image || isImageFile(file) ? (
                <ImagePreview alt={file.name} className="size-12 shrink-0" url={file.url} />
              ) : (
                <FileIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              )}
              <span className="min-w-0 flex-1 truncate text-sm">
                {safeFileUrl(file.url) ? (
                  <a className="underline-offset-2 hover:underline" href={file.url} rel="noopener noreferrer" target="_blank">
                    {file.name}
                  </a>
                ) : (
                  file.name
                )}
                {file.size ? (
                  <span className="ml-1 text-muted-foreground text-xs">{formatFileSize(file.size, locale)}</span>
                ) : null}
              </span>
              {canUpload && !multiple ? (
                <Button
                  disabled={props.disabled || busy}
                  onClick={() => picker.current?.click()}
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
                disabled={props.disabled || busy}
                onClick={() => remove(index)}
                size="icon"
                type="button"
                variant="ghost"
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {canUpload && (multiple || files.length === 0) ? (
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
          {options.maxSize ? (
            <span className="text-xs">≤ {formatFileSize(options.maxSize, locale)}</span>
          ) : null}
        </label>
      ) : null}
      <input
        accept={options.accept ?? (image ? "image/*" : undefined)}
        aria-describedby={[props.describedBy, status && statusId].filter(Boolean).join(" ") || undefined}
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
        <div className="flex min-w-48 flex-1 gap-1">
          <Input
            aria-describedby={props.describedBy}
            aria-invalid={props.invalid || undefined}
            aria-label={label(image ? "types.imageUrl" : "types.fileUrl")}
            disabled={props.disabled || busy}
            id={props.id}
            inputMode="url"
            onChange={(event) => setLink(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
                addLink();
              }
            }}
            placeholder="https://"
            type="url"
            value={link}
          />
          <Button
            aria-label={label("types.addLink")}
            disabled={props.disabled || busy || !link.trim()}
            onClick={addLink}
            size="icon"
            type="button"
            variant="outline"
          >
            <Link2 aria-hidden="true" />
          </Button>
        </div>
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
        <ul aria-label={label("types.library")} className="grid max-h-56 grid-cols-3 gap-2 overflow-auto rounded-md border p-2">
          {library.items.map((item) => (
            <li key={`${item.url}-${item.name}`}>
              <button
                className="flex w-full flex-col items-center gap-1 rounded-md p-1 text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                data-library-item={item.name}
                onClick={() => {
                  add([item]);
                  setLibrary(null);
                }}
                type="button"
              >
                {isImageFile(item) ? (
                  <ImagePreview alt={item.name} className="size-14" url={item.url} />
                ) : (
                  <FileIcon aria-hidden="true" className="size-6 text-muted-foreground" />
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
      ) : null}
      {status ? (
        <p
          className={cn("text-xs", status.kind === "error" ? "text-destructive" : "text-muted-foreground")}
          id={statusId}
          role={status.kind === "error" ? "alert" : "status"}
        >
          {status.text}
        </p>
      ) : null}
    </div>
  );
}
