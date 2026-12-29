namespace AmberRow.Domain.Tests.Tastings;

using AmberRow.Domain;
using AmberRow.Domain.Tastings;

public sealed class TastingsErrorTests
{
    public static TheoryData<Error, string, ErrorKind> Refusals =>
        new()
        {
            { TastingsErrors.AllowanceUsedUp, "tastings.allowance-used-up", ErrorKind.Conflict },
            { TastingsErrors.BudgetUsedUp, "tastings.budget-used-up", ErrorKind.Conflict },
            { TastingsErrors.NotFound, "tastings.not-found", ErrorKind.NotFound },
            { TastingsErrors.TitleInvalid, "tastings.title-invalid", ErrorKind.Invalid },
            {
                TastingsErrors.TastersOutOfRange,
                "tastings.tasters-out-of-range",
                ErrorKind.Invalid
            },
            {
                TastingsErrors.BottleCountOutOfRange,
                "tastings.bottle-count-out-of-range",
                ErrorKind.Invalid
            },
            { TastingsErrors.BottleRepeated, "tastings.bottle-repeated", ErrorKind.Invalid },
            { TastingsErrors.BottleNotSuitable, "tastings.bottle-not-suitable", ErrorKind.Invalid },
            {
                TastingsErrors.LineUpEntryInvalid,
                "tastings.line-up-entry-invalid",
                ErrorKind.Invalid
            },
            { TastingsErrors.FavouriteUnknown, "tastings.favourite-unknown", ErrorKind.Invalid },
            { TastingsErrors.WishTooLong, "tastings.wish-too-long", ErrorKind.Invalid },
            { TastingsErrors.TooFewBottles, "tastings.too-few-bottles", ErrorKind.Conflict },
            { TastingsErrors.DramGone, "tastings.dram-gone", ErrorKind.Conflict },
            { TastingsErrors.AlreadyCompleted, "tastings.already-completed", ErrorKind.Conflict },
            {
                TastingsErrors.SuggestionFailed,
                "tastings.suggestion-failed",
                ErrorKind.Unavailable
            },
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void Every_refusal_keeps_the_code_the_client_translates_and_its_kind(
        Error refusal,
        string code,
        ErrorKind kind
    ) => Assert.Equal(new Error(code, kind), refusal);
}
