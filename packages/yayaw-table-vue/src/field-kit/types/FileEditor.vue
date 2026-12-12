<script setup lang="ts">
import { FileIcon, Library, Link2, Upload, X } from "lucide-vue-next";
import { computed, onBeforeUnmount, ref, useId, useTemplateRef } from "vue";
import {
  type FileValue,
  fileProblem,
  fileValues,
  formatFileSize,
  isImageFile,
} from "../../field-types/collections";
import { safeFileUrl } from "../../field-types/registry";
import ImagePreview from "./ImagePreview.vue";
import {
  describedByIds,
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
  useFieldTypeLanguage,
} from "./use-field-type";

/**
 * Files or one image: drop or pick (type and size checked), sent with the
 * host's `upload` action, picked from the host's `library`, or added by
 * link; each file previewed, replaced or removed. The React `FileEditor`.
 */
const props = defineProps<FieldTypeEditorBaseProps & { image?: boolean }>();
const emit = defineEmits<{ change: [value: unknown] }>();
const t = useFieldTypeLabel();
const language = useFieldTypeLanguage();
const baseId = `yayaw-file-${useId()}`;
const inputId = `${baseId}-input`;
const statusId = `${baseId}-status`;
const picker = useTemplateRef<HTMLInputElement>("picker");
const options = computed(() => props.options ?? {});
const dragging = ref(false);
const status = ref<{ kind: "error" | "progress"; text: string }>();
const link = ref("");
const library = ref<{ items: FileValue[]; error?: boolean }>();
let request: AbortController | undefined;
onBeforeUnmount(() => request?.abort());
const files = computed(() => fileValues(props.value));
const multiple = computed(() => !props.image && options.value.multiple === true);
const canUpload = computed(() => Boolean(options.value.upload));
const busy = computed(() => status.value?.kind === "progress");
const size = (bytes: number): string =>
  formatFileSize(bytes, language.value.locale);

const store = (next: FileValue[]): void => {
  const last = next.at(-1);
  if (props.image) {
    if (!last) {
      emit("change", null);
      return;
    }
    emit("change", options.value.storeFileValue ? last : last.url);
    return;
  }
  if (multiple.value) {
    emit("change", next.length ? next : null);
  } else {
    emit("change", last ?? null);
  }
};
const add = (added: FileValue[]): void =>
  store(multiple.value ? [...files.value, ...added] : added);

const problemText = (file: File): string | undefined => {
  const problem = fileProblem(file, options.value);
  if (problem === "type") {
    return t("types.fileType", {
      name: file.name,
      accept: options.value.accept ?? "",
    });
  }
  if (problem === "size") {
    return t("types.fileSize", {
      name: file.name,
      size: size(options.value.maxSize ?? 0),
    });
  }
  return;
};
const send = async (
  checked: File[],
  controller: AbortController
): Promise<FileValue[]> => {
  const upload = options.value.upload;
  const uploaded: FileValue[] = [];
  if (!upload) {
    return uploaded;
  }
  for (const file of checked) {
    status.value = {
      kind: "progress",
      text: t("types.uploading", { name: file.name }),
    };
    try {
      // Files are sent one after another so the progress names each one.
      // biome-ignore lint/nursery/noAwaitInLoop: sequential uploads on purpose.
      const result = await upload(file, {
        signal: controller.signal,
        row: props.row,
      });
      uploaded.push(
        typeof result === "string"
          ? { url: result, name: file.name, size: file.size, type: file.type }
          : { size: file.size, type: file.type, ...result }
      );
    } catch {
      throw new Error(file.name);
    }
  }
  return uploaded;
};
const upload = async (picked: File[]): Promise<void> => {
  for (const file of picked) {
    const problem = problemText(file);
    if (problem) {
      status.value = { kind: "error", text: problem };
      return;
    }
  }
  const max = options.value.maxFiles;
  if (
    multiple.value &&
    max !== undefined &&
    files.value.length + picked.length > max
  ) {
    status.value = { kind: "error", text: t("types.fileCount", { max }) };
    return;
  }
  if (!canUpload.value) {
    return;
  }
  request?.abort();
  const controller = new AbortController();
  request = controller;
  try {
    const uploaded = await send(picked, controller);
    if (!controller.signal.aborted) {
      add(uploaded);
      status.value = undefined;
    }
  } catch (cause) {
    if (!controller.signal.aborted) {
      status.value = {
        kind: "error",
        text: t("types.uploadFailed", {
          name: cause instanceof Error ? cause.message : "",
        }),
      };
    }
  }
};
const onDrop = async (event: DragEvent): Promise<void> => {
  dragging.value = false;
  if (!props.disabled) {
    await upload([...(event.dataTransfer?.files ?? [])]);
  }
};
const onPick = async (event: Event): Promise<void> => {
  const input = event.target as HTMLInputElement;
  const picked = [...(input.files ?? [])];
  input.value = "";
  await upload(picked);
};
const addLink = (): void => {
  const url = link.value.trim();
  if (!url) {
    return;
  }
  if (!safeFileUrl(url)) {
    status.value = { kind: "error", text: t("types.invalidUrl") };
    return;
  }
  status.value = undefined;
  link.value = "";
  add(fileValues(url));
};
const toggleLibrary = async (): Promise<void> => {
  const load = options.value.library;
  if (!load) {
    return;
  }
  if (library.value) {
    library.value = undefined;
    return;
  }
  const controller = new AbortController();
  try {
    library.value = {
      items: await load("", { signal: controller.signal, row: props.row }),
    };
  } catch {
    library.value = { items: [], error: true };
  }
};
const pickFromLibrary = (item: FileValue): void => {
  add([item]);
  library.value = undefined;
};
const remove = (index: number): void =>
  store(files.value.filter((_, position) => position !== index));
