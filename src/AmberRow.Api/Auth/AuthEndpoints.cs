namespace AmberRow.Api.Auth;

using System.Security.Claims;
using AmberRow.Api.Problems;
using AmberRow.Application.Auth;
using Microsoft.AspNetCore.Http.HttpResults;

internal static class AuthEndpoints
{
    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var auth = endpoints
            .MapGroup("/api/auth")
            .WithTags("Auth")
            .AddEndpointFilter(
                (context, next) =>
                {
                    context.HttpContext.Response.Headers.CacheControl = "no-store";
                    return next(context);
                }
            );
        auth.MapPost("/register", Register)
            .WithName("Register")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);
        auth.MapPost("/sign-in", SignIn)
            .WithName("SignIn")
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        auth.MapPost("/password-reset", ResetPassword)
            .WithName("ResetPassword")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        auth.MapPost("/sign-out", (Delegate)SignOut).WithName("SignOut");
        auth.MapGet("/me", Me)
            .WithName("GetMe")
            .RequireAuthorization()
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        auth.MapPost("/account-deletion", DeleteAccount)
            .WithName("DeleteAccount")
            .RequireAuthorization()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        var invitations = auth.MapGroup("/invitations").RequireAuthorization();
        invitations
            .MapPost("", Invite)
            .WithName("CreateInvitation")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status409Conflict);
        invitations
            .MapGet("", ListInvitations)
            .WithName("ListInvitations")
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        invitations
            .MapGet("/received", ListReceivedInvitations)
            .WithName("ListReceivedInvitations")
            .ProducesProblem(StatusCodes.Status401Unauthorized);
        invitations
            .MapDelete("/{id:guid}", Withdraw)
            .WithName("WithdrawInvitation")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
        return endpoints;
    }

    private static async Task<Results<Ok<Registration>, ProblemHttpResult>> Register(
        OwnerRegistration registration,
        Auth auth,
        HttpContext http,
        CancellationToken cancellationToken
    )
    {
        if (
            (await registration.Submit(auth, cancellationToken)).IsFailure(
                out var refused,
                out var registered
            )
        )
        {
            return refused.ToProblem();
        }

        await http.SignInOwner(registered.Owner.Id);
        return TypedResults.Ok(
            new Registration(Owner.From(registered.Owner), registered.RecoveryCode.Value)
        );
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> SignIn(
        Credentials credentials,
        Auth auth,
        HttpContext http,
        CancellationToken cancellationToken
    )
    {
        if (
            (await auth.SignIn(credentials, cancellationToken)).IsFailure(
                out var refused,
                out var owner
            )
        )
        {
            return refused.ToProblem();
        }

        await http.SignInOwner(owner);
        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<NewRecoveryCode>, ProblemHttpResult>> ResetPassword(
        PasswordReset reset,
        Auth auth,
        CancellationToken cancellationToken
    ) =>
        (await auth.ResetPassword(reset, cancellationToken)).Match<
            Results<Ok<NewRecoveryCode>, ProblemHttpResult>
        >(
            recoveryCode => TypedResults.Ok(new NewRecoveryCode(recoveryCode.Value)),
            refused => refused.ToProblem()
        );

    private static async Task<NoContent> SignOut(HttpContext http)
    {
        await http.SignOutOwner();
        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<Owner>, ProblemHttpResult>> Me(
        ClaimsPrincipal principal,
        Auth auth,
        HttpContext http,
        CancellationToken cancellationToken
    )
    {
        if (
            (await auth.Me(principal.SignedInOwner(), cancellationToken)).IsFailure(
                out var unknown,
                out var owner
            )
        )
        {
            await http.SignOutOwner();
            return unknown.ToProblem();
        }

        return TypedResults.Ok(Owner.From(owner));
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> DeleteAccount(
        AccountDeletion deletion,
        ClaimsPrincipal principal,
        Auth auth,
        HttpContext http,
        CancellationToken cancellationToken
    )
    {
        if (
            (
                await auth.DeleteAccount(principal.SignedInOwner(), deletion, cancellationToken)
            ).IsFailure(out var refused)
        )
        {
            return refused.ToProblem();
        }

        await http.SignOutOwner();
        return TypedResults.NoContent();
    }

    private static async Task<Results<Created<CreatedInvitation>, ProblemHttpResult>> Invite(
        ClaimsPrincipal principal,
        Auth auth,
        CancellationToken cancellationToken
    ) =>
        (await auth.Invite(principal.SignedInOwner(), cancellationToken)).Match<
            Results<Created<CreatedInvitation>, ProblemHttpResult>
        >(
            invitation => TypedResults.Created((Uri?)null, CreatedInvitation.From(invitation)),
            error => error.ToProblem()
        );

    private static async Task<Ok<Invitation[]>> ListInvitations(
        ClaimsPrincipal principal,
        Auth auth,
        CancellationToken cancellationToken
    ) =>
        TypedResults.Ok(
            (await auth.Invitations(principal.SignedInOwner(), cancellationToken))
                .Select(Invitation.From)
                .ToArray()
        );

    private static async Task<Ok<ReceivedInvitation[]>> ListReceivedInvitations(
        ClaimsPrincipal principal,
        Auth auth,
        CancellationToken cancellationToken
    ) =>
        TypedResults.Ok(
            (await auth.ReceivedInvitations(principal.SignedInOwner(), cancellationToken))
                .Select(ReceivedInvitation.From)
                .ToArray()
        );

    private static async Task<Results<NoContent, ProblemHttpResult>> Withdraw(
        Guid id,
        ClaimsPrincipal principal,
        Auth auth,
        CancellationToken cancellationToken
    ) =>
        (
            await auth.WithdrawInvitation(
                principal.SignedInOwner(),
                new Domain.Auth.InvitationId(id),
                cancellationToken
            )
        ).Match<Results<NoContent, ProblemHttpResult>>(
            _ => TypedResults.NoContent(),
            error => error.ToProblem()
        );
}
