namespace AmberRow.Api.Auth;

using AmberRow.Application;
using AmberRow.Domain.Auth;

internal sealed class SessionOwner(IHttpContextAccessor http) : ICurrentOwner
{
    public OwnerId? Id =>
        http.HttpContext?.User is { Identity.IsAuthenticated: true } principal
            ? principal.SignedInOwner()
            : null;
}
