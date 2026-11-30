namespace AmberRow.Api.Auth;

using AmberRow.Application.Auth;
using AmberRow.Domain.Auth;

internal sealed record Invitation(
    Guid Id,
    InvitationStatus Status,
    DateTimeOffset ExpiresAt,
    string? Accepter
)
{
    public static Invitation From(InvitationSummary summary) =>
        new(summary.Id.Value, summary.Status, summary.ExpiresAt, summary.Accepter);
}
