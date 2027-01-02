namespace AmberRow.Domain.Tests.Bottles;

using AmberRow.Domain;
using AmberRow.Domain.Bottles;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tests.Testing;

public sealed class BottleProofTests
{
    private static readonly DateOnly Today = new(2027, 1, 2);
    private static readonly Evidence Shop = new("https://shop.example/ardbeg", "Quote");

    private static readonly Proof FromTheWeb = Proof.Web([Shop], Today)
        ?? throw new InvalidOperationException();
    private static readonly Proof FromTheLabel = Proof.Label("46,0 % vol");

    private static readonly BottleDraft Ardbeg = new()
    {
        Name = "Ardbeg 10",
        Producer = "Ardbeg",
        SpiritCategory = SpiritCategory.Whisky,
        Style = "Single Malt",
        Country = "GB",
        Region = "Islay",
        AgeInYears = 10,
        AlcoholByVolume = 46,
        VolumeInMillilitres = 700,
        Texts = [new("de", "Torfig", "Rauch", "Zitrone", "Lang")],
    };

    private static OpenedReceipts Receipts(params ProvenValue[] proven) =>
        new(proven, SomeUnreadable: false);

    private static ProvenValue Web(ProvableField field, string? value) =>
        new(field, value, FromTheWeb);

    private static readonly ProvenValue[] AllOfArdbeg =
    [
        Web(ProvableField.Name, " Ardbeg 10 "),
        Web(ProvableField.Producer, "Ardbeg"),
        Web(ProvableField.SpiritCategory, "whisky"),
        Web(ProvableField.Style, "Single Malt"),
        Web(ProvableField.Country, "gb"),
        Web(ProvableField.Region, "Islay"),
        Web(ProvableField.AgeInYears, "10"),
        Web(ProvableField.AlcoholByVolume, "46.0"),
        Web(ProvableField.VolumeInMillilitres, "700"),
        Web(ProvableField.Description, "Torfig"),
        Web(ProvableField.Nose, "Rauch"),
        Web(ProvableField.Palate, "Zitrone"),
        Web(ProvableField.Finish, "Lang"),
    ];

    [Fact]
    public void Every_value_on_a_Receipt_gets_its_Proof_in_form_order()
    {
        var bottle = Add(Ardbeg with { Receipts = Receipts([.. AllOfArdbeg.Reverse()]) });

        Assert.Equal(Enum.GetValues<ProvableField>(), bottle.Proofs.Select(entry => entry.Field));
        Assert.All(bottle.Proofs, entry =>
        {
            Assert.Equal(ProofKind.Web, entry.Proof.Kind);
            Assert.Equal([Shop], entry.Proof.Evidence);
            Assert.Equal(Today, entry.Proof.ReadOn);
            Assert.False(entry.NoAgeStatement);
        });
    }

    [Fact]
    public void The_label_wins_over_the_web()
    {
        var bottle = Add(
            Ardbeg with
            {
                Receipts = Receipts(
                    Web(ProvableField.AlcoholByVolume, "46"),
                    new(ProvableField.AlcoholByVolume, "46", FromTheLabel)
                ),
            }
        );

        var proof = ProofOf(bottle, ProvableField.AlcoholByVolume);
        Assert.Equal(ProofKind.Label, proof?.Kind);
        Assert.Equal("46,0 % vol", proof?.LabelQuote);
    }

    [Fact]
    public void A_value_that_no_Receipt_proves_is_the_Owners_own_entry()
    {
        var bottle = Add(Ardbeg with { Region = "Skye", Receipts = Receipts(AllOfArdbeg) });

        Assert.Equal(ProofKind.OwnEntry, ProofOf(bottle, ProvableField.Region)?.Kind);
    }

    [Fact]
    public void An_empty_value_has_no_Proof()
    {
        var bottle = Add(Ardbeg with { Region = " ", AgeInYears = null, Receipts = Receipts() });

        Assert.Null(ProofOf(bottle, ProvableField.Region));
        Assert.Null(ProofOf(bottle, ProvableField.AgeInYears));
    }

    [Fact]
    public void An_empty_age_keeps_the_Proof_that_there_is_no_age_statement()
    {
        var bottle = Add(
            Ardbeg with
            {
                AgeInYears = null,
                Receipts = Receipts(Web(ProvableField.AgeInYears, value: null)),
            }
        );

        var entry = Assert.Single(bottle.Proofs, proof => proof.Field == ProvableField.AgeInYears);
        Assert.Equal(ProofKind.Web, entry.Proof.Kind);
        Assert.True(entry.NoAgeStatement);
    }

    [Fact]
    public void Without_a_list_of_Receipts_an_added_value_has_no_Proof()
    {
        var bottle = Add(Ardbeg);

        Assert.Empty(bottle.Proofs);
    }

    [Fact]
    public void With_an_unreadable_Receipt_nothing_is_called_the_Owners_own_entry()
    {
        var bottle = Add(
            Ardbeg with
            {
                Receipts = new([Web(ProvableField.Region, "Islay")], SomeUnreadable: true),
            }
        );

        var entry = Assert.Single(bottle.Proofs);
        Assert.Equal(ProvableField.Region, entry.Field);
    }

