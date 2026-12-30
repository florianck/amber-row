import { useTranslation } from "react-i18next";
import type { ListedBottle } from "../../../apiClient/generated/data-contracts";
import { Checkbox } from "../../../components/checkbox";
import { useWhiskyFacts } from "./useWhiskyFacts";
import { whiskySummary } from "./whiskySummary";

export const fewestDrams = 2;
export const mostDrams = 6;

interface WhiskyChoiceProps {
  whiskies: ListedBottle[];
  chosen: string[];
  onChange: (chosen: string[]) => void;
  fullReasonId: string;
}

interface WhiskyOptionProps {
  whisky: ListedBottle;
  checked: boolean;
  blockedBy: string | undefined;
  onToggle: (checked: boolean) => void;
}

function WhiskyOption({ whisky, checked, blockedBy, onToggle }: WhiskyOptionProps) {
  const { t } = useTranslation("tastings");
  const factsOf = useWhiskyFacts();
  return (
    <label className="flex min-h-11 scroll-mb-44 cursor-pointer items-center gap-3 py-2 has-data-disabled:cursor-not-allowed has-data-disabled:opacity-50">
      <Checkbox
        checked={checked}
        disabled={blockedBy !== undefined}
        aria-describedby={blockedBy}
        className="scroll-mt-4 scroll-mb-48 focus-visible:shadow-focus"
        onCheckedChange={onToggle}
      />
      {whiskySummary(whisky, t("picker.offMenu"), factsOf)}
    </label>
  );
}

export function WhiskyChoice({ whiskies, chosen, onChange, fullReasonId }: WhiskyChoiceProps) {
  const { t } = useTranslation("tastings");
  const full = chosen.length >= mostDrams;
  return (
    <fieldset className="min-w-0">
      <legend className="text-[12.5px] font-medium text-muted">{t("byHand.bottles")}</legend>
      <ul className="mt-1">
        {whiskies.map((whisky) => {
          const checked = chosen.includes(whisky.id);
          return (
            <li key={whisky.id} className="border-line/60 not-first:border-t">
              <WhiskyOption
                whisky={whisky}
                checked={checked}
                blockedBy={full && !checked ? fullReasonId : undefined}
                onToggle={(checks) => {
                  onChange(checks ? [...chosen, whisky.id] : chosen.filter((id) => id !== whisky.id));
                }}
              />
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
