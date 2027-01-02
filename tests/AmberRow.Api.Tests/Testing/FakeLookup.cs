namespace AmberRow.Api.Tests.Testing;

using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;

public sealed class FakeLookup : IBottleLookup
{
    private readonly TaskCompletionSource abandoned = new(
        TaskCreationOptions.RunContinuationsAsynchronously
    );

    private readonly TaskCompletionSource<Result<Lookup>> answer = new(
        TaskCreationOptions.RunContinuationsAsynchronously
    );

    private int asked;

    public static Lookup FoundNothing => new(Found: false, new ProvenValues());

    public static Lookup Found => new(Found: true, new ProvenValues());

    public IReadOnlyList<LookupStep> Steps { get; init; } = [new LookupSearching(1)];

    public Exception? Breaks { get; init; }

    public LabelFacts? Asked { get; private set; }

    public int TimesAsked => asked;

    public Task Abandoned => abandoned.Task;

    public static FakeLookup Answering(Result<Lookup> result)
    {
        var lookup = new FakeLookup();
        lookup.Answer(result);
        return lookup;
    }

    public void Answer(Result<Lookup> result) => answer.TrySetResult(result);

    public async Task<Result<Lookup>> LookUp(
        LabelFacts facts,
        Action<LookupStep> report,
        CancellationToken cancellationToken
    )
    {
        Interlocked.Increment(ref asked);
        Asked = facts;
        foreach (var step in Steps)
        {
            report(step);
        }

        if (Breaks is not null)
        {
            throw Breaks;
        }

        try
        {
            return await answer.Task.WaitAsync(cancellationToken);
        }
        catch (OperationCanceledException)
        {
            abandoned.TrySetResult();
            throw;
        }
    }
}
