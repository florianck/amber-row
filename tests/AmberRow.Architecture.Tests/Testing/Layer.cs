namespace AmberRow.Architecture.Tests.Testing;

using System.Collections.Immutable;
using System.Reflection;

internal sealed record Layer(string Name, Assembly Assembly, ImmutableArray<string> Shared)
{
    public string Namespace => $"{AmberRowArchitecture.Root}.{Name}";
}
