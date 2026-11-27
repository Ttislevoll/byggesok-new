using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Byggesok.Api.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddProsjekt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Prosjekter",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Navn = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Beskrivelse = table.Column<string>(type: "text", nullable: true),
                    Kommunenummer = table.Column<string>(type: "text", nullable: false),
                    Eier = table.Column<string>(type: "text", nullable: false),
                    Opprettet = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Endret = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Prosjekter", x => x.Id);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Prosjekter");
        }
    }
}
