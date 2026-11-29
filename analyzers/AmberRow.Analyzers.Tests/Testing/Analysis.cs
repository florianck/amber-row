namespace AmberRow.Analyzers.Tests.Testing;

using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Diagnostics;

internal static class Analysis
{
    private static readonly ImmutableArray<MetadataReference> References =
    [
        .. (
            AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES") as string
            ?? throw new InvalidOperationException(
                "The runtime lists no trusted platform assemblies."
            )
        )
            .Split(Path.PathSeparator)
            .Select(path => MetadataReference.CreateFromFile(path)),
        MetadataReference.CreateFromFile(typeof(FactAttribute).Assembly.Location),
        MetadataReference.CreateFromFile(typeof(Assert).Assembly.Location),
    ];

    public static Task<ImmutableArray<Diagnostic>> Run(
        DiagnosticAnalyzer analyzer,
        string source
    ) => Run(analyzer, source, []);

    public static async Task<ImmutableArray<Diagnostic>> Run(
        DiagnosticAnalyzer analyzer,
        string source,
        ImmutableArray<AdditionalText> additionalFiles
    )
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var compilation = CSharpCompilation.Create(
            "Analyzed",
            [CSharpSyntaxTree.ParseText(source, cancellationToken: cancellationToken)],
            References,
            new CSharpCompilationOptions(
                OutputKind.DynamicallyLinkedLibrary,
                nullableContextOptions: NullableContextOptions.Enable
            )
        );
        Assert.Empty(
            compilation
                .GetDiagnostics(cancellationToken)
                .Where(diagnostic => diagnostic.Severity == DiagnosticSeverity.Error)
        );

        return await compilation
            .WithAnalyzers([analyzer], new AnalyzerOptions(additionalFiles))
            .GetAnalyzerDiagnosticsAsync(cancellationToken);
    }

    public static ImmutableArray<string> Ids(this ImmutableArray<Diagnostic> diagnostics) =>
        [.. diagnostics.Select(diagnostic => diagnostic.Id)];
}
