namespace AmberRow.Domain.Tests.Auth;

using AmberRow.Domain;
using AmberRow.Domain.Auth;

public sealed class BootstrapCodeTests
{
    private const string Configured = "amber-row-bootstrap-2026";

    [Fact]
    public void The_configured_code_admits_the_first_Owner_while_no_Owner_exists() =>
        Assert.True(
            new BootstrapCode(Configured).Admits(Configured, anOwnerExists: false).IsSuccess
        );

    [Fact]
    public void Once_an_Owner_exists_even_the_configured_code_is_refused() =>
        Assert.Equal(
            AuthErrors.BootstrapClosed,
            Refusal(new BootstrapCode(Configured).Admits(Configured, anOwnerExists: true))
        );

    [Theory]
    [InlineData("amber-row-bootstrap-2025")]
    [InlineData("AMBER-ROW-BOOTSTRAP-2026")]
    [InlineData("amber-row-bootstrap-2026 ")]
    [InlineData("")]
    public void A_code_other_than_the_configured_one_is_refused(string presented) =>
        Assert.Equal(
            AuthErrors.BootstrapCodeWrong,
            Refusal(new BootstrapCode(Configured).Admits(presented, anOwnerExists: false))
        );

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Without_a_configured_code_every_code_is_refused(string? configured)
    {
        var bootstrapCode = new BootstrapCode(configured);

        Assert.Equal(
            AuthErrors.BootstrapCodeWrong,
            Refusal(bootstrapCode.Admits(configured ?? "", anOwnerExists: false))
        );
        Assert.Equal(
            AuthErrors.BootstrapCodeWrong,
            Refusal(bootstrapCode.Admits("   ", anOwnerExists: false))
        );
    }

    private static Error Refusal(Result result) =>
        result.IsFailure(out var error) ? error : throw new InvalidOperationException("Admitted.");
}
