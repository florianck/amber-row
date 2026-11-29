namespace AmberRow.Analyzers.Suppressions;

using System;
using System.Collections.Immutable;
using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Diagnostics;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class SuppressionAnalyzer : DiagnosticAnalyzer
{
    private const string FixInstead =
        "Fix the cause. If the rule itself is wrong for Amber Row, disable it in .editorconfig with the reason, where the owner reviews it.";

    private static readonly DiagnosticDescriptor Pragma = new(
        "AR0002",
        "Warnings must not be disabled with #pragma",
        "This #pragma turns a warning off and hides a diagnostic. " + FixInstead,
        "Suppression",
        DiagnosticSeverity.Error,
        isEnabledByDefault: true
    );

    private static readonly DiagnosticDescriptor Attribute = new(
        "AR0003",
        "Diagnostics must not be suppressed with an attribute",
        "'[{0}]' hides a diagnostic. " + FixInstead,
        "Suppression",
        DiagnosticSeverity.Error,
        isEnabledByDefault: true
    );

    private static readonly ImmutableHashSet<string> SuppressionAttributes =
    [
        "System.Diagnostics.CodeAnalysis.SuppressMessageAttribute",
        "System.Diagnostics.CodeAnalysis.UnconditionalSuppressMessageAttribute",
    ];

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics =>
        [Pragma, Attribute];

    public override void Initialize(AnalysisContext context)
    {
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.None);
        context.EnableConcurrentExecution();
        context.RegisterSyntaxTreeAction(AnalyzePragmas);
        context.RegisterSyntaxNodeAction(AnalyzeAttribute, SyntaxKind.Attribute);
    }

    private static void AnalyzePragmas(SyntaxTreeAnalysisContext context)
    {
        var disablingPragmas = context
            .Tree.GetRoot(context.CancellationToken)
            .DescendantTrivia(descendIntoTrivia: true)
            .Select(trivia => trivia.GetStructure())
            .OfType<PragmaWarningDirectiveTriviaSyntax>()
            .Where(pragma => pragma.DisableOrRestoreKeyword.IsKind(SyntaxKind.DisableKeyword));
        foreach (var pragma in disablingPragmas)
        {
            context.ReportDiagnostic(Diagnostic.Create(Pragma, pragma.GetLocation()));
        }
    }

    private static void AnalyzeAttribute(SyntaxNodeAnalysisContext context)
    {
        var attributeType = context
            .SemanticModel.GetSymbolInfo(context.Node, context.CancellationToken)
            .Symbol?.ContainingType;
        if (
            attributeType is not null
            && SuppressionAttributes.Contains(attributeType.ToDisplayString())
        )
        {
            context.ReportDiagnostic(
                Diagnostic.Create(Attribute, context.Node.GetLocation(), attributeType.Name)
            );
        }
    }
}
