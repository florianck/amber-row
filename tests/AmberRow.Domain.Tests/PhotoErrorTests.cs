namespace AmberRow.Domain.Tests;

using AmberRow.Domain;

public sealed class PhotoErrorTests
{
    public static TheoryData<Error, string, ErrorKind> Refusals =>
        new()
        {
            { PhotoErrors.UnsupportedFormat, "photos.unsupported-format", ErrorKind.Invalid },
            { PhotoErrors.TooLarge, "photos.too-large", ErrorKind.Invalid },
            { PhotoErrors.NotFound, "photos.not-found", ErrorKind.NotFound },
            { PhotoErrors.KeyInvalid, "photos.key-invalid", ErrorKind.Invalid },
            { PhotoErrors.KeyReused, "photos.key-reused", ErrorKind.Invalid },
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void Every_refusal_keeps_the_code_the_client_translates_and_its_kind(
        Error refusal,
        string code,
        ErrorKind kind
    ) => Assert.Equal(new Error(code, kind), refusal);
}
