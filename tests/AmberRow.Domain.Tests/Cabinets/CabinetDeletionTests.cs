namespace AmberRow.Domain.Tests.Cabinets;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Cabinets.Events;

public sealed class CabinetDeletionTests
{
    [Fact]
    public void Deleting_a_Cabinet_raises_CabinetDeleted_under_its_stable_name()
    {
        var cabinet = Cabinet
            .Create(new OwnerId(Guid.NewGuid()), "Zuhause")
            .Match(
                created => created,
                invalid => throw new InvalidOperationException(invalid.Code)
            );

        cabinet.Delete();

        var raised = Assert.Single(cabinet.DomainEvents.Raised);
        Assert.Equal(new CabinetDeleted(cabinet.Id), raised);
        Assert.Equal("cabinets.cabinet-deleted", raised.Name);
    }
}