</script>

<template>
  <div class="yayaw-field-type" :data-field-type="image ? 'image' : 'file'" data-slot="field-type-editor">
    <ul v-if="files.length" class="yayaw-file-list" :aria-label="label">
      <li v-for="(file, index) in files" :key="`${file.url}-${file.name}`" class="yayaw-file-item" :data-file-item="file.name">
        <ImagePreview v-if="image || isImageFile(file)" :url="file.url" :alt="file.name" />
        <FileIcon v-else :size="20" aria-hidden="true" class="yayaw-help" />
        <span class="yayaw-file-name">
          <a v-if="safeFileUrl(file.url)" :href="file.url" target="_blank" rel="noopener noreferrer">{{ file.name }}</a>
          <template v-else>{{ file.name }}</template>
          <span v-if="file.size" class="yayaw-help"> {{ size(file.size) }}</span>
        </span>
        <button
          v-if="canUpload && !multiple"
          type="button"
          class="yayaw-button yayaw-button-ghost"
          :disabled="disabled || busy"
          @click="picker?.click()"
        >
          {{ t("types.replace") }}
        </button>
        <button
          type="button"
          class="yayaw-button yayaw-button-ghost yayaw-field-type-icon"
          data-file-remove=""
          :aria-label="t('types.removeItem', { item: file.name })"
          :disabled="disabled || busy"
          @click="remove(index)"
        >
          <X :size="16" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <label
      v-if="canUpload && (multiple || !files.length)"
      class="yayaw-dropzone"
      data-dropzone=""
      :data-dragging="dragging ? '' : undefined"
      :for="inputId"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <Upload :size="20" aria-hidden="true" />
      {{ t(image ? "types.dropImage" : "types.dropFiles") }}
      <span v-if="options.maxSize" class="yayaw-help">≤ {{ size(options.maxSize) }}</span>
    </label>
    <input
      :id="inputId"
      ref="picker"
      type="file"
      class="yayaw-sr-only"
      :accept="options.accept ?? (image ? 'image/*' : undefined)"
      :multiple="multiple"
      :aria-label="t(image ? 'types.chooseImage' : 'types.chooseFile')"
      :aria-describedby="describedByIds(describedBy, status && statusId)"
      :disabled="disabled || !canUpload || busy"
      :tabindex="canUpload ? 0 : -1"
      @change="onPick"
    />
    <div class="yayaw-field-type-row yayaw-field-type-wrap">
      <div class="yayaw-field-type-row yayaw-field-type-grow">
        <input
          :id="id"
          v-model="link"
          type="url"
          inputmode="url"
          class="yayaw-input"
          placeholder="https://"
          :aria-label="t(image ? 'types.imageUrl' : 'types.fileUrl')"
          :aria-describedby="describedBy"
          :aria-invalid="invalid ? true : undefined"
          :disabled="disabled || busy"
          @keydown.enter.prevent.stop="addLink"
        />
        <button
          type="button"
          class="yayaw-button yayaw-button-outline yayaw-field-type-icon"
          :aria-label="t('types.addLink')"
          :disabled="disabled || busy || !link.trim()"
          @click="addLink"
        >
          <Link2 :size="16" aria-hidden="true" />
        </button>
      </div>
      <button
        v-if="options.library"
        type="button"
        class="yayaw-button yayaw-button-outline"
        data-file-library=""
        :aria-expanded="Boolean(library)"
        :disabled="disabled || busy"
        @click="toggleLibrary"
      >
        <Library :size="16" aria-hidden="true" />
        {{ t("types.library") }}
      </button>
    </div>
    <ul v-if="library" class="yayaw-file-library" :aria-label="t('types.library')">
      <li v-for="item in library.items" :key="`${item.url}-${item.name}`">
        <button type="button" class="yayaw-file-library-item" :data-library-item="item.name" @click="pickFromLibrary(item)">
          <ImagePreview v-if="isImageFile(item)" :url="item.url" :alt="item.name" :size="56" />
          <FileIcon v-else :size="24" aria-hidden="true" />
          <span class="yayaw-file-name">{{ item.name }}</span>
        </button>
      </li>
      <li v-if="!library.items.length" class="yayaw-help">
        {{ t(library.error ? "types.libraryFailed" : "types.libraryEmpty") }}
      </li>
    </ul>
    <p
      v-if="status"
      :id="statusId"
      :class="status.kind === 'error' ? 'yayaw-field-error' : 'yayaw-help'"
      :role="status.kind === 'error' ? 'alert' : 'status'"
    >
      {{ status.text }}
    </p>
  </div>
</template>
