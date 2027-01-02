namespace AmberRow.Infrastructure.Bottles;

using System.Linq.Expressions;
using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

internal static class BottlesModel
{
    public const string Table = "bottles";
    public const string TextsTable = "bottle_texts";
    public const string PhotosTable = "bottle_photos";
    public const string ProofsTable = "bottle_proofs";

    private const int LanguageTagMaximumLength = 35;
    private const int PhotoKeyLength = 32;

    public static void MapBottles(
        this ModelBuilder model,
        Expression<Func<Bottle, bool>> inACabinetSharedWithSignedInOwner
    ) =>
        model.Entity<Bottle>(bottle =>
        {
            bottle.ToTable(Table);
            bottle.HasKey(stored => stored.Id);
            bottle
                .Property(stored => stored.Id)
                .HasConversion(id => id.Value, value => new BottleId(value))
                .ValueGeneratedNever();
            bottle
                .Property(stored => stored.Cabinet)
                .HasConversion(id => id.Value, value => new CabinetId(value))
                .HasColumnName("cabinet_id");
            bottle.HasIndex(stored => stored.Cabinet);
            bottle.Property(stored => stored.Name).HasMaxLength(Bottle.NameMaximumLength);
            bottle.Property(stored => stored.Producer).HasMaxLength(Bottle.ProducerMaximumLength);
            bottle
                .Property(stored => stored.SpiritCategory)
                .HasConversion<string>()
                .HasMaxLength(20);
            bottle.Property(stored => stored.Style).HasMaxLength(Bottle.StyleMaximumLength);
            bottle
                .Property(stored => stored.Country)
                .HasConversion(CountryConverter())
                .HasMaxLength(2);
            bottle.Property(stored => stored.Region).HasMaxLength(Bottle.RegionMaximumLength);
            bottle.Property(stored => stored.AlcoholByVolume).HasPrecision(4, 1);
            bottle
                .Property(stored => stored.PrivateNote)
                .HasMaxLength(Bottle.PrivateNoteMaximumLength);
            bottle
                .Property(stored => stored.MainPhoto)
                .HasConversion(PhotoConverter())
                .HasColumnName("photo_key")
                .HasMaxLength(PhotoKeyLength);
            bottle
                .Property(stored => stored.SourceLanguage)
                .HasConversion(LanguageConverter())
                .HasMaxLength(LanguageTagMaximumLength);
            bottle.OwnsMany(stored => stored.Texts, MapTexts);
            bottle.OwnsMany(stored => stored.FurtherPhotos, MapFurtherPhotos);
            bottle.OwnsMany(stored => stored.ProofLines, MapProofLines);
            bottle.Ignore(stored => stored.Photos);
            bottle.Ignore(stored => stored.Proofs);
            bottle.HasQueryFilter(OwnerColumns.MembershipFilter, inACabinetSharedWithSignedInOwner);
        });

    private static void MapTexts(OwnedNavigationBuilder<Bottle, BottleTexts> texts)
    {
        texts.ToTable(TextsTable);
        texts.WithOwner().HasForeignKey("bottle_id");
        texts
            .Property(stored => stored.Language)
            .HasConversion(LanguageConverter())
            .HasMaxLength(LanguageTagMaximumLength);
        texts.HasKey("bottle_id", nameof(BottleTexts.Language));
        texts
            .Property(stored => stored.Description)
            .HasMaxLength(BottleTexts.DescriptionMaximumLength);
        texts.Property(stored => stored.Nose).HasMaxLength(BottleTexts.TastingNoteMaximumLength);
        texts.Property(stored => stored.Palate).HasMaxLength(BottleTexts.TastingNoteMaximumLength);
        texts.Property(stored => stored.Finish).HasMaxLength(BottleTexts.TastingNoteMaximumLength);
    }

    private static void MapFurtherPhotos(OwnedNavigationBuilder<Bottle, FurtherPhoto> photos)
    {
        photos.ToTable(PhotosTable);
        photos.WithOwner().HasForeignKey("bottle_id");
        photos
            .Property(stored => stored.Key)
            .HasConversion(key => key.Value, value => StoredPhoto(value))
            .HasColumnName("photo_key")
            .HasMaxLength(PhotoKeyLength);
        photos.HasKey("bottle_id", nameof(FurtherPhoto.Key));
    }

    private static void MapProofLines(OwnedNavigationBuilder<Bottle, ProofLine> lines)
    {
        lines.ToTable(ProofsTable);
        lines.WithOwner().HasForeignKey("bottle_id");
        lines.Property(stored => stored.Field).HasConversion<string>().HasMaxLength(24);
        lines.Property(stored => stored.Number).ValueGeneratedNever();
        lines.Property(stored => stored.Kind).HasConversion<string>().HasMaxLength(10);
        lines.Property(stored => stored.Quote).HasMaxLength(Proof.QuoteMaximumLength);
        lines
            .Property(stored => stored.Address)
            .HasColumnName("url")
            .HasMaxLength(Proof.AddressMaximumLength);
        lines.HasKey("bottle_id", nameof(ProofLine.Field), nameof(ProofLine.Number));
    }

    private static ValueConverter<LanguageTag, string> LanguageConverter() =>
        new(tag => tag.Value, value => StoredLanguage(value));

    private static ValueConverter<CountryCode?, string?> CountryConverter() =>
        new(
            code => code == null ? null : code.Value,
            value => value == null ? null : StoredCountry(value)
        );

    private static ValueConverter<PhotoKey?, string?> PhotoConverter() =>
        new(
            key => key == null ? null : key.Value,
            value => value == null ? null : StoredPhoto(value)
        );

    private static PhotoKey StoredPhoto(string value) =>
        PhotoKey.Parse(value).Match(key => key, invalid => throw Corrupt(invalid.Code));

    private static CountryCode StoredCountry(string value) =>
        CountryCode.Create(value).Match(code => code, invalid => throw Corrupt(invalid.Code));

    private static LanguageTag StoredLanguage(string value) =>
        LanguageTag.Create(value).Match(tag => tag, invalid => throw Corrupt(invalid.Code));

    private static InvalidOperationException Corrupt(string rule) =>
        new($"A stored Bottle breaks the rule {rule}.");
}
