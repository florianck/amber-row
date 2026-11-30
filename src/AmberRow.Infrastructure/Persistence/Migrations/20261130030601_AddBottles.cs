using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AmberRow.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBottles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "bottles",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_id = table.Column<Guid>(type: "uuid", nullable: false),
                    cabinet_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(
                        type: "character varying(100)",
                        maxLength: 100,
                        nullable: false
                    ),
                    producer = table.Column<string>(
                        type: "character varying(100)",
                        maxLength: 100,
                        nullable: true
                    ),
                    spirit_category = table.Column<string>(
                        type: "character varying(20)",
                        maxLength: 20,
                        nullable: false
                    ),
                    style = table.Column<string>(
                        type: "character varying(60)",
                        maxLength: 60,
                        nullable: true
                    ),
                    country = table.Column<string>(
                        type: "character varying(2)",
                        maxLength: 2,
                        nullable: true
                    ),
                    region = table.Column<string>(
                        type: "character varying(60)",
                        maxLength: 60,
                        nullable: true
                    ),
                    age_in_years = table.Column<int>(type: "integer", nullable: true),
                    alcohol_by_volume = table.Column<decimal>(
                        type: "numeric(4,1)",
                        precision: 4,
                        scale: 1,
                        nullable: true
                    ),
                    volume_in_millilitres = table.Column<int>(type: "integer", nullable: true),
                    private_note = table.Column<string>(
                        type: "character varying(1000)",
                        maxLength: 1000,
                        nullable: true
                    ),
                    is_off_menu = table.Column<bool>(type: "boolean", nullable: false),
                    is_finished = table.Column<bool>(type: "boolean", nullable: false),
                    source_language = table.Column<string>(
                        type: "character varying(35)",
                        maxLength: 35,
                        nullable: false
                    ),
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_bottles", x => x.id);
                }
            );

            migrationBuilder.CreateTable(
                name: "bottle_texts",
                columns: table => new
                {
                    language = table.Column<string>(
                        type: "character varying(35)",
                        maxLength: 35,
                        nullable: false
                    ),
                    bottle_id = table.Column<Guid>(type: "uuid", nullable: false),
                    description = table.Column<string>(
                        type: "character varying(2000)",
                        maxLength: 2000,
                        nullable: true
                    ),
                    nose = table.Column<string>(
                        type: "character varying(500)",
                        maxLength: 500,
                        nullable: true
                    ),
                    palate = table.Column<string>(
                        type: "character varying(500)",
                        maxLength: 500,
                        nullable: true
                    ),
                    finish = table.Column<string>(
                        type: "character varying(500)",
                        maxLength: 500,
                        nullable: true
                    ),
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_bottle_texts", x => new { x.bottle_id, x.language });
                    table.ForeignKey(
                        name: "fk_bottle_texts_bottles_bottle_id",
                        column: x => x.bottle_id,
                        principalTable: "bottles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade
                    );
                }
            );

            migrationBuilder.CreateIndex(
                name: "ix_bottles_cabinet_id",
                table: "bottles",
                column: "cabinet_id"
            );

            migrationBuilder.CreateIndex(
                name: "ix_bottles_owner_id",
                table: "bottles",
                column: "owner_id"
            );

            // EF Core cannot relate the converted OwnerId column to Identity's Guid key, so this key exists only in the
            // database. It does not cascade: the Bottles feature removes an Owner's Bottles when the Owner is deleted.
            migrationBuilder.AddForeignKey(
                name: "fk_bottles_owners_owner_id",
                table: "bottles",
                column: "owner_id",
                principalTable: "owners",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict
            );

            // The Bottles feature removes a Cabinet's Bottles itself, so this key does not cascade. It is checked at commit:
            // the reactions to one event, such as Cabinets and Bottles to OwnerDeleted, run in no guaranteed order.
            migrationBuilder.Sql(
                """
                ALTER TABLE bottles
                    ADD CONSTRAINT fk_bottles_cabinets_cabinet_id FOREIGN KEY (cabinet_id)
                    REFERENCES cabinets (id) DEFERRABLE INITIALLY DEFERRED
                """
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "bottle_texts");

            migrationBuilder.DropTable(name: "bottles");
        }
    }
}
