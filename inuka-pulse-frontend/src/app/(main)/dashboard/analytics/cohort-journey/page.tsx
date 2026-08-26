import { GitBranch, Target, Clock, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BackendError } from "@/components/backend-error";
import { JourneyCharts } from "./_components/journey-charts";
import { fetchBeneficiarySummary, fetchAnalyticsPillars } from "@/lib/inuka-pulse/api";

/**
 * Cohort Journey & Completion — /dashboard/analytics/cohort-journey
 *
 * Server Component: fetches real beneficiary summary + pillar metrics for KPIs.
 * The funnel/dropout/milestone charts use approximations derived from live band
 * counts — no dedicated funnel endpoint exists yet in the backend.
 */
export default async function CohortJourneyPage() {
  try {
    const [summary, pillars] = await Promise.all([
      fetchBeneficiarySummary().catch(() => null),
      fetchAnalyticsPillars().catch(() => []),
    ]);

    // Real KPI values from backend
    const totalActive   = summary?.active    ?? 0;
    const totalDropout  = summary?.dropout   ?? 0;
    const totalAll      = summary?.total     ?? 0;
    const completionRate = totalAll > 0 ? Math.round((totalActive / totalAll) * 100) : 0;

    // Derive high-risk phase from pillar with lowest completion
    const sortedByCompletion = [...pillars].sort(
      (a, b) => Number(a.completionRate ?? 0) - Number(b.completionRate ?? 0),
    );
    const weakestPillar = sortedByCompletion[0]?.pillar;
    const highRiskPhase = weakestPillar ? `${weakestPillar} pillar` : "Active → Completing";

    // Pillar completion for charts — from real PillarMetrics
    const byPillar = pillars.map((p) => ({
      pillar: p.pillar,
      completionRate: Number(p.completionRate ?? 0),
    }));

    // Funnel derived from band counts (best approximation without a dedicated endpoint)
    const totalAtRisk    = summary?.atRisk      ?? 0;
    const totalDisengaged = summary?.disengaged ?? 0;
    const funnel = [
      { stage: "Enrolled",   count: totalAll,      percent: 100 },
      { stage: "Active",     count: totalActive,   percent: totalAll > 0 ? Math.round((totalActive / totalAll) * 100)  : 0 },
      { stage: "At-Risk",    count: totalAtRisk,   percent: totalAll > 0 ? Math.round((totalAtRisk / totalAll) * 100)  : 0 },
      { stage: "Disengaged", count: totalDisengaged, percent: totalAll > 0 ? Math.round((totalDisengaged / totalAll) * 100) : 0 },
    ].filter((s) => s.count > 0);

    // Dropout by phase — honest approximation from dropout count
    const dropoutByPhase = [
      {
        phase: "Enrolled → Active",
        dropoutRate: totalAll > 0 ? Number(((totalDropout / totalAll) * 100).toFixed(1)) : 0,
      },
      {
        phase: "Active → Completing",
        dropoutRate: totalActive > 0
          ? Math.min(Number((((totalAtRisk + totalDisengaged) / Math.max(totalActive, 1)) * 100).toFixed(1)), 100)
          : 0,
      },
    ];

    // Milestones — derived from band distribution (no dedicated milestone table)
    const milestones = [
      {
        name: "Engagement (Active band)",
        achieved: totalAll > 0 ? Math.round((totalActive / totalAll) * 100) : 0,
      },
      {
        name: "At-Risk Threshold (At-Risk band)",
        achieved: totalAll > 0 ? Math.round((totalAtRisk / totalAll) * 100) : 0,
      },
      {
        name: "Disengagement (Disengaged band)",
        achieved: totalAll > 0 ? Math.round((totalDisengaged / totalAll) * 100) : 0,
      },
      {
        name: "Dropout Rate",
        achieved: totalAll > 0 ? Math.round((totalDropout / totalAll) * 100) : 0,
      },
    ];

    const kpis = [
      {
        label: "Overall Active Rate",
        value: `${completionRate}%`,
        icon: Target,
        iconColor: "text-green-500",
        description: "Beneficiaries currently in active band",
      },
      {
        label: "Total Enrolled",
        value: totalAll.toLocaleString(),
        icon: Clock,
        iconColor: "text-blue-500",
        description: "Total beneficiaries with predictions",
      },
      {
        label: "High-Risk Area",
        value: highRiskPhase,
        icon: GitBranch,
        iconColor: "text-red-500",
        description: "Pillar with lowest completion rate",
      },
      {
        label: "Currently Active",
        value: totalActive.toLocaleString(),
        icon: Users,
        iconColor: "text-purple-500",
        description: "Beneficiaries in Active band now",
      },
    ];

    return (
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2">
            <GitBranch className="size-7 text-primary" />
            Cohort Journey &amp; Completion
          </h1>
          <p className="text-muted-foreground text-sm">
            Track the beneficiary lifecycle from intake to graduation. Identify
            high-attrition phases, compare completion rates across pillars, and
            monitor milestone achievement to improve programme retention.
          </p>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {kpis.map((kpi) => (
            <Card key={kpi.label}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <kpi.icon className={`size-4 ${kpi.iconColor}`} />
                  {kpi.label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold tabular-nums">{kpi.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{kpi.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Charts */}
        <JourneyCharts
          funnel={funnel}
          dropoutByPhase={dropoutByPhase}
          byPillar={byPillar.length > 0 ? byPillar : [
            { pillar: "Scholarship", completionRate: 0 },
            { pillar: "Plus",        completionRate: 0 },
            { pillar: "Vocational",  completionRate: 0 },
            { pillar: "Tech",        completionRate: 0 },
          ]}
          milestones={milestones}
        />
      </div>
    );
  } catch (error) {
    return (
      <BackendError
        message={
          error instanceof Error
            ? error.message
            : "Failed to load cohort journey data. Please check the backend connection."
        }
        kind="connection"
      />
    );
  }
}
