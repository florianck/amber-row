namespace AmberRow.Analyzers.TypeSystem;

using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Diagnostics;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class TypeSystemAnalyzer : DiagnosticAnalyzer
{
    private static readonly DiagnosticDescriptor NullForgiving = new(
        "AR0005",
        "The null-forgiving operator must not be used",
        "'!' tells the compiler a value is not null without proving it. Make the type non-nullable at its source, check for null and handle it, or throw an exception that names what is missing.",
        "TypeSystem",
        DiagnosticSeverity.Error,
        isEnabledByDefault: true
    );

    private static readonly DiagnosticDescriptor Dynamic = new(
        "AR0006",
        "The dynamic type must not be used",
        "'dynamic' turns off type checking. Declare a type that describes the value.",
        "TypeSystem",
        DiagnosticSeverity.Error,
        isEnabledByDefault: true
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics =>
        [NullForgiving, Dynamic];

    public override void Initialize(AnalysisContext context)
    {
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.None);
        context.EnableConcurrentExecution();
        context.RegisterSyntaxNodeAction(
            nodeContext =>
                nodeContext.ReportDiagnostic(
                    Diagnostic.Create(NullForgiving, nodeContext.Node.GetLocation())
                ),
            SyntaxKind.SuppressNullableWarningExpression
        );
        context.RegisterSyntaxNodeAction(AnalyzeIdentifier, SyntaxKind.IdentifierName);
    }

    private static void AnalyzeIdentifier(SyntaxNodeAnalysisContext context)
    {
        if (
            context.SemanticModel.GetSymbolInfo(context.Node, context.CancellationToken).Symbol
            is ITypeSymbol { TypeKind: TypeKind.Dynamic }
        )
        {
            context.ReportDiagnostic(Diagnostic.Create(Dynamic, context.Node.GetLocation()));
        }
    }
}
