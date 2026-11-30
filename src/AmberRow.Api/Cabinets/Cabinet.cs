namespace AmberRow.Api.Cabinets;

using AmberRow.Application.Cabinets;

internal sealed record Cabinet(Guid Id, string Name)
{
    public static Cabinet From(CabinetSummary summary) => new(summary.Id.Value, summary.Name);
}
