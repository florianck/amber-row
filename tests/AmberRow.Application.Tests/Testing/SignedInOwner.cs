namespace AmberRow.Application.Tests.Testing;

using AmberRow.Application;
using AmberRow.Domain.Auth;

public sealed class SignedInOwner : ICurrentOwner
{
    public OwnerId? Id { get; set; }
}
