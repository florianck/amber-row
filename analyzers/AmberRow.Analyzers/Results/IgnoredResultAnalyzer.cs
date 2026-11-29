namespace AmberRow.Analyzers.Results;

using System;
using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class IgnoredResultAnalyzer : DiagnosticAnalyzer
{
    private static readonly DiagnosticDescriptor Rule = new(
        "AR0001",
        "A returned Result must not be ignored",
        "The Result of '{0}' is ignored. Handle its error: return it, map it to ProblemDetails at the endpoint, or branch on it. Do not discard it.",
        "Reliability",
        DiagnosticSeverity.Error,
        isEnabledByDefault: true
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [Rule];

    public override void Initialize(AnalysisContext context)
    {
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.None);
        context.EnableConcurrentExecution();
        context.RegisterOperationAction(AnalyzeStatement, OperationKind.ExpressionStatement);
    }

    private static void AnalyzeStatement(OperationAnalysisContext context)
    {
        var ignored = ((IExpressionStatementOperation)context.Operation).Operation switch
        {
            ISimpleAssignmentOperation { Target: IDiscardOperation } discard => discard.Value,
            ISimpleAssignmentOperation or ICompoundAssignmentOperation => null,
            IIncrementOrDecrementOperation => null,
            var expression => expression,
        };
        if (ignored is not null && IsResult(ignored.Type))
        {
            context.ReportDiagnostic(
                Diagnostic.Create(Rule, ignored.Syntax.GetLocation(), ignored.Syntax.ToString())
            );
        }
    }

    private static bool IsResult(ITypeSymbol? type) =>
        type is INamedTypeSymbol { Name: "Result" } named
        && named.ContainingNamespace.ToDisplayString() is var ns
        && (
            string.Equals(ns, "AmberRow", StringComparison.Ordinal)
            || ns.StartsWith("AmberRow.", StringComparison.Ordinal)
        );
}
