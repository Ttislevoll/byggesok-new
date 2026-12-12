using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Byggesok.Api.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddSisteAnalyse : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SisteAnalyser",
                columns: table => new
                {
                    ProsjektId = table.Column<Guid>(type: "uuid", nullable: false),
                    Utført = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SisteAnalyser", x => x.ProsjektId);
                    table.ForeignKey(
                        name: "FK_SisteAnalyser_Prosjekter_ProsjektId",
                        column: x => x.ProsjektId,
                        principalTable: "Prosjekter",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AnalyseFunn",
                columns: table => new
                {
                    ProsjektId = table.Column<Guid>(type: "uuid", nullable: false),
                    Rekkefølge = table.Column<int>(type: "integer", nullable: false),
                    TiltaksdelId = table.Column<Guid>(type: "uuid", nullable: false),
                    TiltaksdelNavn = table.Column<string>(type: "text", nullable: false),
                    Sjekk = table.Column<string>(type: "text", nullable: false),
                    Merkelapp = table.Column<string>(type: "text", nullable: false),
                    Tekst = table.Column<string>(type: "text", nullable: false),
                    Kilde = table.Column<string>(type: "text", nullable: false),
                    Hentet = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    RåVerdi = table.Column<double>(type: "double precision", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AnalyseFunn", x => new { x.ProsjektId, x.Rekkefølge });
                    table.ForeignKey(
                        name: "FK_AnalyseFunn_SisteAnalyser_ProsjektId",
                        column: x => x.ProsjektId,
                        principalTable: "SisteAnalyser",
                        principalColumn: "ProsjektId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AnalyseSjekker",
                columns: table => new
                {
                    ProsjektId = table.Column<Guid>(type: "uuid", nullable: false),
                    Rekkefølge = table.Column<int>(type: "integer", nullable: false),
                    SjekkId = table.Column<string>(type: "text", nullable: false),
                    Navn = table.Column<string>(type: "text", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    Årsak = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AnalyseSjekker", x => new { x.ProsjektId, x.Rekkefølge });
                    table.ForeignKey(
                        name: "FK_AnalyseSjekker_SisteAnalyser_ProsjektId",
                        column: x => x.ProsjektId,
                        principalTable: "SisteAnalyser",
                        principalColumn: "ProsjektId",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AnalyseFunn");

            migrationBuilder.DropTable(
                name: "AnalyseSjekker");

            migrationBuilder.DropTable(
                name: "SisteAnalyser");
        }
    }
}
