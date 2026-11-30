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

    [Fact]
    public void Its_hash_admits_the_code_as_shown_and_no_other()
    {
        var code = RecoveryCode.Generate();

        Assert.True(code.Hash().Admits(Parsed(code.Value)));
        Assert.False(code.Hash().Admits(RecoveryCode.Generate()));
    }

    [Theory]
    [InlineData("7kq2m x9d4p ht3vw r8n6b")]
    [InlineData("7KQ2MX9D4PHT3VWR8N6B")]
    [InlineData(" 7KQ2M-X9D4P-HT3VW-R8N6B\n")]
    public void A_code_typed_without_dashes_in_lower_case_or_with_spaces_is_the_same_code(
        string typed
    ) => Assert.Equal(Parsed("7KQ2M-X9D4P-HT3VW-R8N6B").Hash(), Parsed(typed).Hash());

    [Theory]
    [InlineData("")]
    [InlineData("7KQ2M-X9D4P-HT3VW-R8N6")]
    [InlineData("7KQ2M-X9D4P-HT3VW-R8N6BB")]
    [InlineData("7KQ2M-X9D4P-HT3VW-R8N6U")]
    [InlineData("7KQ2M_X9D4P_HT3VW_R8N6B")]
    public void Anything_else_is_no_recovery_code(string typed) =>
        Assert.Null(RecoveryCode.Parse(typed));

    private static RecoveryCode Parsed(string typed) =>
        RecoveryCode.Parse(typed)
        ?? throw new InvalidOperationException($"'{typed}' is a recovery code.");
}
