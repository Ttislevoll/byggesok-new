using Byggesok.Api.Analysis;
using Byggesok.Api.Database;
using Byggesok.Api.Eiendom;
using Byggesok.Api.MapServices;
using Byggesok.Api.Plans;
using Byggesok.Api.Prosjekter;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<ByggesokDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("Byggesok"),
        npgsql => npgsql.UseNetTopologySuite()));

builder.Services.AddControllers();
builder.Services.AddMapServices();
builder.Services.AddScoped<EiendomLookup>();
builder.Services.AddScoped<EiendomSearch>();
builder.Services.AddScoped<ProsjektEiendomService>();
builder.Services.AddScoped<SuggestionService>();
builder.Services.AddScoped<PlanProposalService>();
builder.Services.AddScoped<AnalysisService>();
builder.Services.AddSingleton<IAnalysisCheck, BoundaryCheck>();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<SourceUnavailableHandler>();

var app = builder.Build();

app.UseExceptionHandler();
app.MapControllers();

app.Run();

public partial class Program;
