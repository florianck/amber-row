namespace AmberRow.Api.Auth;

using AmberRow.Application.Auth;
using DomainStatus = AmberRow.Domain.Auth.InvitationStatus;

internal sealed record Invitation(
    Guid Id,
    InvitationStatus Status,
    DateTimeOffset ExpiresAt,
    string? Accepter
)
{
    public static Invitation From(InvitationSummary summary) =>
        new(
            summary.Id.Value,
            summary.Status switch
            {
                DomainStatus.Open => InvitationStatus.Open,
                DomainStatus.Accepted => InvitationStatus.Accepted,
                DomainStatus.Withdrawn => InvitationStatus.Withdrawn,
                DomainStatus.Expired => InvitationStatus.Expired,
                _ => throw new ArgumentOutOfRangeException(
                    nameof(summary),
                    summary.Status,
                    message: null
                ),
            },
            summary.ExpiresAt,
            summary.Accepter
        );
}
