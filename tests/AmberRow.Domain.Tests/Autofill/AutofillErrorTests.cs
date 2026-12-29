namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Autofill;

public sealed class AutofillErrorTests
{
    public static TheoryData<Error, string, ErrorKind> Refusals =>
        new()
        {
            { AutofillErrors.AllowanceUsedUp, "autofill.allowance-used-up", ErrorKind.Conflict },
            { AutofillErrors.BudgetUsedUp, "autofill.budget-used-up", ErrorKind.Conflict },
            { AutofillErrors.PhotoRequired, "autofill.photo-required", ErrorKind.Invalid },
            { AutofillErrors.TooManyPhotos, "autofill.too-many-photos", ErrorKind.Invalid },
            { AutofillErrors.PhotoRepeated, "autofill.photo-repeated", ErrorKind.Invalid },
            { AutofillErrors.ReadingFailed, "autofill.reading-failed", ErrorKind.Unavailable },
            { PhotoErrors.NotFound, "photos.not-found", ErrorKind.NotFound },
            { PhotoErrors.KeyInvalid, "photos.key-invalid", ErrorKind.Invalid },
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void Every_refusal_keeps_the_code_the_client_translates_and_its_kind(
        Error refusal,
        string code,
        ErrorKind kind
    ) => Assert.Equal(new Error(code, kind), refusal);
}
