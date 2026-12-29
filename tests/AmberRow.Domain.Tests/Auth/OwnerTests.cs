namespace AmberRow.Domain.Tests.Auth;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Tests.Testing;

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

    [Theory]
    [InlineData("")]
    [InlineData("niko")]
    [InlineData("Florian")]
    public void Any_other_typed_username_does_not_confirm_the_deletion(string typed)
    {
        var owner = new Owner(new OwnerId(Guid.NewGuid()), "florian");

        Assert.Equal(AuthErrors.DeletionNotConfirmed, owner.Delete(typed).Failed());
        Assert.Empty(owner.DomainEvents.Raised);
    }

    [Fact]
    public void A_raised_event_is_taken_only_once()
    {
        var owner = new Owner(new OwnerId(Guid.NewGuid()), "florian");
        owner.Delete("florian").Succeeded();

        Assert.Equal([new OwnerDeleted(owner.Id)], owner.DomainEvents.TakeAll());
        Assert.Empty(owner.DomainEvents.TakeAll());
    }
}
