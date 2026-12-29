import { submitAndFocusFirstInvalidField } from "../../../components/form";
import { useSuggestion } from "../suggestion";
import { BottleCountTiles } from "./BottleCountTiles";
import { SuggestionBar } from "./SuggestionBar";
import { TastersField } from "./TastersField";
import { useCreateForm } from "./useCreateForm";
import { WishField } from "./WishField";

export function CreateForm({ cabinetId, eligible }: { cabinetId: string; eligible: number }) {
  const flow = useSuggestion();
  const asked = flow.status === "idle" ? undefined : flow.request.wanted;
  const { form, most, mayAsk, wishProblem } = useCreateForm(cabinetId, eligible, asked);
  return (
    <form
      noValidate
      className="flex flex-col gap-7"
      onSubmit={(event) => {
        event.preventDefault();
        if (mayAsk()) {
          void submitAndFocusFirstInvalidField(form, event.currentTarget);
        }
      }}
    >
      <form.Field name="bottleCount">
        {(field) => (
          <BottleCountTiles
            value={Math.min(field.state.value, most)}
            most={most}
            eligible={eligible}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="tasters">
        {(field) => <TastersField look="question" value={field.state.value} onChange={field.handleChange} />}
      </form.Field>
      <form.Field name="wish" validators={{ onDynamic: wishProblem }}>
        {(field) => (
          <WishField value={field.state.value} problem={field.state.meta.errors[0]} onChange={field.handleChange} />
        )}
      </form.Field>
      <SuggestionBar cabinetId={cabinetId} flow={flow} />
    </form>
  );
}
