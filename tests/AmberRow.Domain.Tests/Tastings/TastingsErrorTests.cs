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
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void Every_refusal_keeps_the_code_the_client_translates_and_its_kind(
        Error refusal,
        string code,
        ErrorKind kind
    ) => Assert.Equal(new Error(code, kind), refusal);
}
