using Byggesok.Api.Database;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<ByggesokDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("Byggesok"),
        npgsql => npgsql.UseNetTopologySuite()));

builder.Services.AddControllers();

var app = builder.Build();

app.MapControllers();

app.Run();

public partial class Program;
