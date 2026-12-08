namespace AmberRow.Api.Auth;

using AmberRow.Domain.Auth;

internal sealed record InvitationLookup(
    string? Sender,
    string? CabinetName,
    InvitationStatus Status
)
{
    public static InvitationLookup From(Application.Auth.InvitationLookup lookup) =>
        new(lookup.Sender, lookup.CabinetName, lookup.Status);
}
