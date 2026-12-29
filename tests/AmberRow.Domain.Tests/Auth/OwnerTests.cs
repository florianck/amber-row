namespace AmberRow.Domain.Tests.Auth;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Auth.Events;

public sealed class OwnerTests
{
    [Fact]
    public void Deleting_an_Owner_raises_OwnerDeleted_under_its_stable_name()
    {
        var id = new OwnerId(Guid.NewGuid());
        var owner = new Owner(id, "florian");

        Assert.True(owner.Delete("florian").IsSuccess);

        var raised = Assert.Single(owner.DomainEvents.Raised);
        Assert.Equal(new OwnerDeleted(id), raised);
        Assert.Equal("auth.owner-deleted", raised.Name);
    }
}
