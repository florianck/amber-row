namespace AmberRow.Application.Tests.Testing;

using AmberRow.Application.Auth;
using AmberRow.Application.Bottles;
using AmberRow.Application.Cabinets;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;

public sealed class Club(AmberRowTestHost host)
{
    public const string Password = "correct horse battery";

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    public async Task<OwnerId> RegisterFirstOwner(string username) =>
        (
            await host.Use<Auth, Result<RegisteredOwner>>(auth =>
                auth.RegisterFirstOwner(
                    new FirstOwnerRegistration(username, Password, AmberRowTestHost.BootstrapCode),
                    Cancellation
                )
            )
        )
            .Succeeded()
            .Owner.Id;

    public async Task<OwnerId> RegisterInvited(OwnerId invitedBy, string username) =>
        (await Register(username, (await Invite(invitedBy)).Succeeded().Token.Value))
            .Succeeded()
            .Owner.Id;

    public Task<Result<RegisteredOwner>> Register(string username, string token) =>
        host.Use<Auth, Result<RegisteredOwner>>(auth =>
            auth.RegisterInvitedOwner(
                new InvitedOwnerRegistration(username, Password, token),
                Cancellation
            )
        );

    public Task<Result<NewInvitation>> Invite(OwnerId sender) =>
        host.Use<Auth, Result<NewInvitation>>(auth => auth.Invite(sender, Cancellation));

    public Task<Result<NewInvitation>> InviteInto(OwnerId sender, CabinetId cabinet) =>
        host.Use<Auth, Result<NewInvitation>>(auth =>
            auth.InviteIntoCabinet(sender, cabinet, Cancellation)
        );

    public Task<Result<CabinetId>> Accept(OwnerId accepter, string token) =>
        host.Use<Auth, Result<CabinetId>>(auth =>
            auth.AcceptCabinetInvitation(accepter, new InvitationAcceptance(token), Cancellation)
        );

    public async Task Join(OwnerId member, CabinetId cabinet, OwnerId joiner)
    {
        var token = (await InviteInto(member, cabinet)).Succeeded().Token.Value;
        Assert.Equal(cabinet, (await Accept(joiner, token)).Succeeded());
    }

    public Task<Result<InvitationLookup>> LookUp(string token) =>
        host.Use<Auth, Result<InvitationLookup>>(auth =>
            auth.LookUpInvitation(new InvitationPresentation(token), Cancellation)
        );

    public Task<IReadOnlyList<InvitationSummary>> InvitationsOf(OwnerId sender) =>
        host.Use<Auth, IReadOnlyList<InvitationSummary>>(auth =>
            auth.Invitations(sender, Cancellation)
        );

    public Task<Result> DeleteAccount(OwnerId owner, string username) =>
        host.Use<Auth, Result>(auth =>
            auth.DeleteAccount(owner, new AccountDeletion(username), Cancellation)
        );

    public async Task<CabinetId> CreateCabinet(OwnerId owner, string name)
    {
        host.SignIn(owner);
        return (
            await host.Use<Cabinets, Result<CabinetSummary>>(cabinets =>
                cabinets.Create(new NewCabinet(name), Cancellation)
            )
        )
            .Succeeded()
            .Id;
    }

    public Task<IReadOnlyList<CabinetSummary>> CabinetsOf(OwnerId owner)
    {
        host.SignIn(owner);
        return host.Use<Cabinets, IReadOnlyList<CabinetSummary>>(cabinets =>
            cabinets.All(Cancellation)
        );
    }

    public Task<Result<MemberSummary[]>> Members(OwnerId signedIn, CabinetId cabinet)
    {
        host.SignIn(signedIn);
        return host.Use<Cabinets, Result<MemberSummary[]>>(cabinets =>
            cabinets.Members(cabinet, Cancellation)
        );
    }

    public Task<Result> EndMembership(OwnerId signedIn, CabinetId cabinet, OwnerId member)
    {
        host.SignIn(signedIn);
        return host.Use<Cabinets, Result>(cabinets =>
            cabinets.EndMembership(cabinet, member, Cancellation)
        );
    }

    public Task<Result> DeleteCabinet(OwnerId signedIn, CabinetId cabinet)
    {
        host.SignIn(signedIn);
        return host.Use<Cabinets, Result>(cabinets => cabinets.Delete(cabinet, Cancellation));
    }

    public Task<Result<BottleDetails>> AddBottle(OwnerId signedIn, CabinetId cabinet, string name)
    {
        host.SignIn(signedIn);
        return host.Use<Bottles, Result<BottleDetails>>(bottles =>
            bottles.Add(
                cabinet,
                new BottleDraft { Name = name, SpiritCategory = SpiritCategory.Whisky },
                Cancellation
            )
        );
    }

    public Task<Result<BottleSummary[]>> BottlesIn(OwnerId signedIn, CabinetId cabinet)
    {
        host.SignIn(signedIn);
        return host.Use<Bottles, Result<BottleSummary[]>>(bottles =>
            bottles.InCabinet(cabinet, Cancellation)
        );
    }
}
