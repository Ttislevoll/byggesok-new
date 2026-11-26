using Byggesok.Api.Database;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<ByggesokDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("Byggesok"),
        npgsql => npgsql.UseNetTopologySuite()));

var app = builder.Build();

app.MapStatus();

app.Run();

public partial class Program;
