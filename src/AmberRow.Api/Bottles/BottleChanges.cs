namespace AmberRow.Api.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;

internal sealed record BottleChanges(
    NewBottle? Details = null,
    bool? OffMenu = null,
    bool? Finished = null,
    Guid? CabinetId = null,
    bool OpenNext = false
)
{
    public Result<Domain.Bottles.BottleChanges> ToDomain()
    {
        BottleDraft? draft = null;
        Domain.Cabinets.CabinetId? cabinet = CabinetId is { } id ? new(id) : null;
        return Details is not null && Details.ToDraft().IsFailure(out var invalid, out draft)
            ? invalid
            : new Domain.Bottles.BottleChanges
            {
                Draft = draft,
                OffMenu = OffMenu,
                Finished = Finished,
                Cabinet = cabinet,
                OpenNext = OpenNext,
            };
    }
}
