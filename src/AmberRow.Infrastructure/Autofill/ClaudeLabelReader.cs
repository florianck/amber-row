namespace AmberRow.Infrastructure.Autofill;

using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using Microsoft.Extensions.Logging;

internal sealed partial class ClaudeLabelReader(
    HttpClient client,
    AnthropicOptions options,
    ILogger<ClaudeLabelReader> logger
) : ILabelReader
{
    private const int MaximumAnswerTokens = 2048;

    public async Task<Result<LabelReading>> Read(
        IReadOnlyList<Photo> photos,
        CancellationToken cancellationToken
    )
    {
        if (string.IsNullOrWhiteSpace(options.ApiKey))
        {
            LogNoApiKey(logger);
            return AutofillErrors.ReadingFailed;
        }

        try
        {
            using var request = Request(photos, options.ApiKey);
            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                var (type, reason) = await Refusal(response, cancellationToken);
                LogRefused(logger, (int)response.StatusCode, type, reason);
                return AutofillErrors.ReadingFailed;
            }

            var message = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
            if (LabelAnswer.Parse(message) is { } reading)
            {
                return reading;
            }

            LogUnreadableAnswer(logger);
            return AutofillErrors.ReadingFailed;
        }
        catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            LogTimedOut(logger, options.Timeout);
            return AutofillErrors.ReadingFailed;
        }
        catch (HttpRequestException unreachable)
        {
            LogUnreachable(logger, unreachable.HttpRequestError);
            return AutofillErrors.ReadingFailed;
        }
        catch (JsonException)
        {
            LogUnreadableAnswer(logger);
            return AutofillErrors.ReadingFailed;
        }
    }

    // Claude's error body names why it refused, e.g. an unsupported request; it never holds the key or the photo.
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

    // The Messages API of https://docs.anthropic.com/en/api/messages. Current models refuse a forced tool call
    // (tool_choice "tool" or "any"), so the prompt asks for the tool and a reply without it counts as unreadable.
    private HttpRequestMessage Request(IReadOnlyList<Photo> photos, string apiKey)
    {
        var body = new JsonObject
        {
            ["model"] = options.Model,
            ["max_tokens"] = MaximumAnswerTokens,
            ["system"] = LabelPrompt.System,
            ["tools"] = new JsonArray(
                new JsonObject
                {
                    ["name"] = LabelPrompt.Tool,
                    ["description"] = "Records what the photos show about the bottle.",
                    ["input_schema"] = LabelPrompt.InputSchema(),
                }
            ),
            ["tool_choice"] = new JsonObject { ["type"] = "auto" },
            ["messages"] = new JsonArray(
                new JsonObject
                {
                    ["role"] = "user",
                    ["content"] = new JsonArray([
                        .. photos.Select(photo => new JsonObject
                        {
                            ["type"] = "image",
                            ["source"] = new JsonObject
                            {
                                ["type"] = "base64",
                                ["media_type"] = photo.MediaType,
                                ["data"] = Convert.ToBase64String(photo.Bytes.Span),
                            },
                        }),
                        new JsonObject { ["type"] = "text", ["text"] = LabelPrompt.Request },
                    ]),
                }
            ),
        };
        var request = new HttpRequestMessage(HttpMethod.Post, "v1/messages")
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add("x-api-key", apiKey);
        request.Headers.Add("anthropic-version", "2023-06-01");
        return request;
    }

    [LoggerMessage(
        LogLevel.Warning,
        "Autofill is off: the setting 'Anthropic:ApiKey' is not configured."
    )]
    private static partial void LogNoApiKey(ILogger logger);

    [LoggerMessage(
        LogLevel.Warning,
        "Claude refused to read the label with status {StatusCode}: {ErrorType}, {Reason}"
    )]
    private static partial void LogRefused(
        ILogger logger,
        int statusCode,
        string errorType,
        string reason
    );

    [LoggerMessage(LogLevel.Warning, "Claude gave no answer in the label's schema.")]
    private static partial void LogUnreadableAnswer(ILogger logger);

    [LoggerMessage(LogLevel.Warning, "Claude did not answer within {Timeout}.")]
    private static partial void LogTimedOut(ILogger logger, TimeSpan timeout);

    [LoggerMessage(LogLevel.Warning, "Claude was unreachable: {Error}.")]
    private static partial void LogUnreachable(ILogger logger, HttpRequestError error);
}
