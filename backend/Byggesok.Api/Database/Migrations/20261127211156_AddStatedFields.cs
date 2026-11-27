using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Byggesok.Api.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddStatedFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Materiale",
                table: "Tiltaksdeler",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Merknad",
                table: "Tiltaksdeler",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Murtype",
                table: "Tiltaksdeler",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "OppgittGrunnflate",
                table: "Tiltaksdeler",
                type: "numeric(11,2)",
                precision: 11,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "OppgittHøyde",
                table: "Tiltaksdeler",
                type: "numeric(11,2)",
                precision: 11,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "OppgittLengde",
                table: "Tiltaksdeler",
                type: "numeric(11,2)",
                precision: 11,
                scale: 2,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Materiale",
                table: "Tiltaksdeler");

            migrationBuilder.DropColumn(
                name: "Merknad",
                table: "Tiltaksdeler");

            migrationBuilder.DropColumn(
                name: "Murtype",
                table: "Tiltaksdeler");

            migrationBuilder.DropColumn(
                name: "OppgittGrunnflate",
                table: "Tiltaksdeler");

            migrationBuilder.DropColumn(
                name: "OppgittHøyde",
                table: "Tiltaksdeler");

            migrationBuilder.DropColumn(
                name: "OppgittLengde",
                table: "Tiltaksdeler");
        }
    }
}
