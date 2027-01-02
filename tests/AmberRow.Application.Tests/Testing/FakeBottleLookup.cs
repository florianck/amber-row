namespace AmberRow.Application.Tests.Testing;

using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;

public sealed class FakeBottleLookup : IBottleLookup
{
    private Func<CancellationToken, Task<Result<Lookup>>> answer = _ =>
        Task.FromResult<Result<Lookup>>(new Lookup(Found: false, new ProvenValues()));

    public void Answers(Result<Lookup> result) => answer = _ => Task.FromResult(result);

    public void Breaks() =>
        answer = _ =>
            Task.FromException<Result<Lookup>>(new InvalidOperationException("The Lookup broke."));

    public void IsAbandoned() =>
        answer = async cancellationToken =>
        {
            await Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken);
            return AutofillErrors.LookupFailed;
        };

    public Task<Result<Lookup>> LookUp(
        LabelFacts facts,
        Action<LookupStep> report,
        CancellationToken cancellationToken
    ) => answer(cancellationToken);
}
