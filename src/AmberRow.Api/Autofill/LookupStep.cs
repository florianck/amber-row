namespace AmberRow.Api.Autofill;

using AmberRow.Application.Autofill;

internal sealed record LookupStep(
    LookupStepName Step,
    int Round,
    string? Host,
    LookupResult? Result
)
{
    public static LookupStep Before => new(LookupStepName.Searching, 1, Host: null, Result: null);

    public static LookupStep From(Application.Autofill.LookupStep step) =>
        step switch
        {
            LookupSearching => Running(LookupStepName.Searching, step),
            LookupReading reading => Running(LookupStepName.Reading, step, reading.Host),
            LookupChecking => Running(LookupStepName.Checking, step),
            _ => throw new ArgumentOutOfRangeException(nameof(step), step, "Unknown step."),
        };

    private static LookupStep Running(
        LookupStepName name,
        Application.Autofill.LookupStep step,
        string? host = null
    ) => new(name, step.Round, host, Result: null);

    public LookupStep Done(FinishedLookup finished) =>
        new(LookupStepName.Done, Round, Host: null, LookupResult.From(finished));

    public LookupStep Failed() => new(LookupStepName.Failed, Round, Host: null, Result: null);
}
