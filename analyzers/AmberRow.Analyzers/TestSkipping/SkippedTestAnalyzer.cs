namespace AmberRow.Analyzers.TestSkipping;

using System;
using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Diagnostics;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class SkippedTestAnalyzer : DiagnosticAnalyzer
{
    private static readonly DiagnosticDescriptor Rule = new(
        "AR0007",
        "Tests must not be skipped",
        "'{0}' keeps a test from running. Every test runs on every PR: fix the test or the code it tests, or delete a test that no longer describes wanted behaviour.",
        "Tests",
        DiagnosticSeverity.Error,
        isEnabledByDefault: true
    );

    private static readonly ImmutableHashSet<string> SkippingArguments =
    [
        "Skip",
        "SkipUnless",
        "SkipWhen",
        "SkipType",
        "SkipExceptions",
        "Explicit",
    ];

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [Rule];

    public override void Initialize(AnalysisContext context)
    {
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.None);
        context.EnableConcurrentExecution();
        context.RegisterSyntaxNodeAction(AnalyzeArgument, SyntaxKind.AttributeArgument);
    }

    private static void AnalyzeArgument(SyntaxNodeAnalysisContext context)
    {
        var argument = (AttributeArgumentSyntax)context.Node;
        var name = argument.NameEquals?.Name.Identifier.ValueText;
        if (
            name is null
            || !SkippingArguments.Contains(name)
            || argument.Parent?.Parent is not AttributeSyntax attribute
            || !IsXunitAttribute(
                context.SemanticModel.GetSymbolInfo(attribute, context.CancellationToken).Symbol
            )
        )
        {
            return;
        }

        context.ReportDiagnostic(Diagnostic.Create(Rule, argument.GetLocation(), name));
    }

    private static bool IsXunitAttribute(ISymbol? constructor)
    {
        for (var type = constructor?.ContainingType; type is not null; type = type.BaseType)
        {
            if (
                string.Equals(
                    type.ContainingNamespace.ToDisplayString(),
                    "Xunit",
                    StringComparison.Ordinal
                )
            )
            {
                return true;
            }
        }

        return false;
    }
}
