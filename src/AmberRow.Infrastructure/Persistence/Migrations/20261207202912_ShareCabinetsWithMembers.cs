using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AmberRow.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ShareCabinetsWithMembers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "cabinet_members",
                columns: table => new
                {
                    owner_id = table.Column<Guid>(type: "uuid", nullable: false),
                    cabinet_id = table.Column<Guid>(type: "uuid", nullable: false),
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cabinet_members", x => new { x.cabinet_id, x.owner_id });
                    table.ForeignKey(
                        name: "fk_cabinet_members_cabinets_cabinet_id",
                        column: x => x.cabinet_id,
                        principalTable: "cabinets",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade
                    );
                }
            );

            migrationBuilder.CreateIndex(
                name: "ix_cabinet_members_owner_id",
                table: "cabinet_members",
                column: "owner_id"
            );

            // As for the other Owner columns, EF Core cannot relate the converted OwnerId to Identity's Guid key, so this key exists only in the database.
            migrationBuilder.AddForeignKey(
                name: "fk_cabinet_members_owners_owner_id",
                table: "cabinet_members",
                column: "owner_id",
                principalTable: "owners",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade
            );

            migrationBuilder.Sql(
                "INSERT INTO cabinet_members (cabinet_id, owner_id) SELECT id, owner_id FROM cabinets"
            );

            migrationBuilder.DropIndex(name: "ix_cabinets_owner_id", table: "cabinets");

            migrationBuilder.DropIndex(name: "ix_bottles_owner_id", table: "bottles");

            migrationBuilder.DropForeignKey(name: "fk_cabinets_owners_owner_id", table: "cabinets");

            migrationBuilder.DropForeignKey(name: "fk_bottles_owners_owner_id", table: "bottles");

            migrationBuilder.DropColumn(name: "owner_id", table: "cabinets");

            migrationBuilder.DropColumn(name: "owner_id", table: "bottles");

            migrationBuilder.AddColumn<Guid>(
                name: "cabinet_id",
                table: "invitations",
                type: "uuid",
                nullable: true
            );

            migrationBuilder.CreateIndex(
                name: "ix_invitations_cabinet_id",
                table: "invitations",
                column: "cabinet_id"
            );

            // Auth withdraws a deleted Cabinet's open Cabinet Invitations first; the used ones keep their row without the Cabinet.
            migrationBuilder.AddForeignKey(
                name: "fk_invitations_cabinets_cabinet_id",
                table: "invitations",
                column: "cabinet_id",
                principalTable: "cabinets",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_invitations_cabinets_cabinet_id",
                table: "invitations"
            );

            migrationBuilder.DropIndex(name: "ix_invitations_cabinet_id", table: "invitations");

            migrationBuilder.DropColumn(name: "cabinet_id", table: "invitations");

            migrationBuilder.AddColumn<Guid>(
                name: "owner_id",
                table: "cabinets",
                type: "uuid",
                nullable: true
            );

            migrationBuilder.AddColumn<Guid>(
                name: "owner_id",
                table: "bottles",
                type: "uuid",
                nullable: true
            );

            // A shared Cabinet goes back to a single Owner: the Member whose id sorts first.
            migrationBuilder.Sql(
                """
                UPDATE cabinets SET owner_id = (
                    SELECT min(owner_id::text)::uuid FROM cabinet_members WHERE cabinet_id = cabinets.id
                );
                UPDATE bottles SET owner_id = (SELECT owner_id FROM cabinets WHERE id = bottles.cabinet_id);
                """
            );

            migrationBuilder.AlterColumn<Guid>(
                name: "owner_id",
                table: "cabinets",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true
            );

            migrationBuilder.AlterColumn<Guid>(
                name: "owner_id",
                table: "bottles",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true
            );

            migrationBuilder.DropTable(name: "cabinet_members");

            migrationBuilder.CreateIndex(
                name: "ix_cabinets_owner_id",
                table: "cabinets",
                column: "owner_id"
            );

            migrationBuilder.CreateIndex(
                name: "ix_bottles_owner_id",
                table: "bottles",
                column: "owner_id"
            );

            migrationBuilder.AddForeignKey(
                name: "fk_cabinets_owners_owner_id",
                table: "cabinets",
                column: "owner_id",
                principalTable: "owners",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict
            );

            migrationBuilder.AddForeignKey(
                name: "fk_bottles_owners_owner_id",
                table: "bottles",
                column: "owner_id",
                principalTable: "owners",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict
            );
        }
    }
}
