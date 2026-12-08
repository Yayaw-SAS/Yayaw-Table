import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveRecordCell } from "../utils/record-cell";
import { RecordCellFrame } from "./cells/record-cell";
import { TableNotice } from "./table-notice";

const SUBTITLE = /yayaw-record-cell-subtitle">Paris, France</;
const TITLE = /yayaw-record-cell-title">Acme</;
const AVATAR = /data-avatar=""/;
const NOTICE_TEXT = /yayaw-notice-text">12 records need a review</;
const ACTION = /yayaw-notice-action[^>]*>Review</;
const DISMISS = /aria-label="Dismiss"/;

describe("record cell and table notice (React)", () => {
  it("draws the avatar, the value and the second line", () => {
    const record = resolveRecordCell(
      { avatar: true, subtitleColumn: "place" },
      { name: "Acme", place: "Paris, France" },
      "Acme"
    );
    assert.ok(record);
    const html = renderToStaticMarkup(
      <RecordCellFrame record={record}>Acme</RecordCellFrame>
    );
    assert.match(html, AVATAR);
    assert.match(html, TITLE);
    assert.match(html, SUBTITLE);
  });

  it("keeps a single line for a record without a subtitle value", () => {
    const record = resolveRecordCell({ subtitleColumn: "place" }, {}, "Acme");
    assert.ok(record);
    const html = renderToStaticMarkup(
      <RecordCellFrame record={record}>Acme</RecordCellFrame>
    );
    assert.doesNotMatch(html, /yayaw-record-cell-subtitle/);
  });

  it("draws the notice with its action and dismissal, or nothing", () => {
    const html = renderToStaticMarkup(
      <TableNotice
        config={{
          action: { label: "Review", onClick: () => undefined },
          text: "12 records need a review",
        }}
      />
    );
    assert.match(html, NOTICE_TEXT);
    assert.match(html, ACTION);
    assert.match(html, DISMISS);
    assert.equal(renderToStaticMarkup(<TableNotice />), "");
    assert.doesNotMatch(
      renderToStaticMarkup(
        <TableNotice config={{ dismissible: false, text: "Hello" }} />
      ),
      DISMISS
    );
  });
});
