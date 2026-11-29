namespace AmberRow.Analyzers.Tests.TestSkipping;

using AmberRow.Analyzers.Tests.Testing;
using AmberRow.Analyzers.TestSkipping;

public sealed class SkippedTestTests
{
    [Theory]
    [InlineData("fact-skip")]
    [InlineData("theory-skip-unless")]
    [InlineData("fact-skip-when")]
    public async Task A_test_that_is_skipped_is_reported(string snippet)
    {
        var diagnostics = await Analysis.Run(new SkippedTestAnalyzer(), Snippets.Named(snippet));

        Assert.NotEmpty(diagnostics);
        Assert.All(diagnostics, diagnostic => Assert.Equal("AR0007", diagnostic.Id));
    }

    [Theory]
    [InlineData("[Fact(Explicit = true)]")]
    [InlineData("[Fact(SkipExceptions = new[] { typeof(System.Exception) })]")]
    [InlineData("[Theory] [InlineData(1, Skip = \"broken\")]")]
    public async Task A_test_that_is_made_explicit_or_skips_on_exceptions_or_data_is_reported(
        string attributes
    )
    {
        var source = $$"""
            using Xunit;

            public sealed class SomeTests
            {
                {{attributes}}
                public void Works(int value = 0) { }
            }
            """;

        var diagnostics = await Analysis.Run(new SkippedTestAnalyzer(), source);

        Assert.NotEmpty(diagnostics);
        Assert.All(diagnostics, diagnostic => Assert.Equal("AR0007", diagnostic.Id));
    }

    [Fact]
    public async Task A_test_that_runs_is_not_reported()
    {
        const string source = """
            using Xunit;

            public sealed class SomeTests
            {
                [Fact(DisplayName = "runs", Timeout = 1000)]
                public void Works() { }
            }
            """;

        var diagnostics = await Analysis.Run(new SkippedTestAnalyzer(), source);

        Assert.Empty(diagnostics);
    }

    [Fact]
    public async Task A_Skip_argument_on_an_attribute_outside_xUnit_is_not_reported()
    {
        const string source = """
            [System.AttributeUsage(System.AttributeTargets.Class)]
            public sealed class PagingAttribute : System.Attribute
            {
                public int Skip { get; set; }
            }

            [Paging(Skip = 10)]
            public sealed class Page { }
            """;

        var diagnostics = await Analysis.Run(new SkippedTestAnalyzer(), source);

        Assert.Empty(diagnostics);
    }
}
