import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import type { DraftDram } from "../lineUpDraft";
import { edit } from "../lineUpEditing";
import { SwapButton } from "./BottlePickerSheet";
import { DramRow } from "./DramRow";

interface LineUpCardProps {
  tasting: Tasting;
  dram: DraftDram;
  number: number;
  total: number;
  minimumId: string | undefined;
}

function follow(target: HTMLElement) {
  target.focus();
  target.scrollIntoView({ block: "nearest" });
}

// Reordering takes the focused button out of the document for a moment, which drops its focus.
function move(button: HTMLButtonElement, by: -1 | 1, change: () => void) {
  flushSync(change);
  const opposite = by === -1 ? button.nextElementSibling : button.previousElementSibling;
  const target = button.disabled && opposite instanceof HTMLElement ? opposite : button;
  follow(target);
}

function remove(button: HTMLButtonElement, index: number, change: () => void) {
  const list = button.closest("ol");
  flushSync(change);
  const next = list?.children[Math.min(index, list.children.length - 1)];
  if (next instanceof HTMLElement) {
    follow(next);
  }
}

function MoveButtons({ tasting, dram, number, total }: Omit<LineUpCardProps, "minimumId">) {
  const { t } = useTranslation("tastings");
  const { id, name } = dram;
  const step = (by: -1 | 1) => (event: MouseEvent<HTMLButtonElement>) => {
    move(event.currentTarget, by, () => {
      edit(tasting, { type: "moved", id, by });
    });
  };
  return (
    <>
      <Button
        variant="secondary"
        size="icon"
        aria-label={t("lineUp.up", { name })}
        disabled={number === 1}
        onClick={step(-1)}
        className="scroll-mb-40"
      >
        ↑
      </Button>
      <Button
        variant="secondary"
        size="icon"
        aria-label={t("lineUp.down", { name })}
        disabled={number === total}
        onClick={step(1)}
        className="scroll-mb-40"
      >
        ↓
      </Button>
    </>
  );
}

export function LineUpCard({ tasting, dram, number, total, minimumId }: LineUpCardProps) {
  const { t } = useTranslation("tastings");
  const { id, name } = dram;
  const note = "isNew" in dram ? t("lineUp.noText") : undefined;
  return (
    <DramRow dram={dram} number={number} hint={undefined} note={note}>
      <div className="flex basis-full flex-wrap gap-1.5">
        <MoveButtons tasting={tasting} dram={dram} number={number} total={total} />
        <SwapButton dramId={id} place={number - 1} name={name} />
        <Button
          variant="danger"
          size="sm"
          aria-label={t("lineUp.removeLabel", { name })}
          aria-describedby={minimumId}
          disabled={minimumId !== undefined}
          onClick={(event) => {
            remove(event.currentTarget, number - 1, () => {
              edit(tasting, { type: "removed", id });
            });
          }}
          className="ml-auto scroll-mb-40 px-3"
        >
          {t("lineUp.remove")}
        </Button>
      </div>
    </DramRow>
  );
}
