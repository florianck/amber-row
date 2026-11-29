namespace AmberRow.Analyzers.Tests.TypeSystem;

using AmberRow.Analyzers.Tests.Testing;
using AmberRow.Analyzers.TypeSystem;

public sealed class TypeSystemTests
{
    [Theory]
    [InlineData("string name = null!;")]
    [InlineData("string name = Find()!;")]
    [InlineData("var length = Find()!.Length;")]
    [InlineData("string name = default!;")]
    public async Task The_null_forgiving_operator_is_reported(string statement)
    {
        var diagnostics = await Analysis.Run(new TypeSystemAnalyzer(), InMethod(statement));

        Assert.Equal(["AR0005"], diagnostics.Ids());
    }

    [Theory]
    [InlineData("var missing = !(Find() is null);")]
    [InlineData("var found = Find() != null;")]
    [InlineData("var length = Find()?.Length ?? 0;")]
    public async Task Negation_and_null_checks_are_not_reported(string statement)
    {
        var diagnostics = await Analysis.Run(new TypeSystemAnalyzer(), InMethod(statement));

        Assert.Empty(diagnostics);
    }

    [Theory]
    [InlineData("dynamic value = 1;")]
    [InlineData("var values = new System.Collections.Generic.List<dynamic>();")]
    public async Task The_dynamic_type_is_reported(string statement)
    {
        var diagnostics = await Analysis.Run(new TypeSystemAnalyzer(), InMethod(statement));

        Assert.Equal(["AR0006"], diagnostics.Ids());
    }

    [Fact]
    public async Task A_variable_named_dynamic_is_not_reported()
    {
        var diagnostics = await Analysis.Run(
            new TypeSystemAnalyzer(),
            InMethod("var dynamic = 1;")
        );

        Assert.Empty(diagnostics);
    }

    private static string InMethod(string statement) => $$"""
        public static class Code
        {
            private static string? Find() => null;

            public static void Run()
            {
                {{statement}}
            }
        }
        """;
}