    [Fact]
    public void An_unchanged_value_keeps_its_Proof_or_stays_without_one()
    {
        var bottle = Add(Ardbeg with { Receipts = null });
        Correct(bottle, Ardbeg with { Receipts = Receipts() });
        Assert.Empty(bottle.Proofs);

        var proven = Add(Ardbeg with { Receipts = Receipts(AllOfArdbeg) });
        Correct(proven, Ardbeg with { Receipts = Receipts() });
        Assert.All(proven.Proofs, entry => Assert.Equal(ProofKind.Web, entry.Proof.Kind));
        Assert.Equal(13, proven.Proofs.Count);
    }

    [Fact]
    public void A_text_edited_by_one_character_becomes_the_Owners_own_entry()
    {
        var bottle = Add(Ardbeg with { Receipts = Receipts(AllOfArdbeg) });

        Correct(
            bottle,
            Ardbeg with
            {
                Texts = [new("de", "Torfig", "Rauch.", "Zitrone", "Lang")],
                Receipts = Receipts(),
            }
        );

        Assert.Equal(ProofKind.OwnEntry, ProofOf(bottle, ProvableField.Nose)?.Kind);
        Assert.Equal(ProofKind.Web, ProofOf(bottle, ProvableField.Palate)?.Kind);
    }

    [Fact]
    public void A_value_changed_and_then_restored_stays_the_Owners_own_entry_unless_a_Receipt_proves_it()
    {
        var bottle = Add(Ardbeg with { Receipts = Receipts(AllOfArdbeg) });
        Correct(bottle, Ardbeg with { Region = "Skye", Receipts = Receipts() });

        Correct(bottle, Ardbeg with { Receipts = Receipts() });
        Assert.Equal(ProofKind.OwnEntry, ProofOf(bottle, ProvableField.Region)?.Kind);

        Correct(bottle, Ardbeg with { Receipts = Receipts(Web(ProvableField.Region, "Islay")) });
        Assert.Equal(ProofKind.Web, ProofOf(bottle, ProvableField.Region)?.Kind);
    }

    [Fact]
    public void A_cleared_value_loses_its_Proof()
    {
        var bottle = Add(Ardbeg with { Receipts = Receipts(AllOfArdbeg) });

        Correct(bottle, Ardbeg with { Region = null, Receipts = Receipts() });

        Assert.Null(ProofOf(bottle, ProvableField.Region));
    }

    [Fact]
    public void An_old_client_keeps_the_Proofs_of_unchanged_values_and_labels_nothing_as_typed()
    {
        var bottle = Add(Ardbeg with { Receipts = Receipts(AllOfArdbeg) });

        Correct(bottle, Ardbeg with { Region = "Skye" });

        Assert.Null(ProofOf(bottle, ProvableField.Region));
        Assert.Equal(12, bottle.Proofs.Count);
    }

    [Fact]
    public void A_web_Proof_replaced_by_one_of_one_kind_keeps_no_trace_of_the_other()
    {
        var bottle = Add(
            Ardbeg with
            {
                Receipts = Receipts(
                    new ProvenValue(
                        ProvableField.Region,
                        "Islay",
                        Proof.Web([Shop, Shop with { Quote = "Second" }], Today)
                            ?? throw new InvalidOperationException()
                    )
                ),
            }
        );
        Assert.Equal(2, ProofOf(bottle, ProvableField.Region)?.Evidence.Count);

        Correct(bottle, Ardbeg with { Region = "Skye", Receipts = Receipts() });

        var proof = ProofOf(bottle, ProvableField.Region);
        Assert.Equal(ProofKind.OwnEntry, proof?.Kind);
        Assert.Empty(proof?.Evidence ?? []);
    }

    [Fact]
    public void Moving_and_opening_the_next_one_keep_the_Proofs()
    {
        var bottle = Add(Ardbeg with { Stock = 2, Receipts = Receipts(AllOfArdbeg) });

        bottle
            .Change(
                new BottleChanges { OpenNext = true, Cabinet = CabinetId.NewRandom() },
                movedByAMemberOfTheTarget: true
            )
            .Succeeded();

        Assert.Equal(13, bottle.Proofs.Count);
    }

    [Theory]
    [InlineData("http://shop.example", "Quote")]
    [InlineData("javascript:alert(1)", "Quote")]
    [InlineData("shop.example", "Quote")]
    [InlineData("https://shop.example", "")]
    public void A_web_Proof_needs_a_quote_from_an_https_address(string address, string quote) =>
        Assert.Null(Proof.Web([new(address, quote)], Today));

    [Fact]
    public void A_web_Proof_holds_one_or_two_quotes_of_limited_length()
    {
        Assert.Null(Proof.Web([], Today));
        Assert.Null(Proof.Web([Shop, Shop, Shop], Today));
        Assert.Null(Proof.Web([Shop with { Quote = new('q', 401) }], Today));
        Assert.Null(
            Proof.Web([Shop with { Address = "https://a.de/" + new string('a', 2000) }], Today)
        );
        Assert.Null(Proof.Label(new string('q', 401)).LabelQuote);
    }

    private static Bottle Add(BottleDraft draft) =>
        Bottle
            .Add(CabinetId.NewRandom(), addedByAMember: true, draft, storedPhotos: [])
            .Succeeded();

    private static void Correct(Bottle bottle, BottleDraft draft) =>
        bottle
            .Change(new BottleChanges { Draft = draft }, movedByAMemberOfTheTarget: false)
            .Succeeded();

    private static Proof? ProofOf(Bottle bottle, ProvableField field) =>
        bottle.Proofs.SingleOrDefault(entry => entry.Field == field)?.Proof;
}
