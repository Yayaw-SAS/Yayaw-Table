/**
 * Labels of the field types (money, ranges, files, rich text…), in English
 * and French. Hosts override any key through their translations, as for
 * the field kit's own labels (`fieldLabel`).
 */

import type { FieldTranslate } from "../field-kit";

const FIELD_TYPE_LABELS = {
  "types.amount": { en: "Amount", fr: "Montant" },
  "types.currency": { en: "Currency", fr: "Devise" },
  "types.pickCurrency": { en: "Pick a currency", fr: "Choisissez une devise" },
  "types.invalidCurrency": {
    en: "Currency not allowed: {currency}",
    fr: "Devise non autorisée : {currency}",
  },
  "types.percentRange": {
    en: "A percentage is between 0 and 100",
    fr: "Un pourcentage est compris entre 0 et 100",
  },
  "types.unit": { en: "Unit", fr: "Unité" },
  "types.value": { en: "Value", fr: "Valeur" },
  "types.min": { en: "Minimum", fr: "Minimum" },
  "types.max": { en: "Maximum", fr: "Maximum" },
  "types.rangeOrder": {
    en: "The minimum must not exceed the maximum",
    fr: "Le minimum ne doit pas dépasser le maximum",
  },
  "types.from": { en: "From {value}", fr: "À partir de {value}" },
  "types.upTo": { en: "Up to {value}", fr: "Jusqu’à {value}" },
  "types.kindAmount": { en: "Amount", fr: "Montant" },
  "types.kindPercent": { en: "Percentage", fr: "Pourcentage" },
  "types.kindToggle": {
    en: "Amount or percentage",
    fr: "Montant ou pourcentage",
  },
  "types.start": { en: "Start", fr: "Début" },
  "types.end": { en: "End", fr: "Fin" },
  "types.dateOrder": {
    en: "The end must not be before the start",
    fr: "La fin ne doit pas précéder le début",
  },
  "types.pickRange": { en: "Pick the dates", fr: "Choisir les dates" },
  "types.date": { en: "Date", fr: "Date" },
  "types.time": { en: "Time", fr: "Heure" },
  "types.invalidTime": {
    en: "Enter a time such as 14:30",
    fr: "Saisissez une heure comme 14:30",
  },
  "types.timeZone": { en: "Time zone", fr: "Fuseau horaire" },
  "types.searchTimeZone": {
    en: "Search a time zone",
    fr: "Rechercher un fuseau",
  },
  "types.unknownTimeZone": {
    en: "Unknown time zone",
    fr: "Fuseau horaire inconnu",
  },
  "types.timeGap": {
    en: "{time} does not exist on that day in {zone} (clocks go forward): {shifted} is used",
    fr: "{time} n’existe pas ce jour-là à {zone} (passage à l’heure d’été) : {shifted} est retenue",
  },
  "types.timeOverlap": {
    en: "{time} happens twice on that day in {zone} (clocks go back): choose which one",
    fr: "{time} existe deux fois ce jour-là à {zone} (passage à l’heure d’hiver) : choisissez laquelle",
  },
  "types.earlier": { en: "First ({offset})", fr: "La première ({offset})" },
  "types.later": { en: "Second ({offset})", fr: "La seconde ({offset})" },
  "types.color": { en: "Color", fr: "Couleur" },
  "types.themeColors": { en: "Theme colors", fr: "Couleurs du thème" },
  "types.customColor": { en: "Custom color", fr: "Couleur personnalisée" },
  "types.hex": { en: "Hex code", fr: "Code hexadécimal" },
  "types.invalidColor": {
    en: "Enter a color as #rrggbb",
    fr: "Saisissez une couleur au format #rrggbb",
  },
  "types.colorToken.primary": { en: "Primary", fr: "Principale" },
  "types.colorToken.chart-1": { en: "Color 1", fr: "Couleur 1" },
  "types.colorToken.chart-2": { en: "Color 2", fr: "Couleur 2" },
  "types.colorToken.chart-3": { en: "Color 3", fr: "Couleur 3" },
  "types.colorToken.chart-4": { en: "Color 4", fr: "Couleur 4" },
  "types.colorToken.chart-5": { en: "Color 5", fr: "Couleur 5" },
  "types.colorToken.destructive": { en: "Alert", fr: "Alerte" },
  "types.colorToken.muted-foreground": { en: "Gray", fr: "Gris" },
  "types.dropFiles": {
    en: "Drop files here or choose them",
    fr: "Déposez des fichiers ici ou choisissez-les",
  },
  "types.dropImage": {
    en: "Drop an image here or choose it",
    fr: "Déposez une image ici ou choisissez-la",
  },
  "types.chooseFile": { en: "Choose a file", fr: "Choisir un fichier" },
  "types.chooseImage": { en: "Choose an image", fr: "Choisir une image" },
  "types.replace": { en: "Replace", fr: "Remplacer" },
  "types.remove": { en: "Remove", fr: "Retirer" },
  "types.removeItem": { en: "Remove {item}", fr: "Retirer {item}" },
  "types.uploading": { en: "Uploading {name}…", fr: "Envoi de {name}…" },
  "types.uploadFailed": {
    en: "{name} could not be uploaded",
    fr: "{name} n’a pas pu être envoyé",
  },
  "types.fileType": {
    en: "{name}: this file type is not accepted ({accept})",
    fr: "{name} : ce type de fichier n’est pas accepté ({accept})",
  },
  "types.fileSize": {
    en: "{name} is larger than {size}",
    fr: "{name} dépasse {size}",
  },
  "types.fileCount": {
    en: "{max} files at most",
    fr: "{max} fichiers au maximum",
  },
  "types.library": { en: "Library", fr: "Bibliothèque" },
  "types.libraryEmpty": {
    en: "Nothing in the library",
    fr: "Rien dans la bibliothèque",
  },
  "types.libraryFailed": {
    en: "The library could not be loaded",
    fr: "La bibliothèque n’a pas pu être chargée",
  },
  "types.imageUrl": { en: "Image link", fr: "Lien de l’image" },
  "types.fileUrl": { en: "File link", fr: "Lien du fichier" },
  "types.addLink": { en: "Add the link", fr: "Ajouter le lien" },
  "types.invalidUrl": {
    en: "Enter a link starting with https://",
    fr: "Saisissez un lien commençant par https://",
  },
  "types.previewUnavailable": {
    en: "Preview unavailable",
    fr: "Aperçu indisponible",
  },
  "types.preview": { en: "Preview", fr: "Aperçu" },
  "types.bold": { en: "Bold", fr: "Gras" },
  "types.italic": { en: "Italic", fr: "Italique" },
  "types.underline": { en: "Underline", fr: "Souligné" },
  "types.bulletList": { en: "Bulleted list", fr: "Liste à puces" },
  "types.numberedList": { en: "Numbered list", fr: "Liste numérotée" },
  "types.link": { en: "Link", fr: "Lien" },
  "types.linkPrompt": { en: "Link address", fr: "Adresse du lien" },
  "types.formatting": { en: "Formatting", fr: "Mise en forme" },
  "types.tooLong": {
    en: "{max} characters at most",
    fr: "{max} caractères au maximum",
  },
  "types.insertVariable": {
    en: "Insert a variable",
    fr: "Insérer une variable",
  },
  "types.variables": { en: "Variables", fr: "Variables" },
  "types.unknownVariable": {
    en: "Unknown variable: {names}",
    fr: "Variable inconnue : {names}",
  },
  "types.pasteHint": {
    en: "Paste one item per line (commas and semicolons also separate them)",
    fr: "Collez un élément par ligne (virgules et points-virgules séparent aussi)",
  },
  "types.itemCount": {
    en: "{count} items",
    fr: "{count} éléments",
  },
  "types.itemCountOne": { en: "1 item", fr: "1 élément" },
  "types.duplicatesRemoved": {
    en: "{count} duplicates removed",
    fr: "{count} doublons retirés",
  },
  "types.invalidItems": {
    en: "Invalid lines: {items}",
    fr: "Lignes invalides : {items}",
  },
  "types.tooManyItems": {
    en: "{max} items at most",
    fr: "{max} éléments au maximum",
  },
  "types.moveUp": { en: "Move {item} up", fr: "Monter {item}" },
  "types.moveDown": { en: "Move {item} down", fr: "Descendre {item}" },
  "types.dragHandle": {
    en: "Drag to reorder {item}",
    fr: "Glisser pour déplacer {item}",
  },
  "types.reorderHint": {
    en: "Drag, or use Alt + arrow keys, to reorder",
    fr: "Glissez, ou utilisez Alt + flèches, pour réordonner",
  },
  "types.primary": { en: "Primary", fr: "Principal" },
  "types.makePrimary": {
    en: "Make {item} primary",
    fr: "Définir {item} comme principal",
  },
  "types.addChoice": { en: "Add…", fr: "Ajouter…" },
  "types.noChoices": { en: "Nothing selected", fr: "Aucune sélection" },
  "types.inferring": {
    en: "Reading the link…",
    fr: "Lecture du lien…",
  },
  "types.inferred": {
    en: "{count} fields filled from the link",
    fr: "{count} champs remplis à partir du lien",
  },
  "types.inferredOne": {
    en: "1 field filled from the link",
    fr: "1 champ rempli à partir du lien",
  },
  "types.inferFailed": {
    en: "Nothing could be read from this link",
    fr: "Rien n’a pu être lu depuis ce lien",
  },
  "types.undo": { en: "Undo", fr: "Annuler" },
  "types.key": { en: "Key", fr: "Clé" },
  "types.type": { en: "Type", fr: "Type" },
  "types.addEntry": { en: "Add a field", fr: "Ajouter un champ" },
  "types.duplicateKey": {
    en: "The key {key} is used twice",
    fr: "La clé {key} est utilisée deux fois",
  },
  "types.emptyKey": {
    en: "Every value needs a key",
    fr: "Chaque valeur doit avoir une clé",
  },
  "types.entryInvalid": {
    en: "{key}: invalid value",
    fr: "{key} : valeur invalide",
  },
  "types.kind.text": { en: "Text", fr: "Texte" },
  "types.kind.number": { en: "Number", fr: "Nombre" },
  "types.kind.boolean": { en: "Yes / No", fr: "Oui / Non" },
  "types.kind.date": { en: "Date", fr: "Date" },
  "types.kind.url": { en: "Link", fr: "Lien" },
  "types.yes": { en: "Yes", fr: "Oui" },
  "types.no": { en: "No", fr: "Non" },
  "types.done": { en: "Done", fr: "Valider" },
  "types.cancel": { en: "Cancel", fr: "Annuler" },
  "types.editField": { en: "Edit {field}", fr: "Modifier {field}" },
  "types.editHint": {
    en: "Enter to save · Esc to cancel",
    fr: "Entrée pour enregistrer · Échap pour annuler",
  },
} as const;

