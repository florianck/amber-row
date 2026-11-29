namespace AmberRow.Api.Auth;

using AmberRow.Application.Auth;

internal sealed record Owner(Guid Id, string Username)
{
    public static Owner From(OwnerProfile profile) => new(profile.Id.Value, profile.Username);
}
