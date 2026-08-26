import { Trophy, MapPin, TrendingUp, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BackendError } from "@/components/backend-error";
import { BenchmarkingCharts } from "./_components/benchmarking-charts";
import { fetchAnalyticsPillars, fetchAnalyticsRegions } from "@/lib/inuka-pulse/api";

/**
 * Pillar & Location Benchmarking — /dashboard/analytics/benchmarking
 *
 * Server Component: fetches real pillar and county metrics from the backend
 * and maps them into the shapes expected by BenchmarkingCharts.
 */
export default async function BenchmarkingPage() {
  try {
    const [pillars, regions] = await Promise.all([
      fetchAnalyticsPillars(),
      fetchAnalyticsRegions(),
    ]);

    // Map pillar metrics → radar chart data (one point per dimension per pillar)
    // We use the fields we have: completionRate + atRisk ratio + beneficiaryCount normalised
    const radarDimensions = ["Completion", "Retention", "Scale", "Programs"];

    const totalBeneficiaries = pillars.reduce((s, p) => s + (p.beneficiaryCount ?? 0), 0) || 1;
    const maxAtRisk = Math.max(...pillars.map((p) => p.atRiskCount ?? 0), 1);

    const radarData = radarDimensions.map((dim) => {
      const point: Record<string, string | number> = { dimension: dim };
      for (const p of pillars) {
        const total = p.beneficiaryCount ?? 0;
        const atRisk = p.atRiskCount ?? 0;
        const completion = Number(p.completionRate ?? 0);

        if (dim === "Completion") point[p.pillar] = completion;
        else if (dim === "Retention") point[p.pillar] = total > 0 ? Math.round(((total - atRisk) / total) * 100) : 0;
        else if (dim === "Scale") point[p.pillar] = Math.round((total / totalBeneficiaries) * 100);
        else if (dim === "Programs") point[p.pillar] = Math.min(Math.round((Number(p.programCount ?? 0) / 10) * 100), 100);
      }
      return point;
    });

    // Map county metrics → ranking table
    const countyRanking = regions.map((r) => {
      const total = r.beneficiaryCount ?? 0;
      const atRisk = r.atRiskCount ?? 0;
      const atRiskPct = total > 0 ? Math.round((atRisk / total) * 100) : 0;
      const completion = Number(r.capacityUtilization ?? 0);
      // Performance index: simple composite of completion + (100 - atRiskPct)
      const performanceIndex = Math.round((completion + (100 - atRiskPct)) / 2);
      return {
        county: r.county,
        active: total,
        atRiskPct,
        avgEngagement: 0,       // no engagement field in CountyMetrics yet
        completionRate: completion,
        performanceIndex,
      };
    }).sort((a, b) => b.performanceIndex - a.performanceIndex);

    // Heatmap: pillar × county — use completion rate as the cell value
    // We derive it from pillarMetrics (all counties combined) since we don't
    // have a per-pillar-per-county endpoint — honest placeholder until that exists
    const counties = regions.map((r) => r.county).slice(0, 5);
    const heatmap = pillars.map((p) => {
      const row: Record<string, string | number> = { pillar: p.pillar };
      // Same value across counties — best honest data we have without a cross-endpoint
      for (const county of counties) {
        row[county] = Number(p.completionRate ?? 0);
      }
      return row;
    });

    // Derive KPI summaries
    const bestPillar = [...pillars].sort((a, b) => Number(b.completionRate ?? 0) - Number(a.completionRate ?? 0))[0]?.pillar ?? "—";
    const bestCounty = countyRanking[0]?.county ?? "—";
    const worstCounty = [...countyRanking].sort((a, b) => a.performanceIndex - b.performanceIndex)[0];
    const worstPillar = [...pillars].sort((a, b) => Number(a.completionRate ?? 0) - Number(b.completionRate ?? 0))[0];
    const needsAttention = worstPillar && worstCounty
      ? `${worstPillar.pillar} in ${worstCounty.county}`
      : "—";

    const kpis = [
      {
        label: "Best Performing Pillar",
        value: bestPillar,
        icon: Trophy,
        iconColor: "text-amber-500",
        description: "Highest completion rate across all pillars",
      },
      {
        label: "Best Performing County",
        value: bestCounty,
        icon: MapPin,
        iconColor: "text-green-500",
        description: "Top performance index among counties",
      },
      {
        label: "Total Beneficiaries",
        value: totalBeneficiaries.toLocaleString(),
        icon: TrendingUp,
        iconColor: "text-blue-500",
        description: "Across all active pillars",
      },
      {
        label: "Needs Attention",
        value: needsAttention,
        icon: AlertTriangle,
        iconColor: "text-red-500",
        description: "Lowest performance — intervention recommended",
      },
    ];

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pillar &amp; Location Benchmarking</h1>
          <p className="text-muted-foreground mt-1">
            Compare programme performance across all pillars and county locations to identify
            strengths, gaps, and areas needing intervention.
          </p>
        </div>

        {/* KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <Card key={kpi.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">{kpi.label}</CardTitle>
                <kpi.icon className={`h-4 w-4 ${kpi.iconColor}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{kpi.value}</div>
                <p className="text-xs text-muted-foreground mt-1">{kpi.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Charts — Client Component */}
        <BenchmarkingCharts
          radarData={radarData as Parameters<typeof BenchmarkingCharts>[0]["radarData"]}
          countyRanking={countyRanking}
          heatmap={heatmap as Parameters<typeof BenchmarkingCharts>[0]["heatmap"]}
          counties={counties}
        />
      </div>
    );
  } catch (err) {
    return (
      <BackendError
        message={
          err instanceof Error
            ? err.message
            : "Unable to load benchmarking data. Please check the backend connection."
        }
      />
    );
  }
}
