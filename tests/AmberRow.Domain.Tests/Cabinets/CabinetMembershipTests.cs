namespace AmberRow.Domain.Tests.Cabinets;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Cabinets.Events;

public sealed class CabinetMembershipTests
{
    private static readonly OwnerId Florian = new(Guid.NewGuid());
    private static readonly OwnerId Niko = new(Guid.NewGuid());
    private static readonly OwnerId Anna = new(Guid.NewGuid());

    [Fact]
    public void Creating_a_Cabinet_makes_its_creator_the_sole_Member()
    {
        var cabinet = Create();

        Assert.Equal([Florian], Members(cabinet));
        Assert.True(cabinet.HasMember(Florian));
        Assert.False(cabinet.HasMember(Niko));
    }

    [Fact]
    public void A_Member_adds_a_Member()
    {
        var cabinet = Create();

        Succeeded(cabinet.AddMember(Florian, Niko));

        Assert.Equal([Florian, Niko], Members(cabinet));
    }

    [Fact]
    public void Adding_an_Owner_who_is_already_a_Member_changes_nothing()
    {
        var cabinet = Create();
        Succeeded(cabinet.AddMember(Florian, Niko));

        Succeeded(cabinet.AddMember(Niko, Florian));

        Assert.Equal([Florian, Niko], Members(cabinet));
    }

    [Fact]
    public void Only_a_Member_adds_a_Member()
    {
        var cabinet = Create();

        Assert.Equal(CabinetsErrors.NotFound, Failed(cabinet.AddMember(Niko, Anna)));
        Assert.Equal([Florian], Members(cabinet));
    }

    [Fact]
    public void A_Member_leaves_and_the_Cabinet_raises_MembershipEnded()
    {
        var cabinet = Shared();

        Succeeded(cabinet.EndMembership(Niko, Niko));

        Assert.Equal([Florian], Members(cabinet));
        var raised = Assert.Single(cabinet.DomainEvents.Raised);
        Assert.Equal(new MembershipEnded(cabinet.Id, Niko), raised);
        Assert.Equal("cabinets.membership-ended", raised.Name);
    }

    [Fact]
    public void A_Member_removes_another_Member()
    {
        var cabinet = Shared();

        Succeeded(cabinet.EndMembership(Florian, Niko));

        Assert.Equal([Florian], Members(cabinet));
        Assert.Equal([new MembershipEnded(cabinet.Id, Niko)], cabinet.DomainEvents.Raised);
    }

    [Fact]
    public void Only_a_Member_ends_a_membership()
    {
        var cabinet = Shared();

        Assert.Equal(CabinetsErrors.NotFound, Failed(cabinet.EndMembership(Anna, Niko)));
        Assert.Equal([Florian, Niko], Members(cabinet));
        Assert.Empty(cabinet.DomainEvents.Raised);
    }

    [Fact]
    public void A_membership_that_does_not_exist_cannot_end()
    {
        var cabinet = Shared();

        Assert.Equal(CabinetsErrors.NotFound, Failed(cabinet.EndMembership(Florian, Anna)));
        Assert.Equal([Florian, Niko], Members(cabinet));
    }

    [Fact]
    public void The_last_Member_cannot_leave()
    {
        var cabinet = Create();

        Assert.Equal(CabinetsErrors.LastMember, Failed(cabinet.EndMembership(Florian, Florian)));
        Assert.Equal([Florian], Members(cabinet));
        Assert.Empty(cabinet.DomainEvents.Raised);
    }

    [Fact]
    public void Deleting_a_Cabinet_raises_CabinetDeleted_under_its_stable_name()
    {
        var cabinet = Shared();

        Succeeded(cabinet.Delete(Niko));

        Assert.True(cabinet.IsDeleted);
        var raised = Assert.Single(cabinet.DomainEvents.Raised);
        Assert.Equal(new CabinetDeleted(cabinet.Id), raised);
        Assert.Equal("cabinets.cabinet-deleted", raised.Name);
    }

    [Fact]
    public void Only_a_Member_deletes_a_Cabinet()
    {
        var cabinet = Create();

        Assert.Equal(CabinetsErrors.NotFound, Failed(cabinet.Delete(Niko)));
        Assert.False(cabinet.IsDeleted);
        Assert.Empty(cabinet.DomainEvents.Raised);
    }

    [Fact]
    public void A_deleted_Owner_leaves_a_shared_Cabinet_to_the_other_Members()
    {
        var cabinet = Shared();

        cabinet.LoseDeletedOwner(Florian);

        Assert.Equal([Niko], Members(cabinet));
        Assert.False(cabinet.IsDeleted);
        Assert.Equal([new MembershipEnded(cabinet.Id, Florian)], cabinet.DomainEvents.Raised);
    }

    [Fact]
    public void A_Cabinet_whose_last_Member_is_deleted_is_deleted_too()
    {
        var cabinet = Create();

        cabinet.LoseDeletedOwner(Florian);

        Assert.True(cabinet.IsDeleted);
        Assert.Equal([new CabinetDeleted(cabinet.Id)], cabinet.DomainEvents.Raised);
    }

    [Fact]
    public void A_deleted_Owner_who_is_no_Member_changes_nothing()
    {
        var cabinet = Create();

        cabinet.LoseDeletedOwner(Niko);

        Assert.Equal([Florian], Members(cabinet));
        Assert.False(cabinet.IsDeleted);
        Assert.Empty(cabinet.DomainEvents.Raised);
    }

    private static Cabinet Create() =>
        Cabinet
            .Create(Florian, "Zuhause")
            .Match(
                created => created,
                invalid => throw new InvalidOperationException(invalid.Code)
            );

    private static Cabinet Shared()
    {
        var cabinet = Create();
        Succeeded(cabinet.AddMember(Florian, Niko));
        return cabinet;
    }

    private static OwnerId[] Members(Cabinet cabinet) =>
        [.. cabinet.Members.Select(member => member.Owner)];

    private static void Succeeded(Result result) =>
        Assert.False(result.IsFailure(out var error), error?.Code);

    private static Error Failed(Result result) =>
        result.IsFailure(out var error)
            ? error
            : throw new InvalidOperationException("It succeeded.");
}
