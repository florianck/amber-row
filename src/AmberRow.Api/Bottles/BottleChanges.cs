namespace AmberRow.Api.Bottles;

internal sealed record BottleChanges(
    NewBottle? Details = null,
    bool? OffMenu = null,
    bool? Finished = null
)
{
    public Domain.Bottles.BottleChanges ToDomain() =>
        new()
        {
            Draft = Details?.ToDraft(),
            OffMenu = OffMenu,
            Finished = Finished,
        };
}
