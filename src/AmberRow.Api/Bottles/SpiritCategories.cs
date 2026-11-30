namespace AmberRow.Api.Bottles;

using DomainCategory = AmberRow.Domain.Bottles.SpiritCategory;

internal static class SpiritCategories
{
    public static SpiritCategory From(DomainCategory category) =>
        category switch
        {
            DomainCategory.Whisky => SpiritCategory.Whisky,
            DomainCategory.BrandyAndCognac => SpiritCategory.BrandyAndCognac,
            DomainCategory.Rum => SpiritCategory.Rum,
            DomainCategory.Gin => SpiritCategory.Gin,
            DomainCategory.Vodka => SpiritCategory.Vodka,
            DomainCategory.TequilaAndMezcal => SpiritCategory.TequilaAndMezcal,
            DomainCategory.Liqueur => SpiritCategory.Liqueur,
            DomainCategory.Other => SpiritCategory.Other,
            _ => throw new ArgumentOutOfRangeException(nameof(category), category, message: null),
        };

    public static DomainCategory ToDomain(this SpiritCategory category) =>
        category switch
        {
            SpiritCategory.Whisky => DomainCategory.Whisky,
            SpiritCategory.BrandyAndCognac => DomainCategory.BrandyAndCognac,
            SpiritCategory.Rum => DomainCategory.Rum,
            SpiritCategory.Gin => DomainCategory.Gin,
            SpiritCategory.Vodka => DomainCategory.Vodka,
            SpiritCategory.TequilaAndMezcal => DomainCategory.TequilaAndMezcal,
            SpiritCategory.Liqueur => DomainCategory.Liqueur,
            SpiritCategory.Other => DomainCategory.Other,
            _ => throw new ArgumentOutOfRangeException(nameof(category), category, message: null),
        };
}
