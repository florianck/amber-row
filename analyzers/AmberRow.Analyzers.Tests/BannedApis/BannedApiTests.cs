namespace AmberRow.Analyzers.Tests.BannedApis;

using System.Collections.Immutable;
using System.Globalization;
using System.Reflection;
using AmberRow.Analyzers.Tests.Testing;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Text;

public sealed class BannedApiTests
{
    [Theory]
    [InlineData(
        "[assembly: System.Runtime.CompilerServices.InternalsVisibleTo(\"Other\")]",
        "InternalsVisibleToAttribute"
    )]
    [InlineData(
        "static class C { static object? F(object o) => o.GetType().GetField(\"f\", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance); }",
        "NonPublic"
    )]
    [InlineData(
        "static class C { [System.Runtime.CompilerServices.UnsafeAccessor(System.Runtime.CompilerServices.UnsafeAccessorKind.Field, Name = \"f\")] static extern ref int F(object o); }",
        "UnsafeAccessorAttribute"
    )]
    [InlineData("static class C { static void F() => Xunit.Assert.Skip(\"later\"); }", "Skip")]
    [InlineData(
        "static class C { static void F() => Xunit.Assert.SkipUnless(false, \"later\"); }",
        "SkipUnless"
    )]
    [InlineData(
        "static class C { static void F() => Xunit.Assert.SkipWhen(true, \"later\"); }",
        "SkipWhen"
    )]
    [InlineData("static class C { static object F() => System.DateTime.Now; }", "Now")]
    [InlineData("static class C { static object F() => System.DateTime.UtcNow; }", "UtcNow")]
    [InlineData("static class C { static object F() => System.DateTime.Today; }", "Today")]
    [InlineData("static class C { static object F() => System.DateTimeOffset.Now; }", "Now")]
    [InlineData("static class C { static object F() => System.DateTimeOffset.UtcNow; }", "UtcNow")]
    public async Task A_banned_api_is_reported_with_what_to_use_instead(
        string source,
        string bannedName
    )
    {
        var diagnostics = await RunBannedApiAnalyzers(source);

        Assert.NotEmpty(diagnostics);
        Assert.All(diagnostics, diagnostic =>
        {
            Assert.Equal("RS0030", diagnostic.Id);
            Assert.Matches(
                $@"'[\w.]*{bannedName}[^']*' is banned in this project: \w+",
                diagnostic.GetMessage(CultureInfo.InvariantCulture)
            );
        });
    }

    [Fact]
    public async Task The_clock_is_read_through_TimeProvider()
    {
        var diagnostics = await RunBannedApiAnalyzers(
            "static class C { static object F(System.TimeProvider clock) => clock.GetUtcNow(); }"
        );

        Assert.Empty(diagnostics);
    }

    private static async Task<ImmutableArray<Diagnostic>> RunBannedApiAnalyzers(string source)
    {
        var bannedSymbols = Path.Combine(AppContext.BaseDirectory, "BannedSymbols.txt");
        var diagnostics = await Task.WhenAll(
            BannedApiAnalyzers()
                .Select(analyzer =>
                    Analysis.Run(
                        analyzer,
                        source,
                        new Dictionary<string, string>(StringComparer.Ordinal),
                        [new FileText(bannedSymbols)]
                    )
                )
        );
        return [.. diagnostics.SelectMany(found => found)];
    }

    private static IEnumerable<DiagnosticAnalyzer> BannedApiAnalyzers() =>
        Directory
            .GetFiles(Path.Combine(AppContext.BaseDirectory, "BannedApiAnalyzers"), "*.dll")
            .Select(Assembly.LoadFrom)
            .SelectMany(assembly => assembly.GetExportedTypes())
            .Where(type =>
                type.IsDefined(typeof(DiagnosticAnalyzerAttribute))
                && type.GetCustomAttribute<DiagnosticAnalyzerAttribute>()
                    ?.Languages.Contains(LanguageNames.CSharp) == true
            )
            .Select(Activator.CreateInstance)
            .OfType<DiagnosticAnalyzer>();

    private sealed class FileText(string path) : AdditionalText
    {
        public override string Path => path;

        public override SourceText GetText(CancellationToken cancellationToken = default) =>
            SourceText.From(File.ReadAllText(path));
    }
}
