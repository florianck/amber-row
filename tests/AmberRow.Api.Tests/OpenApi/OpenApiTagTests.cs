namespace AmberRow.Api.Tests.OpenApi;

using System.Reflection;
using AmberRow.Api.Tests.Testing;
using AmberRow.Application;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Mvc.ApiExplorer;
using Microsoft.Extensions.DependencyInjection;

public sealed class OpenApiTagTests(PostgresServer postgres)
{
    [Fact]
    public async Task Every_endpoint_has_its_feature_as_its_first_and_only_OpenAPI_tag()
    {
        await using var app = await postgres.StartApp();

        var mistagged = Endpoints(app)
            .Select(endpoint =>
                (endpoint.Route, endpoint.Tags, Feature: FeatureOf(endpoint.Handler))
            )
            .Where(endpoint =>
                endpoint.Feature is null
                || !Features().Contains(endpoint.Feature, StringComparer.Ordinal)
                || endpoint.Tags is not [var tag]
                || tag != endpoint.Feature
            )
            .Select(endpoint =>
                $"{endpoint.Route}: tags [{string.Join(", ", endpoint.Tags)}], declared in feature '{endpoint.Feature}'"
            );

        Assert.True(
            !mistagged.Any(),
            "Each endpoint is mapped in AmberRow.Api.<Feature> and tagged with exactly that feature, which names its generated client module (ADR-0006, ADR-0009). "
                + "Map it in its feature's endpoints class and call WithTags(\"<Feature>\") on the group:"
                + Environment.NewLine
                + string.Join(Environment.NewLine, mistagged)
        );
    }

    [Fact]
    public async Task The_OpenAPI_document_describes_at_least_one_endpoint()
    {
        await using var app = await postgres.StartApp();

        Assert.NotEmpty(Endpoints(app));
    }

    private static IEnumerable<(
        string Route,
        IReadOnlyList<string> Tags,
        MethodInfo? Handler
    )> Endpoints(AmberRowApp app) =>
        app
            .Services.GetRequiredService<IApiDescriptionGroupCollectionProvider>()
            .ApiDescriptionGroups.Items.SelectMany(group => group.Items)
            .Select(description =>
                (
                    Route: $"{description.HttpMethod} /{description.RelativePath}",
                    Tags: (IReadOnlyList<string>)
                        [
                            .. description
                                .ActionDescriptor.EndpointMetadata.OfType<ITagsMetadata>()
                                .SelectMany(metadata => metadata.Tags),
                        ],
                    Handler: description
                        .ActionDescriptor.EndpointMetadata.OfType<MethodInfo>()
                        .FirstOrDefault()
                )
            );

    private static string? FeatureOf(MethodInfo? handler) =>
        handler?.DeclaringType?.Namespace?.Split('.') is ["AmberRow", _, var feature, ..]
            ? feature
            : null;

    private static IEnumerable<string> Features() =>
        typeof(ApplicationServices)
            .Assembly.GetExportedTypes()
            .Where(type =>
                type.Namespace?.Split('.') is ["AmberRow", "Application", var feature]
                && type.Name == feature
            )
            .Select(type => type.Name);
}
