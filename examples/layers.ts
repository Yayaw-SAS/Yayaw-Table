/**
 * The layers example, shared by the React and Vue demos (`?example=layers`,
 * `&locale=fr`) and `e2e/layers.spec.ts`: a list in a drawer in a modal, a
 * date picker in that drawer, a tooltip on a sticky footer and a toast.
 */
export const layersLocale = (search: string): string =>
  new URLSearchParams(search).get("locale") === "fr" ? "fr-FR" : "en-US";

export const LAYER_CHOICES = [
  { value: "north", label: "North" },
  { value: "south", label: "South" },
  { value: "east", label: "East" },
];

const LABELS = {
  en: {
    title: "Layers",
    openModal: "Open the modal",
    modal: "Modal",
    openDrawer: "Open the drawer",
    drawer: "Drawer",
    showToast: "Show a toast",
    toast: "Saved",
    choice: "Region",
    choose: "Choose a region",
    due: "Due date",
    help: "Help",
    tooltip: "Footer help",
  },
  fr: {
    title: "Couches",
    openModal: "Ouvrir la fenêtre",
    modal: "Fenêtre",
    openDrawer: "Ouvrir le panneau",
    drawer: "Panneau",
    showToast: "Afficher une notification",
    toast: "Enregistré",
    choice: "Région",
    choose: "Choisir une région",
    due: "Échéance",
    help: "Aide",
    tooltip: "Aide du pied de page",
  },
};

export const layerLabels = (locale: string) =>
  locale.toLowerCase().startsWith("fr") ? LABELS.fr : LABELS.en;
