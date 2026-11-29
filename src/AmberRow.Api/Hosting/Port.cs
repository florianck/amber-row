namespace AmberRow.Api.Hosting;

internal static class Port
{
    private const int Default = 8080;

    public static WebApplicationBuilder ListenOnPortFromEnvironment(
        this WebApplicationBuilder builder
    )
    {
        var port = builder.Configuration.GetValue("PORT", Default);
        builder.WebHost.ConfigureKestrel(kestrel => kestrel.ListenAnyIP(port));
        return builder;
    }
}
