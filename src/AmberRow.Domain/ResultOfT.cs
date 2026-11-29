namespace AmberRow.Domain;

using System.Diagnostics.CodeAnalysis;

public sealed class Result<T>
    where T : notnull
{
    private readonly T? value;
    private readonly Error? error;

    private Result(T? value, Error? error)
    {
        this.value = value;
        this.error = error;
    }

    public bool IsSuccess => error is null;

    public static implicit operator Result<T>(T value) => new(value, error: null);

    public static implicit operator Result<T>(Error error) => new(value: default, error);

    public bool IsFailure([NotNullWhen(true)] out Error? error, [NotNullWhen(false)] out T? value)
    {
        error = this.error;
        value = this.value;
        return error is not null;
    }

    public TOut Match<TOut>(Func<T, TOut> success, Func<Error, TOut> failure) =>
        IsFailure(out var failed, out var succeeded) ? failure(failed) : success(succeeded);
}
