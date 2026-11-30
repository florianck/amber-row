using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AmberRow.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBottlePhotos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "photo_key",
                table: "bottles",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "photo_key", table: "bottles");
        }
    }
}
