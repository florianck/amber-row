namespace AmberRow.Architecture.Tests.Testing;

internal sealed record Dependency(
    string OriginNamespace,
    string Origin,
    string TargetNamespace,
    string TargetName,
    string Target
)
{
    public override string ToString() => $"{Origin} -> {Target}";
}
