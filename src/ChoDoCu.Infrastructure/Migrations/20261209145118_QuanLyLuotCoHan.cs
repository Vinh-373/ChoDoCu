using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChoDoCu.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class QuanLyLuotCoHan : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_muaDichVu_idNguoiDung",
                table: "muaDichVu");

            migrationBuilder.AddColumn<int>(
                name: "luotDang",
                table: "muaDichVu",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "luotDangConLai",
                table: "muaDichVu",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "luotDay",
                table: "muaDichVu",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "luotDayConLai",
                table: "muaDichVu",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "idMuaDichVuLuotDang",
                table: "baiDang",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ngayCapLuotMienPhi",
                table: "AspNetUsers",
                type: "datetime2",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_muaDichVu_idNguoiDung_trangThai_ngayHetHan",
                table: "muaDichVu",
                columns: new[] { "idNguoiDung", "trangThai", "ngayHetHan" });

            migrationBuilder.CreateIndex(
                name: "IX_baiDang_idMuaDichVuLuotDang",
                table: "baiDang",
                column: "idMuaDichVuLuotDang");

            migrationBuilder.AddForeignKey(
                name: "FK_baiDang_muaDichVu_idMuaDichVuLuotDang",
                table: "baiDang",
                column: "idMuaDichVuLuotDang",
                principalTable: "muaDichVu",
                principalColumn: "idMuaDichVu",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_baiDang_muaDichVu_idMuaDichVuLuotDang",
                table: "baiDang");

            migrationBuilder.DropIndex(
                name: "IX_muaDichVu_idNguoiDung_trangThai_ngayHetHan",
                table: "muaDichVu");

            migrationBuilder.DropIndex(
                name: "IX_baiDang_idMuaDichVuLuotDang",
                table: "baiDang");

            migrationBuilder.DropColumn(
                name: "luotDang",
                table: "muaDichVu");

            migrationBuilder.DropColumn(
                name: "luotDangConLai",
                table: "muaDichVu");

            migrationBuilder.DropColumn(
                name: "luotDay",
                table: "muaDichVu");

            migrationBuilder.DropColumn(
                name: "luotDayConLai",
                table: "muaDichVu");

            migrationBuilder.DropColumn(
                name: "idMuaDichVuLuotDang",
                table: "baiDang");

            migrationBuilder.DropColumn(
                name: "ngayCapLuotMienPhi",
                table: "AspNetUsers");

            migrationBuilder.CreateIndex(
                name: "IX_muaDichVu_idNguoiDung",
                table: "muaDichVu",
                column: "idNguoiDung");
        }
    }
}
