namespace AmberRow.Api.Tests.Testing;

using System.Net;
using Microsoft.Net.Http.Headers;

// CookieContainer judges expiry by the real time, so it would drop a cookie issued by an app whose clock is far enough in the past.
public sealed class BrowserCookies(TimeProvider clock) : DelegatingHandler
{
    private readonly CookieContainer jar = new();

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken
    )
    {
        var page = request.RequestUri
            ?? throw new InvalidOperationException("The request has no URI.");
        var cookies = jar.GetCookieHeader(page);
        if (cookies.Length > 0)
        {
            request.Headers.Add(HeaderNames.Cookie, cookies);
        }

        var response = await base.SendAsync(request, cancellationToken);
        if (response.Headers.TryGetValues(HeaderNames.SetCookie, out var issued))
        {
            foreach (var cookie in SetCookieHeaderValue.ParseList([.. issued]))
            {
                cookie.Expires += TimeProvider.System.GetUtcNow() - clock.GetUtcNow();
                jar.SetCookies(page, cookie.ToString());
            }
        }

        return response;
    }
}
