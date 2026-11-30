namespace AmberRow.Infrastructure.Autofill;

internal sealed class AnthropicOptions
{
    public const string Section = "Anthropic";

    public Uri BaseUrl { get; set; } = new("https://api.anthropic.com");

    public string? ApiKey { get; set; }

    public string Model { get; set; } = "claude-sonnet-5-5";

    public TimeSpan Timeout { get; set; } = TimeSpan.FromSeconds(30);
}
