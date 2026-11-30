namespace AmberRow.Api.Tests.Testing;

using AmberRow.Application;
using AmberRow.Domain.Auth;

internal sealed class NobodySignedIn : ICurrentOwner
{
    public OwnerId? Id => null;
}
