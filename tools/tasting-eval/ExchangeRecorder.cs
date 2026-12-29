namespace AmberRow.TastingEval;

internal sealed class ExchangeRecorder(Exchange exchange) : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken
    )
    {
        var response = await base.SendAsync(request, cancellationToken);
        await response.Content.LoadIntoBufferAsync(cancellationToken);
        exchange.Status = (int)response.StatusCode;
        exchange.Body = await response.Content.ReadAsStringAsync(cancellationToken);
        return response;
    }
}
