namespace AmberRow.Api.Auth;

using AmberRow.Application.Auth;
using AmberRow.Domain.Auth;

internal sealed record Invitation(
    Guid Id,
    InvitationStatus Status,
    DateTimeOffset ExpiresAt,
    string? Accepter,
    Guid? CabinetId,
    string? CabinetName
)
{
    public static Invitation From(InvitationSummary summary) =>
        new(
            summary.Id.Value,
            summary.Status,
            summary.ExpiresAt,
            summary.Accepter,
            summary.Cabinet?.Value,
            summary.CabinetName
        );
}
