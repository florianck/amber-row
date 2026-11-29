namespace AmberRow.Domain;

using System.Diagnostics.CodeAnalysis;

public sealed class Result
{
    private readonly Error? error;

    private Result(Error? error)
    {
        this.error = error;
    }

    public static Result Success { get; } = new(error: null);

    public bool IsSuccess => error is null;

    public static implicit operator Result(Error error) => new(error);

    public bool IsFailure([NotNullWhen(true)] out Error? error)
    {
        error = this.error;
        return error is not null;
    }

    public TOut Match<TOut>(Func<TOut> success, Func<Error, TOut> failure) =>
        error is null ? success() : failure(error);
}
