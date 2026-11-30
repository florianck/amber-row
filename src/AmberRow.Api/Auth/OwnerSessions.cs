namespace AmberRow.Api.Auth;

using System.Globalization;
using System.Security.Claims;
using AmberRow.Api.Problems;
using AmberRow.Application;
using AmberRow.Application.Auth;
using AmberRow.Domain;
using AmberRow.Domain.Auth;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

internal static class OwnerSessions
{
    private const string Scheme = CookieAuthenticationDefaults.AuthenticationScheme;
    private const string OwnerIdClaim = "owner_id";

    private static readonly Error SignedOut = new("auth.signed-out", ErrorKind.Unauthorized);

    public static IServiceCollection AddOwnerSessions(this IServiceCollection services)
    {
        services
            .AddAuthentication(Scheme)
            .AddCookie(Scheme, cookie =>
            {
                cookie.Cookie.Name = "amber_row_session";
                cookie.Cookie.HttpOnly = true;
                cookie.Cookie.SecurePolicy = CookieSecurePolicy.Always;
                cookie.Cookie.SameSite = SameSiteMode.Lax;
                cookie.ExpireTimeSpan = TimeSpan.FromDays(30);
                cookie.SlidingExpiration = true;
                cookie.Events.OnValidatePrincipal = RejectDeletedOwners;
                cookie.Events.OnRedirectToLogin = context =>
                    SignedOut.ToProblem().ExecuteAsync(context.HttpContext);
                cookie.Events.OnRedirectToAccessDenied = context =>
                    SignedOut.ToProblem().ExecuteAsync(context.HttpContext);
            });
        services.AddAuthorization();
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentOwner, SessionOwner>();
        return services;
    }

    public static Task SignInOwner(this HttpContext http, OwnerId owner) =>
        http.SignInAsync(
            Scheme,
            new ClaimsPrincipal(
                new ClaimsIdentity(
                    [
                        new Claim(
                            OwnerIdClaim,
                            owner.Value.ToString("D", CultureInfo.InvariantCulture)
                        ),
                    ],
                    Scheme
                )
            ),
            new AuthenticationProperties { IsPersistent = true }
        );

    public static Task SignOutOwner(this HttpContext http) => http.SignOutAsync(Scheme);

    public static OwnerId SignedInOwner(this ClaimsPrincipal principal) =>
        Guid.TryParse(
            principal.FindFirstValue(OwnerIdClaim),
            CultureInfo.InvariantCulture,
            out var id
        )
            ? new OwnerId(id)
            : throw new InvalidOperationException("The session carries no Owner id.");

    private static async Task RejectDeletedOwners(CookieValidatePrincipalContext context)
    {
        if (context.Principal is not { } principal)
        {
            return;
        }

        var auth = context.HttpContext.RequestServices.GetRequiredService<Auth>();
        var known = await auth.Me(principal.SignedInOwner(), context.HttpContext.RequestAborted);
        if (known.IsFailure(out _, out _))
        {
            context.RejectPrincipal();
            await context.HttpContext.SignOutOwner();
        }
    }
}
