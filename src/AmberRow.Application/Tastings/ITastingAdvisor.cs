namespace AmberRow.Application.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Tastings;

public interface ITastingAdvisor
{
    Task<Result<TastingSuggestion>> Suggest(
        IReadOnlyList<BottleOnOffer> offered,
        int count,
        string? wish,
        CancellationToken cancellationToken
    );
}
