namespace AmberRow.Analyzers.Tests.Suppressions;

using AmberRow.Analyzers.Suppressions;
using AmberRow.Analyzers.Tests.Testing;

public sealed class SuppressionTests
{
    [Theory]
    [InlineData("#pragma warning disable CS0168")]
    [InlineData("#pragma warning disable")]
    public async Task A_pragma_that_disables_a_warning_is_reported(string pragma)
    {
        var source = $$"""
            {{pragma}}
            public static class Code { }
            """;

        var diagnostics = await Analysis.Run(new SuppressionAnalyzer(), source);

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
    [InlineData("[SuppressMessage(\"Style\", \"IDE0001\")]")]
    [InlineData("[UnconditionalSuppressMessage(\"Trimming\", \"IL2026\")]")]
    [InlineData(
        "[System.Diagnostics.CodeAnalysis.SuppressMessageAttribute(\"Style\", \"IDE0001\")]"
    )]
    public async Task An_attribute_that_suppresses_a_diagnostic_is_reported(string attribute)
    {
        var source = $$"""
            using System.Diagnostics.CodeAnalysis;
            {{attribute}}
            public static class Code { }
            """;

        var diagnostics = await Analysis.Run(new SuppressionAnalyzer(), source);

        Assert.Equal(["AR0003"], diagnostics.Ids());
    }

    [Fact]
    public async Task An_assembly_level_suppression_is_reported()
    {
        const string source = """
            [assembly: System.Diagnostics.CodeAnalysis.SuppressMessage("Style", "IDE0001")]
            """;

        var diagnostics = await Analysis.Run(new SuppressionAnalyzer(), source);

        Assert.Equal(["AR0003"], diagnostics.Ids());
    }

    [Theory]
    [InlineData("1701,1702,CA1707")]
    [InlineData("1701;1702;NU1603")]
    [InlineData("CS0168")]
    public async Task A_project_that_adds_to_NoWarn_is_reported(string noWarn)
    {
        var diagnostics = await Analysis.Run(
            new SuppressionAnalyzer(),
            "public static class Code { }",
            new Dictionary<string, string>(StringComparer.Ordinal)
            {
                ["build_property.AmberRowNoWarn"] = noWarn,
            },
            []
        );

        Assert.Equal(["AR0004"], diagnostics.Ids());
    }

    [Theory]
    [InlineData("1701,1702")]
    [InlineData(" 1701 , 1702 ")]
    [InlineData("")]
    public async Task The_compiler_defaults_in_NoWarn_are_not_reported(string noWarn)
    {
        var diagnostics = await Analysis.Run(
            new SuppressionAnalyzer(),
            "public static class Code { }",
            new Dictionary<string, string>(StringComparer.Ordinal)
            {
                ["build_property.AmberRowNoWarn"] = noWarn,
            },
            []
        );

        Assert.Empty(diagnostics);
    }
}
