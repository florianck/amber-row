using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AmberRow.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTastingCompletion : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "completed_at",
                table: "tastings",
                type: "timestamp with time zone",
                nullable: true
            );

            migrationBuilder.AddColumn<Guid>(
                name: "favourite_dram_id",
                table: "tastings",
                type: "uuid",
                nullable: true
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "completed_at", table: "tastings");

            migrationBuilder.DropColumn(name: "favourite_dram_id", table: "tastings");
        }
    }
}
