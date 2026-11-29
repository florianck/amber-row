namespace AmberRow.Architecture.Tests.Testing;

internal static class TypeShape
{
    public static bool IsRecord(this Type type) => type.GetMethod("<Clone>$") is not null;

    public static bool IsStatic(this Type type) => type is { IsAbstract: true, IsSealed: true };

    public static bool IsConcreteClass(this Type type) =>
        type is { IsClass: true, IsAbstract: false };
}
