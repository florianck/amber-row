namespace AmberRow.Infrastructure.Claude;

using System.Diagnostics;
using System.Net.Http.Json;
using System.Net.ServerSentEvents;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Logging;

internal sealed partial class ClaudeMessages(
    HttpClient client,
    AnthropicOptions options,
    ILogger logger
)
{
    private static readonly TimeSpan LongestRetryWait = TimeSpan.FromSeconds(15);

    // The Messages API of https://docs.anthropic.com/en/api/messages. No message means that Claude gave none; the
    // reason is logged here.
    public Task<JsonElement?> Send(
        JsonObject body,
        string model,
        TimeSpan timeLimit,
        CancellationToken cancellationToken
    )
    {
        body["model"] = model;
        return Within(
            timeLimit,
            async limited =>
            {
                var started = Stopwatch.GetTimestamp();
                using var response = await Post(
                    body,
                    HttpCompletionOption.ResponseContentRead,
                    limited
                );
                if (!response.IsSuccessStatusCode)
                {
                    await LogRefusal(response, limited);
                    return null;
                }

                var message = await response.Content.ReadFromJsonAsync<JsonElement>(limited);
                LogAnswer(message, started);
                return message;
            },
            cancellationToken
        );
    }

    public Task<JsonElement?> SendStreaming(
        JsonObject body,
        string model,
        TimeSpan timeLimit,
        Action<JsonElement> blockEnded,
        CancellationToken cancellationToken
    )
    {
        body["model"] = model;
        body["stream"] = true;
        return Within(
            timeLimit,
            async limited =>
            {
                var started = Stopwatch.GetTimestamp();
                var response = await Post(body, HttpCompletionOption.ResponseHeadersRead, limited);
                try
                {
                    if (
                        RetryWait(response, timeLimit - Stopwatch.GetElapsedTime(started)) is
                        { } wait
                    )
                    {
                        LogRetrying(logger, (int)response.StatusCode, wait);
                        response.Dispose();
                        await Task.Delay(wait, limited);
                        response = await Post(
                            body,
                            HttpCompletionOption.ResponseHeadersRead,
                            limited
                        );
                    }

                    if (!response.IsSuccessStatusCode)
                    {
                        await LogRefusal(response, limited);
                        return null;
                    }

                    var message = await Streamed(response, blockEnded, limited);
                    if (message is { } answer)
                    {
                        LogAnswer(answer, started);
                    }

                    return message;
                }
                finally
                {
                    response.Dispose();
                }
            },
            cancellationToken
        );
    }

    private async Task<JsonElement?> Within(
        TimeSpan timeLimit,
        Func<CancellationToken, Task<JsonElement?>> call,
        CancellationToken cancellationToken
    )
    {
        if (string.IsNullOrWhiteSpace(options.ApiKey))
        {
            LogNoApiKey(logger);
            return null;
        }

        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(timeLimit);
        try
        {
            return await call(limit.Token);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            LogTimedOut(logger, timeLimit);
            return null;
        }
        catch (HttpRequestException unreachable)
        {
            LogUnreachable(logger, unreachable.HttpRequestError);
            return null;
        }
        catch (IOException)
        {
            LogCutOff(logger);
            return null;
        }
        catch (JsonException)
        {
            LogNoJson(logger);
            return null;
        }
    }

    private async Task<HttpResponseMessage> Post(
        JsonObject body,
        HttpCompletionOption completion,
        CancellationToken cancellationToken
    )
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "v1/messages")
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add("x-api-key", options.ApiKey);
        request.Headers.Add("anthropic-version", "2023-06-01");
        return await client.SendAsync(request, completion, cancellationToken);
    }

    private static TimeSpan? RetryWait(HttpResponseMessage response, TimeSpan timeLeft)
    {
        if ((int)response.StatusCode is not (429 or 529))
        {
            return null;
        }

        var wait = response.Headers.RetryAfter?.Delta ?? LongestRetryWait;
        return wait <= LongestRetryWait && wait < timeLeft ? wait : null;
    }

    private async Task<JsonElement?> Streamed(
        HttpResponseMessage response,
        Action<JsonElement> blockEnded,
        CancellationToken cancellationToken
    )
    {
        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        var message = new StreamedMessage();
        await foreach (var item in SseParser.Create(stream).EnumerateAsync(cancellationToken))
        {
            var data =
                JsonNode.Parse(item.Data) as JsonObject
                ?? throw new JsonException("An event is no object.");
            var kind = data["type"]?.ToString();
            if (kind == "message_stop")
            {
                return message.Whole();
            }

            if (kind == "error")
            {
                var (type, reason) = ErrorOf(JsonSerializer.SerializeToElement(data));
                LogFailedInStream(logger, type, reason);
                return null;
            }

            if (message.Apply(data) is { } block)
            {
                blockEnded(block);
            }
        }

        LogCutOff(logger);
        return null;
    }

    private void LogAnswer(JsonElement message, long started)
    {
        var usage = Property(message, "usage");
        LogAnswered(
            logger,
            Stopwatch.GetElapsedTime(started),
            Count(usage, "input_tokens"),
            Count(usage, "output_tokens"),
            Count(Property(usage, "server_tool_use"), "web_search_requests") ?? 0
        );
    }

    private async Task LogRefusal(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var (type, reason) = await Refusal(response, cancellationToken);
        LogRefused(logger, (int)response.StatusCode, type, reason);
    }

    private static JsonElement Property(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(name, out var value)
            ? value
            : default;

    private static int? Count(JsonElement element, string name) =>
        Property(element, name) is { ValueKind: JsonValueKind.Number } count
        && count.TryGetInt32(out var number)
            ? number
            : null;

    // Claude's error body names why it refused, e.g. an unsupported request; it never holds the key or the content.
    private static async Task<(string Type, string Reason)> Refusal(
        HttpResponseMessage response,
        CancellationToken cancellationToken
    )
    {
        try
        {
            return ErrorOf(
                await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken)
            );
        }
        catch (JsonException)
        {
            return ("unknown", "the body is no JSON");
        }
    }

    private static (string Type, string Reason) ErrorOf(JsonElement body)
    {
        var error = Property(body, "error");
        return error.ValueKind == JsonValueKind.Object
            ? (Text(error, "type"), Text(error, "message"))
            : ("unknown", "no error in the body");

        static string Text(JsonElement error, string name) =>
            Property(error, name) is { ValueKind: JsonValueKind.String } value
                ? value.GetString() ?? ""
                : "";
    }

    [LoggerMessage(
        LogLevel.Warning,
        "Claude is off: the setting 'Anthropic:ApiKey' is not configured."
    )]
    private static partial void LogNoApiKey(ILogger logger);

    [LoggerMessage(
        LogLevel.Information,
        "Claude answered after {Duration} with {InputTokens} input tokens, {OutputTokens} output tokens and {Searches} searches."
    )]
    private static partial void LogAnswered(
        ILogger logger,
        TimeSpan duration,
        int? inputTokens,
        int? outputTokens,
        int searches
    );

    [LoggerMessage(
        LogLevel.Warning,
        "Claude refused the request with status {StatusCode}: {ErrorType}, {Reason}"
    )]
    private static partial void LogRefused(
        ILogger logger,
        int statusCode,
        string errorType,
        string reason
    );

    [LoggerMessage(LogLevel.Warning, "Claude's answer is no JSON.")]
    private static partial void LogNoJson(ILogger logger);

    [LoggerMessage(LogLevel.Warning, "Claude did not answer within {Timeout}.")]
    private static partial void LogTimedOut(ILogger logger, TimeSpan timeout);

    [LoggerMessage(LogLevel.Warning, "Claude was unreachable: {Error}.")]
    private static partial void LogUnreachable(ILogger logger, HttpRequestError error);

    [LoggerMessage(LogLevel.Information, "Claude is busy ({StatusCode}), asking again in {Wait}.")]
    private static partial void LogRetrying(ILogger logger, int statusCode, TimeSpan wait);

    [LoggerMessage(LogLevel.Warning, "Claude's answer broke off: {ErrorType}, {Reason}")]
    private static partial void LogFailedInStream(ILogger logger, string errorType, string reason);

    [LoggerMessage(
        LogLevel.Warning,
        "The connection to Claude broke before the answer was complete."
    )]
    private static partial void LogCutOff(ILogger logger);
}
