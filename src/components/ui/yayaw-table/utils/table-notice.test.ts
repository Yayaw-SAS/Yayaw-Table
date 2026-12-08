import { describe, expect, test } from "bun:test";
import { resolveTableNotice } from "./table-notice";

describe("table notice", () => {
  const onClick = () => undefined;

  test("nothing is drawn without text, when hidden or once dismissed", () => {
    expect(resolveTableNotice(undefined)).toBeUndefined();
    expect(resolveTableNotice({ text: "  " })).toBeUndefined();
    expect(resolveTableNotice({ text: "Hello", show: false })).toBeUndefined();
    expect(resolveTableNotice({ text: "Hello" }, "Hello")).toBeUndefined();
    expect(resolveTableNotice({ text: "Hello", id: "a" }, "a")).toBeUndefined();
  });

  test("a new id shows the notice again", () => {
    expect(resolveTableNotice({ text: "Hello", id: "b" }, "a")?.id).toBe("b");
  });

  test("defaults: dismissible, named dismiss button, no action without a label", () => {
    expect(resolveTableNotice({ text: " Hello ", action: { label: " ", onClick } })).toEqual({
      action: undefined, dismissible: true, dismissLabel: "Dismiss", id: "Hello", text: "Hello",
    });
    const notice = resolveTableNotice({ text: "Hello", dismissible: false, dismissLabel: "Masquer", action: { label: "Fix", onClick } });
    expect(notice?.dismissible).toBe(false);
    expect(notice?.dismissLabel).toBe("Masquer");
    expect(notice?.action).toEqual({ label: "Fix", onClick });
  });
});
