namespace AmberRow.Infrastructure.Claude;

using System.Diagnostics;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Logging;

internal sealed partial class ClaudeMessages(
    HttpClient client,
    AnthropicOptions options,
    ILogger logger
)
{
    // The Messages API of https://docs.anthropic.com/en/api/messages. No message means that Claude gave none; the
    // reason is logged here.
    public async Task<JsonElement?> Send(JsonObject body, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(options.ApiKey))
        {
            LogNoApiKey(logger);
            return null;
        }

        body["model"] = options.Model;

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "v1/messages")
            {
                Content = JsonContent.Create(body),
            };
            request.Headers.Add("x-api-key", options.ApiKey);
            request.Headers.Add("anthropic-version", "2023-06-01");

            var started = Stopwatch.GetTimestamp();
            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                var (type, reason) = await Refusal(response, cancellationToken);
                LogRefused(logger, (int)response.StatusCode, type, reason);
                return null;
            }

            var message = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
            LogAnswered(
                logger,
                Stopwatch.GetElapsedTime(started),
                Tokens(message, "input_tokens"),
                Tokens(message, "output_tokens")
            );
            return message;
        }
        catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            LogTimedOut(logger, client.Timeout);
            return null;
        }
        catch (HttpRequestException unreachable)
        {
            LogUnreachable(logger, unreachable.HttpRequestError);
            return null;
        }
        catch (JsonException)
        {
            LogNoJson(logger);
            return null;
        }
    }

    private static int? Tokens(JsonElement message, string name) =>
        message.ValueKind == JsonValueKind.Object
        && message.TryGetProperty("usage", out var usage)
        && usage.ValueKind == JsonValueKind.Object
        && usage.TryGetProperty(name, out var count)
        && count.ValueKind == JsonValueKind.Number
        && count.TryGetInt32(out var tokens)
            ? tokens
            : null;

    // Claude's error body names why it refused, e.g. an unsupported request; it never holds the key or the content.
    private static async Task<(string Type, string Reason)> Refusal(
        HttpResponseMessage response,
        CancellationToken cancellationToken
    )
    {
        try
        {
            var body = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
            return
                body.ValueKind == JsonValueKind.Object
                && body.TryGetProperty("error", out var error)
                ? (Text(error, "type"), Text(error, "message"))
                : ("unknown", "no error in the body");
        }
        catch (JsonException)
        {
            return ("unknown", "the body is no JSON");
        }

        static string Text(JsonElement error, string name) =>
            error.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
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
        "Claude answered after {Duration} with {InputTokens} input tokens and {OutputTokens} output tokens."
    )]
    private static partial void LogAnswered(
        ILogger logger,
        TimeSpan duration,
        int? inputTokens,
        int? outputTokens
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
}
