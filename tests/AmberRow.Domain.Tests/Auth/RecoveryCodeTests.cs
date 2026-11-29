namespace AmberRow.Domain.Tests.Auth;

using AmberRow.Domain.Auth;

public sealed class RecoveryCodeTests
{
    [Fact]
    public void A_recovery_code_is_four_groups_of_five_unambiguous_characters() =>
        Assert.Matches(
            "^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{5}(-[0-9ABCDEFGHJKMNPQRSTVWXYZ]{5}){3}$",
            RecoveryCode.Generate().Value
        );

    [Fact]
    public void Every_recovery_code_is_new() =>
        Assert.Equal(
            100,
            Enumerable
                .Range(0, 100)
                .Select(_ => RecoveryCode.Generate().Value)
                .Distinct(StringComparer.Ordinal)
                .Count()
        );

    [Fact]
    public void Its_hash_is_a_SHA_256_digest_that_does_not_contain_the_code()
    {
        var code = RecoveryCode.Generate();

        var hash = code.Hash().Value;

        Assert.Matches("^[0-9a-f]{64}$", hash);
        foreach (var group in code.Value.Split('-'))
        {
            Assert.DoesNotContain(group, hash, StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public void The_same_code_always_has_the_same_hash_and_different_codes_different_ones()
    {
        var code = RecoveryCode.Generate();

        Assert.Equal(code.Hash(), code.Hash());
        Assert.NotEqual(code.Hash(), RecoveryCode.Generate().Hash());
    }

    [Fact]
    public void A_recovery_code_never_shows_itself_as_text()
    {
        var code = RecoveryCode.Generate();

        Assert.NotEmpty(code.ToString());
        Assert.DoesNotContain(code.Value, code.ToString(), StringComparison.Ordinal);
    }
}
