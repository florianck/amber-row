namespace AmberRow.Application.Tests.Testing;

using AmberRow.Domain;

public static class ResultAssertions
{
    public static T Succeeded<T>(this Result<T> result)
        where T : notnull =>
        result.Match(
            value => value,
            error => throw new InvalidOperationException($"Expected success, got {error}.")
        );

    public static Error Failed<T>(this Result<T> result)
        where T : notnull =>
        result.Match(
            value => throw new InvalidOperationException($"Expected a failure, got {value}."),
            error => error
        );
}
