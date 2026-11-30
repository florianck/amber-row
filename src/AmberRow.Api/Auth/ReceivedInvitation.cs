namespace AmberRow.Api.Auth;

internal sealed record ReceivedInvitation(Guid Id, string? Sender)
{
    public static ReceivedInvitation From(Application.Auth.ReceivedInvitation received) =>
        new(received.Id.Value, received.Sender);
}
