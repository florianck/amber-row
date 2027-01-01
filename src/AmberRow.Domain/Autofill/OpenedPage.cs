namespace AmberRow.Domain.Autofill;

/// <param name="Address">The address asked for.</param>
/// <param name="FinalAddress">The address that answered after redirects.</param>
/// <param name="Title">The page's title, which is not part of its body.</param>
/// <param name="Text">Empty for a page that did not open.</param>
public sealed record OpenedPage(string Address, string? FinalAddress, string Title, string Text);
