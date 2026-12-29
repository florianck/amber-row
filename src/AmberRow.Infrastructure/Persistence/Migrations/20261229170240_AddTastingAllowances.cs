using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AmberRow.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTastingAllowances : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "tasting_allowances",
                columns: table => new
                {
                    owner_id = table.Column<Guid>(type: "uuid", nullable: false),
                    month = table.Column<DateOnly>(type: "date", nullable: false),
                    used = table.Column<int>(type: "integer", nullable: false),
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tasting_allowances", x => new { x.owner_id, x.month });
                }
            );

            migrationBuilder.CreateTable(
                name: "tasting_budgets",
                columns: table => new
                {
                    month = table.Column<DateOnly>(type: "date", nullable: false),
                    used = table.Column<int>(type: "integer", nullable: false),
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tasting_budgets", x => x.month);
                }
            );

            // EF Core cannot relate the converted OwnerId column to Identity's Guid key, so this key exists only in the
            // database. It does not cascade: the Tastings feature removes an Owner's Allowances when the Owner is deleted.
            migrationBuilder.AddForeignKey(
                name: "fk_tasting_allowances_owners_owner_id",
                table: "tasting_allowances",
                column: "owner_id",
                principalTable: "owners",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "tasting_allowances");

            migrationBuilder.DropTable(name: "tasting_budgets");
        }
    }
}
