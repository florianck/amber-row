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
            .ProducesProblem(StatusCodes.Status403Forbidden);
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
        return endpoints;
    }

    private static async Task<Results<Ok<Registration>, ProblemHttpResult>> Register(
        FirstOwnerRegistration registration,
        Auth auth,
        HttpContext http,
        CancellationToken cancellationToken
    )
    {
        if (
            (await auth.RegisterFirstOwner(registration, cancellationToken)).IsFailure(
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
}
