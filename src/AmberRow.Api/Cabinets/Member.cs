namespace AmberRow.Api.Cabinets;

using AmberRow.Application.Cabinets;

internal sealed record Member(Guid OwnerId, string Username, bool IsYou)
{
    public static Member From(MemberSummary summary) =>
        new(summary.Owner.Value, summary.Username, summary.IsYou);
}
