namespace AmberRow.Application.Tests.Testing;

using AmberRow.Application;
using AmberRow.Domain.Auth;

public sealed class SignedInOwner : ICurrentOwner
{
    private readonly AsyncLocal<OwnerId?> inThisFlow = new();
    public OwnerId? Id
    {
        get => inThisFlow.Value ?? field;
        set;
    }

    // An async method that signs in this way acts as its own request: the Owner is signed in only until it returns.
    public void SignInWithinThisFlow(OwnerId owner) => inThisFlow.Value = owner;
}
