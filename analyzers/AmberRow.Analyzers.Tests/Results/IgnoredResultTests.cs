namespace AmberRow.Analyzers.Tests.Results;

using AmberRow.Analyzers.Results;
using AmberRow.Analyzers.Tests.Testing;

public sealed class IgnoredResultTests
{
    private const string ResultTypes = """
        namespace AmberRow.Domain
        {
            public sealed class Result { }
            public sealed class Result<T> { }
        }
        """;

    [Theory]
    [InlineData("cabinets.Rename();")]
    [InlineData("cabinets.Add();")]
    [InlineData("await cabinets.Delete();")]
    [InlineData("await cabinets.Create();")]
    [InlineData("_ = cabinets.Rename();")]
    [InlineData("_ = await cabinets.Create();")]
    public async Task A_returned_Result_that_is_ignored_is_reported(string statement)
    {
        var diagnostics = await Analysis.Run(new IgnoredResultAnalyzer(), Using(statement));

        Assert.Equal(["AR0001"], diagnostics.Ids());
    }

    [Theory]
    [InlineData("var result = cabinets.Rename();")]
    [InlineData("var result = await cabinets.Delete();")]
    [InlineData("cabinets.Touch();")]
    [InlineData("await cabinets.Save();")]
    [InlineData("cabinets.Count();")]
    public async Task A_used_Result_or_a_value_that_is_not_a_Result_is_not_reported(
        string statement
    )
    {
        var diagnostics = await Analysis.Run(new IgnoredResultAnalyzer(), Using(statement));

        Assert.Empty(diagnostics);
    }

    [Fact]
    public async Task A_type_named_Result_outside_Amber_Row_may_be_ignored()
    {
        const string source = """
            namespace Elsewhere
            {
                public sealed class Result { }
                public static class Calls
                {
                    public static Result Make() => new();
                    public static void Use() { Make(); }
                }
            }
            """;

        var diagnostics = await Analysis.Run(new IgnoredResultAnalyzer(), source);

        Assert.Empty(diagnostics);
    }

    private static string Using(string statement) =>
        ResultTypes
        + $$"""

            namespace AmberRow.Application.Cabinets
            {
                using System.Threading.Tasks;
                using AmberRow.Domain;

                public sealed class Cabinets
                {
                    public Result Rename() => new();
                    public Result<int> Add() => new();
                    public Task<Result> Delete() => Task.FromResult(new Result());
                    public ValueTask<Result<int>> Create() => new(new Result<int>());
                    public void Touch() { }
                    public Task Save() => Task.CompletedTask;
                    public int Count() => 0;
                }

                public static class Caller
                {
                    public static async Task Call(Cabinets cabinets)
                    {
                        {{statement}}
                    }
                }
            }
            """;
}
