"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Users, Target, Award, Download, RefreshCw, Briefcase,
  GraduationCap, DollarSign, ArrowUpRight, ArrowDownRight,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, BarChart, Bar,
} from "recharts";
import type {
  AnalyticsImpactMetrics,
  AnalyticsPillarImpactMetrics,
  AnalyticsImpactTrend,
  AnalyticsCountyReach,
} from "@/lib/inuka-pulse/api";

const API_BASE = process.env.NEXT_PUBLIC_INUKA_API_URL ?? "";

const PILLARS = ["All", "Scholarship", "Plus", "Vocational", "Tech"];

const PILLAR_COLORS: Record<string, string> = {
  Scholarship: "#8b5cf6",
  Plus: "#6366f1",
  Vocational: "#f97316",
  Tech: "#06b6d4",
};

function getToken(): string | undefined {
  return document.cookie.match(/inuka-token=([^;]+)/)?.[1];
}

async function apiFetch<T>(path: string): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function TrendIndicator({ value, suffix = "%" }: { value: number; suffix?: string }) {
  const isPositive = value >= 0;
  return (
    <div className={`flex items-center text-xs ${isPositive ? "text-green-600" : "text-red-600"}`}>
      {isPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      <span>{Math.abs(value).toFixed(1)}{suffix}</span>
    </div>
  );
}

export default function ImpactPage() {
  const [metrics, setMetrics] = useState<AnalyticsImpactMetrics | null>(null);
  const [pillarMetrics, setPillarMetrics] = useState<AnalyticsPillarImpactMetrics[]>([]);
  const [trendData, setTrendData] = useState<AnalyticsImpactTrend[]>([]);
  const [countyReach, setCountyReach] = useState<AnalyticsCountyReach[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPillar, setSelectedPillar] = useState("All");
  const [timeRange, setTimeRange] = useState("12m");

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    const pillarParam = selectedPillar !== "All" ? `&pillar=${encodeURIComponent(selectedPillar)}` : "";
    try {
      await Promise.all([
        apiFetch<AnalyticsImpactMetrics>(`/api/v1/analytics/impact?timeRange=${timeRange}${pillarParam}`)
          .then(setMetrics).catch(console.error),
        apiFetch<AnalyticsPillarImpactMetrics[]>(`/api/v1/analytics/impact/by-pillar?timeRange=${timeRange}`)
          .then(setPillarMetrics).catch(console.error),
        apiFetch<AnalyticsImpactTrend[]>(`/api/v1/analytics/impact/trends?timeRange=${timeRange}${pillarParam}`)
          .then(setTrendData).catch(console.error),
        apiFetch<AnalyticsCountyReach[]>(`/api/v1/analytics/impact/county-reach?timeRange=${timeRange}${pillarParam}`)
          .then(setCountyReach).catch(console.error),
      ]);
    } finally {
      setLoading(false);
    }
  }, [selectedPillar, timeRange]);

  useEffect(() => { fetchAllData(); }, [fetchAllData]);

  const fmt = (amount: number) =>
    new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);

  if (loading && !metrics) {
    return (
      <div className="flex justify-center items-center h-96">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Impact & Reach</h1>
          <p className="text-muted-foreground">Track program outcomes, beneficiary reach, and organizational impact</p>
        </div>
        <div className="flex gap-2">
          <Select value={selectedPillar} onValueChange={setSelectedPillar}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Pillar" /></SelectTrigger>
            <SelectContent>
              {PILLARS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Time Range" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="3m">Last 3 Months</SelectItem>
              <SelectItem value="6m">Last 6 Months</SelectItem>
              <SelectItem value="12m">Last 12 Months</SelectItem>
              <SelectItem value="ytd">Year to Date</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={fetchAllData}>
            <RefreshCw className="h-4 w-4 mr-2" />Refresh
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />Export
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Beneficiaries</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{(metrics?.totalBeneficiaries ?? 0).toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">{(metrics?.activeBeneficiaries ?? 0).toLocaleString()} currently active</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{(metrics?.completionRate ?? 0).toFixed(1)}%</span>
              {metrics?.completionRateTrend != null && <TrendIndicator value={metrics.completionRateTrend} />}
            </div>
            <Progress value={metrics?.completionRate ?? 0} className="mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Employment Rate</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{(metrics?.employmentRate ?? 0).toFixed(1)}%</span>
              {metrics?.employmentRateTrend != null && <TrendIndicator value={metrics.employmentRateTrend} />}
            </div>
            <p className="text-xs text-muted-foreground">Within 6 months of completion</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">90-Day Retention</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{(metrics?.retentionRate90d ?? 0).toFixed(1)}%</span>
              {metrics?.retentionRateTrend != null && <TrendIndicator value={metrics.retentionRateTrend} />}
            </div>
            <Progress value={metrics?.retentionRate90d ?? 0} className="mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Cost KPIs */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cost per Beneficiary</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{fmt(metrics?.costPerBeneficiary ?? 0)}</div>
            <p className="text-xs text-muted-foreground">Total program cost / beneficiaries served</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cost per Outcome</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{fmt(metrics?.costPerOutcome ?? 0)}</div>
            <p className="text-xs text-muted-foreground">Total cost / positive outcomes achieved</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="trends" className="space-y-4">
        <TabsList>
          <TabsTrigger value="trends">Outcome Trends</TabsTrigger>
          <TabsTrigger value="pillars">By Pillar</TabsTrigger>
          <TabsTrigger value="reach">Geographic Reach</TabsTrigger>
        </TabsList>

        <TabsContent value="trends">
          <Card>
            <CardHeader>
              <CardTitle>Outcome Trends Over Time</CardTitle>
              <CardDescription>Monthly enrollment, completion, and retention outcomes</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                {trendData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Area type="monotone" dataKey="enrolled" stackId="1" stroke="#6366f1" fill="#6366f1" fillOpacity={0.6} name="Enrolled" />
                      <Area type="monotone" dataKey="completed" stackId="2" stroke="#22c55e" fill="#22c55e" fillOpacity={0.6} name="Completed" />
                      <Area type="monotone" dataKey="retained" stackId="3" stroke="#f97316" fill="#f97316" fillOpacity={0.6} name="Retained" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No trend data available</div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pillars">
          <Card>
            <CardHeader>
              <CardTitle>Performance by Pillar</CardTitle>
              <CardDescription>Compare outcomes across program pillars</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                {pillarMetrics.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pillarMetrics} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" domain={[0, 100]} />
                      <YAxis type="category" dataKey="pillar" width={100} />
                      <Tooltip formatter={(value, name) => [name === "costPerBeneficiary" ? fmt(Number(value)) : `${Number(value).toFixed(1)}%`, String(name)]} />
                      <Legend />
                      <Bar dataKey="completionRate" fill="#22c55e" name="Completion Rate" />
                      <Bar dataKey="employmentRate" fill="#6366f1" name="Employment Rate" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No pillar data available</div>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-4 mt-6">
                {pillarMetrics.map((p) => (
                  <Card key={p.pillar}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">
                        <Badge style={{ backgroundColor: `${PILLAR_COLORS[p.pillar] ?? "#6366f1"}20`, color: PILLAR_COLORS[p.pillar] ?? "#6366f1" }}>
                          {p.pillar}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex justify-between text-sm"><span className="text-muted-foreground">Beneficiaries</span><span className="font-medium">{(p.beneficiaries ?? 0).toLocaleString()}</span></div>
                      <div className="flex justify-between text-sm"><span className="text-muted-foreground">Completion</span><span className="font-medium">{(p.completionRate ?? 0).toFixed(1)}%</span></div>
                      <div className="flex justify-between text-sm"><span className="text-muted-foreground">Employment</span><span className="font-medium">{(p.employmentRate ?? 0).toFixed(1)}%</span></div>
                      <div className="flex justify-between text-sm"><span className="text-muted-foreground">Cost/Ben.</span><span className="font-medium">{fmt(p.costPerBeneficiary ?? 0)}</span></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reach">
          <Card>
            <CardHeader>
              <CardTitle>Geographic Reach</CardTitle>
              <CardDescription>Beneficiary reach and completion rate by county</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                {countyReach.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={countyReach.slice(0, 15)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="county" angle={-45} textAnchor="end" height={80} />
                      <YAxis yAxisId="left" />
                      <YAxis yAxisId="right" orientation="right" domain={[0, 100]} />
                      <Tooltip />
                      <Legend />
                      <Bar yAxisId="left" dataKey="beneficiaries" fill="#6366f1" name="Beneficiaries" />
                      <Bar yAxisId="right" dataKey="completionRate" fill="#22c55e" name="Completion %" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No county reach data available</div>
                )}
              </div>
              {countyReach.length > 0 && (
                <div className="mt-6">
                  <h4 className="text-sm font-medium mb-3">Top Counties by Beneficiaries</h4>
                  <div className="grid gap-2 md:grid-cols-5">
                    {[...countyReach].sort((a, b) => b.beneficiaries - a.beneficiaries).slice(0, 5).map((c) => (
                      <Card key={c.county} className="p-3">
                        <div className="font-medium text-sm">{c.county}</div>
                        <div className="flex items-center gap-1 text-indigo-600 text-xs">
                          <ArrowUpRight className="h-3 w-3" />
                          {(c.beneficiaries ?? 0).toLocaleString()} beneficiaries
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
