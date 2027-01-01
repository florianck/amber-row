namespace AmberRow.Application.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Autofill;

public interface IBottleLookup
{
    // The report is called while the answer is still coming in, so it must neither block nor throw.
    Task<Result<Lookup>> LookUp(
        LabelFacts facts,
        Action<LookupStep> report,
        CancellationToken cancellationToken
    );
}
