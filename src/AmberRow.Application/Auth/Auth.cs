namespace AmberRow.Application.Auth;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;

public sealed class Auth(
    IOwnerAccounts accounts,
    IInvitations invitations,
    BootstrapCode bootstrapCode,
    TimeProvider clock
)
{
    public Task<Result<RegisteredOwner>> RegisterFirstOwner(
        FirstOwnerRegistration registration,
        CancellationToken cancellationToken
    ) =>
        Register(registration.Username, registration.Password, owner =>
            accounts.Register(
                owner,
                anOwnerExists => bootstrapCode.Admits(registration.BootstrapCode, anOwnerExists),
                cancellationToken
            )
        );

    public Task<Result<RegisteredOwner>> RegisterInvitedOwner(
        InvitedOwnerRegistration registration,
        CancellationToken cancellationToken
    ) =>
        Register(registration.Username, registration.Password, owner =>
            accounts.RegisterInvited(
                owner,
                InvitationTokenHash.Of(registration.InvitationToken),
                (invitation, accepter) =>
                    invitation is null
                        ? AuthErrors.InvitationUnknown
                        : invitation.Accept(accepter, clock.GetUtcNow()),
                cancellationToken
            )
        );

    public async Task<Result<RecoveryCode>> ResetPassword(
        PasswordReset reset,
        CancellationToken cancellationToken
    )
    {
        if (Password.Create(reset.NewPassword).IsFailure(out var tooShort, out var password))
        {
            return tooShort;
        }

        if (RecoveryCode.Parse(reset.RecoveryCode) is not { } presented)
        {
            return AuthErrors.RecoveryCodeWrong;
        }

        var newRecoveryCode = RecoveryCode.Generate();
        return await accounts.ReplacePassword(
            reset.Username,
            stored => stored.Admits(presented),
            new PasswordReplacement(password, newRecoveryCode.Hash()),
            cancellationToken
        )
            ? newRecoveryCode
            : AuthErrors.RecoveryCodeWrong;
    }

    public async Task<Result<OwnerId>> SignIn(
        Credentials credentials,
        CancellationToken cancellationToken
    ) =>
        await accounts.FindByCredentials(credentials, cancellationToken) is { } owner
            ? owner
            : AuthErrors.CredentialsWrong;

    public async Task<Result<OwnerProfile>> Me(
        OwnerId owner,
        CancellationToken cancellationToken
    ) =>
        await accounts.Find(owner, cancellationToken) is { } profile
            ? profile
            : AuthErrors.OwnerUnknown;

    public Task<Result<NewInvitation>> Invite(
        OwnerId sender,
        CancellationToken cancellationToken
    ) => Send(sender, cabinet: null, cancellationToken);

    public async Task<Result<NewInvitation>> InviteIntoCabinet(
        OwnerId sender,
        CabinetId cabinet,
        CancellationToken cancellationToken
    ) =>
        await invitations.HasMember(cabinet, sender, cancellationToken)
            ? await Send(sender, cabinet, cancellationToken)
            : AuthErrors.CabinetNotFound;

    public async Task<Result<InvitationLookup>> LookUpInvitation(
        InvitationPresentation presentation,
        CancellationToken cancellationToken
    ) =>
        await invitations.Presented(
            InvitationTokenHash.Of(presentation.InvitationToken),
            cancellationToken
        )
            is { } presented
            ? new InvitationLookup(
                presented.SenderUsername,
                presented.CabinetName,
                presented.Invitation.StatusAt(clock.GetUtcNow())
            )
            : AuthErrors.InvitationUnknown;

    public Task<Result<CabinetId>> AcceptCabinetInvitation(
        OwnerId accepter,
        InvitationAcceptance acceptance,
        CancellationToken cancellationToken
    ) =>
        invitations.ChangePresented<CabinetId>(
            InvitationTokenHash.Of(acceptance.InvitationToken),
            async invitation =>
                invitation switch
                {
                    null => AuthErrors.InvitationUnknown,
                    { Cabinet: { } cabinet }
                        when await invitations.HasMember(cabinet, accepter, cancellationToken) =>
                        cabinet,
                    _ => invitation.AcceptIntoCabinet(accepter, clock.GetUtcNow()),
                },
            cancellationToken
        );

    public async Task<IReadOnlyList<InvitationSummary>> Invitations(
        OwnerId sender,
        CancellationToken cancellationToken
    )
    {
        var now = clock.GetUtcNow();
        return
        [
            .. (await invitations.SentBy(sender, cancellationToken))
                .Where(sent => sent.Invitation.IsListedAt(now))
                .Select(sent => new InvitationSummary(
                    sent.Invitation.Id,
                    sent.Invitation.StatusAt(now),
                    sent.Invitation.ExpiresAt,
                    sent.AccepterUsername,
                    sent.Invitation.Cabinet,
                    sent.CabinetName
                )),
        ];
    }

    public Task<Result<InvitationId>> WithdrawInvitation(
        OwnerId sender,
        InvitationId invitation,
        CancellationToken cancellationToken
    ) =>
        invitations.ChangeSentBy(
            sender,
            sent => sent.Withdraw(invitation, clock.GetUtcNow()),
            cancellationToken
        );

    public Task<Result> DeleteAccount(
        OwnerId owner,
        AccountDeletion deletion,
        CancellationToken cancellationToken
    ) => accounts.Delete(owner, found => found.Delete(deletion.Username), cancellationToken);

    public Task<IReadOnlyList<ReceivedInvitation>> ReceivedInvitations(
        OwnerId accepter,
        CancellationToken cancellationToken
    ) => invitations.AcceptedBy(accepter, cancellationToken);

    private async Task<Result<NewInvitation>> Send(
        OwnerId sender,
        CabinetId? cabinet,
        CancellationToken cancellationToken
    ) =>
        (
            await invitations.ChangeSentBy(
                sender,
                sent => sent.Send(clock.GetUtcNow(), cabinet),
                cancellationToken
            )
        ).Match<Result<NewInvitation>>(
            issued => new NewInvitation(
                issued.Invitation.Id,
                issued.Token,
                issued.Invitation.ExpiresAt
            ),
            error => error
        );

    private static async Task<Result<RegisteredOwner>> Register(
        string requestedUsername,
        string requestedPassword,
        Func<NewOwner, Task<Result<OwnerId>>> register
    )
    {
        if (Username.Create(requestedUsername).IsFailure(out var invalid, out var username))
        {
            return invalid;
        }

        if (Password.Create(requestedPassword).IsFailure(out var tooShort, out var password))
        {
            return tooShort;
        }

        var recoveryCode = RecoveryCode.Generate();
        return (await register(new NewOwner(username, password, recoveryCode.Hash()))).Match<
            Result<RegisteredOwner>
        >(
            id => new RegisteredOwner(new OwnerProfile(id, username.Value), recoveryCode),
            error => error
        );
    }
}
