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

    public async Task<Result<LabelReading>> Read(Photo photo, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(options.ApiKey))
        {
            LogNoApiKey(logger);
            return AutofillErrors.ReadingFailed;
        }

        try
        {
            using var request = Request(photo, options.ApiKey);
            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                LogRefused(logger, (int)response.StatusCode);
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

    // The Messages API of https://docs.anthropic.com/en/api/messages; a forced tool call makes Claude answer in the schema.
    private HttpRequestMessage Request(Photo photo, string apiKey)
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
                    ["description"] = "Records what the photo shows about the bottle.",
                    ["input_schema"] = LabelPrompt.InputSchema(),
                }
            ),
            ["tool_choice"] = new JsonObject { ["type"] = "tool", ["name"] = LabelPrompt.Tool },
            ["messages"] = new JsonArray(
                new JsonObject
                {
                    ["role"] = "user",
                    ["content"] = new JsonArray(
                        new JsonObject
                        {
                            ["type"] = "image",
                            ["source"] = new JsonObject
                            {
                                ["type"] = "base64",
                                ["media_type"] = photo.MediaType,
                                ["data"] = Convert.ToBase64String(photo.Bytes.Span),
                            },
                        },
                        new JsonObject { ["type"] = "text", ["text"] = LabelPrompt.Request }
                    ),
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

    [LoggerMessage(LogLevel.Warning, "Claude refused to read the label with status {StatusCode}.")]
    private static partial void LogRefused(ILogger logger, int statusCode);

    [LoggerMessage(LogLevel.Warning, "Claude gave no answer in the label's schema.")]
    private static partial void LogUnreadableAnswer(ILogger logger);

    [LoggerMessage(LogLevel.Warning, "Claude did not answer within {Timeout}.")]
    private static partial void LogTimedOut(ILogger logger, TimeSpan timeout);

    [LoggerMessage(LogLevel.Warning, "Claude was unreachable: {Error}.")]
    private static partial void LogUnreachable(ILogger logger, HttpRequestError error);
}