export type FieldTypeLabelKey = keyof typeof FIELD_TYPE_LABELS;

const TEMPLATE_PARAM = /\{(\w+)\}/g;

const isFrench = (locale: string | undefined) =>
  (locale ?? "en").toLowerCase().startsWith("fr");

/** Whether a key names a field type label. */
export const isFieldTypeLabelKey = (key: string): key is FieldTypeLabelKey =>
  Object.hasOwn(FIELD_TYPE_LABELS, key);

/**
 * A field type label in the table's language, overridable by the host's
 * translation of the same key (`types.currency`…), with `{name}`… filled in.
 */
export function fieldTypeLabel(
  key: FieldTypeLabelKey,
  locale?: string,
  translate?: FieldTranslate,
  params: Record<string, number | string | undefined> = {}
): string {
  const label = FIELD_TYPE_LABELS[key];
  const fallback = isFrench(locale) ? label.fr : label.en;
  const translated = translate?.(key, fallback);
  const template =
    typeof translated === "string" && translated && translated !== key
      ? translated
      : fallback;
  return template.replace(TEMPLATE_PARAM, (match, name: string) =>
    params[name] === undefined ? match : String(params[name])
  );
}

/** A label function bound to a language and the host's translations. */
export type FieldTypeLabelFn = (
  key: FieldTypeLabelKey,
  params?: Record<string, number | string | undefined>
) => string;

export const fieldTypeLabels =
  (locale?: string, translate?: FieldTranslate): FieldTypeLabelFn =>
  (key, params) =>
    fieldTypeLabel(key, locale, translate, params);
