namespace AmberRow.Analyzers.Tests.TestSkipping;

using AmberRow.Analyzers.Tests.Testing;
using AmberRow.Analyzers.TestSkipping;

public sealed class SkippedTestTests
{
    [Theory]
    [InlineData("[Fact(Skip = \"flaky\")]")]
    [InlineData("[Fact(Explicit = true)]")]
    [InlineData("[Theory(SkipUnless = nameof(Enabled), Skip = \"off\")]")]
    [InlineData("[Fact(SkipWhen = nameof(Enabled), Skip = \"off\")]")]
    [InlineData("[Fact(SkipExceptions = new[] { typeof(System.Exception) })]")]
    [InlineData("[Fact, Trait(\"a\", \"b\")] [InlineData(Skip = \"broken\")]")]
    public async Task A_test_that_is_skipped_or_made_explicit_is_reported(string attributes)
    {
        var source = $$"""
            using Xunit;

            public sealed class SomeTests
            {
                public static bool Enabled => true;

                {{attributes}}
                public void Works() { }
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
