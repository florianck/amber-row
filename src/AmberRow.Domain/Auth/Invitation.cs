namespace AmberRow.Domain.Auth;

public sealed class Invitation
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);

    internal Invitation(OwnerId sender, InvitationTokenHash tokenHash, DateTimeOffset sentAt)
    {
        Id = new InvitationId(Guid.NewGuid());
        Sender = sender;
        TokenHash = tokenHash;
        SentAt = sentAt;
        ExpiresAt = sentAt + Lifetime;
    }

    private Invitation() { }

    public InvitationId Id { get; private set; }

    public OwnerId? Sender { get; private set; }

    public InvitationTokenHash TokenHash { get; private set; } = new("");

    public DateTimeOffset SentAt { get; private set; }

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset? WithdrawnAt { get; private set; }

    public DateTimeOffset? AcceptedAt { get; private set; }

    public OwnerId? Accepter { get; private set; }

    public InvitationStatus StatusAt(DateTimeOffset now) =>
        (AcceptedAt, WithdrawnAt) switch
        {
            ({ }, _) => InvitationStatus.Accepted,
            (null, { }) => InvitationStatus.Withdrawn,
            _ when now >= ExpiresAt => InvitationStatus.Expired,
            _ => InvitationStatus.Open,
        };

    public bool IsListedAt(DateTimeOffset now) =>
        StatusAt(now) is InvitationStatus.Open or InvitationStatus.Accepted;

    public Result Accept(OwnerId accepter, DateTimeOffset now)
    {
        if (Refusal(StatusAt(now)) is { } refused)
        {
            return refused;
        }

        Accepter = accepter;
        AcceptedAt = now;
        return Result.Success;
    }

    internal Result Withdraw(DateTimeOffset now)
    {
        if (StatusAt(now) != InvitationStatus.Open)
        {
            return AuthErrors.InvitationNotOpen;
        }

        WithdrawnAt = now;
        return Result.Success;
    }

    private static Error? Refusal(InvitationStatus status) =>
        status switch
        {
            InvitationStatus.Open => null,
            InvitationStatus.Accepted => AuthErrors.InvitationUsed,
            InvitationStatus.Withdrawn => AuthErrors.InvitationWithdrawn,
            InvitationStatus.Expired => AuthErrors.InvitationExpired,
            _ => throw new ArgumentOutOfRangeException(nameof(status), status, message: null),
        };
}
