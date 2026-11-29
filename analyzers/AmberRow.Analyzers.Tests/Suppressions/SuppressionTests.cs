namespace AmberRow.Analyzers.Tests.Suppressions;

using AmberRow.Analyzers.Suppressions;
using AmberRow.Analyzers.Tests.Testing;

public sealed class SuppressionTests
{
    [Theory]
    [InlineData("pragma-with-code")]
    [InlineData("pragma-without-code")]
    public async Task A_pragma_that_disables_a_warning_is_reported(string snippet)
    {
        var diagnostics = await Analysis.Run(new SuppressionAnalyzer(), Snippets.Named(snippet));

        Assert.Equal(["AR0002"], diagnostics.Ids());
    }

    [Fact]
    public async Task A_pragma_that_restores_a_warning_is_not_reported()
    {
        const string source = """
            #pragma warning restore CS0168
            public static class Code { }
            """;

        var diagnostics = await Analysis.Run(new SuppressionAnalyzer(), source);

        Assert.Empty(diagnostics);
    }

    [Theory]
    [InlineData("suppress-message")]
    [InlineData("unconditional-suppress-message")]
    [InlineData("suppress-message-attribute-full-name")]
    [InlineData("assembly-suppress-message")]
    public async Task An_attribute_that_suppresses_a_diagnostic_is_reported(string snippet)
    {
        var diagnostics = await Analysis.Run(new SuppressionAnalyzer(), Snippets.Named(snippet));

        Assert.Equal(["AR0003"], diagnostics.Ids());
    }

    [Fact]
    public async Task Other_attributes_are_not_reported()
    {
        const string source = """
            [System.Obsolete("Use the other one.")]
            public static class Code { }
            """;

        var diagnostics = await Analysis.Run(new SuppressionAnalyzer(), source);

        Assert.Empty(diagnostics);
    }
}
