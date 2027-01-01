namespace AmberRow.Infrastructure.Autofill;

using System.Text.Json.Nodes;
using AmberRow.Application.Autofill;
using AmberRow.Domain;
using AmberRow.Domain.Autofill;
using AmberRow.Infrastructure.Claude;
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
        bool labelOnly,
        CancellationToken cancellationToken
    )
    {
        var message = await new ClaudeMessages(client, options, logger).Send(
            Body(photos, labelOnly),
            options.Model,
            options.Timeout,
            cancellationToken
        );
        if (message is not { } answer)
        {
            return AutofillErrors.ReadingFailed;
        }

        if (LabelAnswer.Parse(answer, labelOnly) is { } reading)
        {
            return reading;
        }

        LogUnreadableAnswer(logger);
        return AutofillErrors.ReadingFailed;
    }

    // Current models refuse a forced tool call (tool_choice "tool" or "any"), so the prompt asks for the tool and a
    // reply without it counts as unreadable.
    private static JsonObject Body(IReadOnlyList<Photo> photos, bool labelOnly) =>
        new()
        {
            ["max_tokens"] = MaximumAnswerTokens,
            ["system"] = labelOnly ? LabelOnlyPrompt.System : LabelPrompt.System,
            ["tools"] = new JsonArray(
                new JsonObject
                {
                    ["name"] = LabelPrompt.Tool,
                    ["description"] = "Records what the photos show about the bottle.",
                    ["input_schema"] = labelOnly
                        ? LabelOnlyPrompt.InputSchema()
                        : LabelPrompt.InputSchema(),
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

    [LoggerMessage(LogLevel.Warning, "Claude gave no answer in the label's schema.")]
    private static partial void LogUnreadableAnswer(ILogger logger);
}
