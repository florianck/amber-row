namespace AmberRow.Api.Autofill;

using System.Text.Json;
using System.Threading.Channels;
using AmberRow.Application.Autofill;
using AmberRow.Domain;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Http.Json;
using Microsoft.Extensions.Options;

internal sealed partial class LookupStream(
    Application.Autofill.Autofill autofill,
    ReservedLookup reserved
) : IResult
{
    public const string ContentType = "application/x-ndjson";

    public async Task ExecuteAsync(HttpContext httpContext)
    {
        var aborted = httpContext.RequestAborted;
        var response = httpContext.Response;
        response.ContentType = ContentType;
        response.Headers.CacheControl = "no-store, no-transform";
        response.Headers["X-Accel-Buffering"] = "no";
        httpContext.Features.GetRequiredFeature<IHttpResponseBodyFeature>().DisableBuffering();

        var steps = Channel.CreateUnbounded<Application.Autofill.LookupStep>();
        using var abandon = CancellationTokenSource.CreateLinkedTokenSource(aborted);
        var lookingUp = LookUp(steps.Writer, abandon.Token);
        try
        {
            await Relay(httpContext, steps.Reader, lookingUp, aborted);
        }
        finally
        {
            // The request's services end with it, so the Lookup has to end first.
            await abandon.CancelAsync();
            await ((Task)lookingUp).ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing);
        }
    }

    private async Task<Result<FinishedLookup>> LookUp(
        ChannelWriter<Application.Autofill.LookupStep> steps,
        CancellationToken cancellationToken
    )
    {
        try
        {
            return await autofill.LookUp(reserved, step => steps.TryWrite(step), cancellationToken);
        }
        finally
        {
            steps.TryComplete();
        }
    }

    private static async Task Relay(
        HttpContext httpContext,
        ChannelReader<Application.Autofill.LookupStep> steps,
        Task<Result<FinishedLookup>> lookingUp,
        CancellationToken aborted
    )
    {
        var services = httpContext.RequestServices;
        var json = services.GetRequiredService<IOptions<JsonOptions>>().Value.SerializerOptions;
        var silence = services.GetRequiredService<LookupHeartbeat>().Silence;
        var output = httpContext.Response.BodyWriter;

        async Task Write(LookupStep line)
        {
            byte[] bytes = [.. JsonSerializer.SerializeToUtf8Bytes(line, json), (byte)'\n'];
            await output.WriteAsync(bytes, aborted);
        }

        var last = LookupStep.Before;
        while (true)
        {
            using var quiet = CancellationTokenSource.CreateLinkedTokenSource(aborted);
            quiet.CancelAfter(silence);
            try
            {
                if (!await steps.WaitToReadAsync(quiet.Token))
                {
                    break;
                }
            }
            catch (OperationCanceledException) when (!aborted.IsCancellationRequested)
            {
                await Write(last);
                continue;
            }

            while (steps.TryRead(out var step))
            {
                last = LookupStep.From(step);
                await Write(last);
            }
        }

        LookupStep ending;
        try
        {
            ending = (await lookingUp).Match(last.Done, _ => last.Failed());
        }
        catch (Exception broken) when (!aborted.IsCancellationRequested)
        {
            LogBrokenLookup(services.GetRequiredService<ILogger<LookupStream>>(), broken);
            ending = last.Failed();
        }

        await Write(ending);
    }

    [LoggerMessage(LogLevel.Error, "A Lookup broke off.")]
    private static partial void LogBrokenLookup(ILogger logger, Exception broken);
}
