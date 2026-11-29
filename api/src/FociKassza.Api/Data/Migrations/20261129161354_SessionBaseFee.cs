using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FociKassza.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class SessionBaseFee : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "BaseFee",
                table: "Sessions",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            // Existing sessions keep the fee they were played with: the season's current base fee.
            migrationBuilder.Sql(
                "UPDATE \"Sessions\" s SET \"BaseFee\" = se.\"BaseFee\" FROM \"Seasons\" se WHERE s.\"SeasonId\" = se.\"Id\";");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BaseFee",
                table: "Sessions");
        }
    }
}
