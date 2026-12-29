import { submitAndFocusFirstInvalidField } from "../../../components/form";
import { BottleCountTiles } from "./BottleCountTiles";
import { SuggestionBar } from "./SuggestionBar";
import { TastersField } from "./TastersField";
import { useCreateForm } from "./useCreateForm";
import { WishField } from "./WishField";

export function CreateForm({ cabinetId, eligible }: { cabinetId: string; eligible: number }) {
  const { form, suggest, running, most, mayAsk, wishProblem } = useCreateForm(cabinetId, eligible);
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
      <SuggestionBar cabinetId={cabinetId} failure={suggest.error} running={running} />
    </form>
  );
}
