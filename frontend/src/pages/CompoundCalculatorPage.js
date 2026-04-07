import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Switch } from "../components/ui/switch";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Calculator } from "lucide-react";

export default function CompoundCalculatorPage() {
  const [capital, setCapital] = useState("10000");
  const [monthlyReturn, setMonthlyReturn] = useState("5");
  const [periods, setPeriods] = useState("12");
  const [frequency, setFrequency] = useState("monthly");
  const [withdrawal, setWithdrawal] = useState("0");
  const [logScale, setLogScale] = useState(false);

  const data = useMemo(() => {
    const startCap = parseFloat(capital) || 0;
    const ret = parseFloat(monthlyReturn) || 0;
    const numPeriods = parseInt(periods) || 0;
    const wd = parseFloat(withdrawal) || 0;

    if (!startCap || numPeriods <= 0) return { chart: [], scenarios: [] };

    const calcScenario = (rate) => {
      const rows = [{ period: 0, balance: startCap, totalProfit: 0, totalWithdrawn: 0 }];
      let balance = startCap;
      let totalProfit = 0;
      let totalWithdrawn = 0;
      for (let i = 1; i <= numPeriods; i++) {
        const profit = balance * (rate / 100);
        totalProfit += profit;
        balance += profit;
        if (wd > 0 && balance > wd) {
          balance -= wd;
          totalWithdrawn += wd;
        }
        rows.push({
          period: i,
          balance: Math.round(balance * 100) / 100,
          totalProfit: Math.round(totalProfit * 100) / 100,
          totalWithdrawn: Math.round(totalWithdrawn * 100) / 100,
        });
      }
      return rows;
    };

    const conservative = calcScenario(ret / 2);
    const base = calcScenario(ret);
    const aggressive = calcScenario(ret * 1.5);

    const chart = base.map((_, i) => ({
      period: i,
      conservative: conservative[i]?.balance || 0,
      base: base[i]?.balance || 0,
      aggressive: aggressive[i]?.balance || 0,
    }));

    return {
      chart,
      scenarios: [
        { name: "Conservative", rate: ret / 2, data: conservative },
        { name: "Base", rate: ret, data: base },
        { name: "Aggressive", rate: ret * 1.5, data: aggressive },
      ],
    };
  }, [capital, monthlyReturn, periods, withdrawal]);

  const freqLabel = frequency === "daily" ? "Day" : frequency === "weekly" ? "Week" : "Month";

  return (
    <div data-testid="compound-calculator-page" className="p-6 space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-heading font-bold text-white tracking-tight flex items-center gap-3">
          <Calculator className="w-7 h-7 text-[#00b0ff]" />
          Compound Calculator
        </h1>
        <p className="text-sm text-[#8b8b93] mt-0.5">Project your account growth over time</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Inputs */}
        <Card className="bg-[#121216] border-[#27272f] rounded-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-heading tracking-[0.1em] uppercase text-[#8b8b93]">Parameters</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Starting Capital ($)</Label>
              <Input data-testid="compound-capital" type="number" value={capital} onChange={e => setCapital(e.target.value)}
                className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Return Target (%)</Label>
              <Input data-testid="compound-return" type="number" step="0.5" value={monthlyReturn} onChange={e => setMonthlyReturn(e.target.value)}
                className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
              {parseFloat(monthlyReturn) < 0 && (
                <p className="text-xs text-[#ffc400] mt-1">A negative return will shrink your account. Are you modeling a drawdown scenario?</p>
              )}
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Number of Periods</Label>
              <Input data-testid="compound-periods" type="number" value={periods} onChange={e => setPeriods(e.target.value)}
                className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Compounding Frequency</Label>
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#121216] border-[#27272f]">
                  <SelectItem value="daily" className="text-white">Daily</SelectItem>
                  <SelectItem value="weekly" className="text-white">Weekly</SelectItem>
                  <SelectItem value="monthly" className="text-white">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Withdrawal Per Period ($)</Label>
              <Input type="number" value={withdrawal} onChange={e => setWithdrawal(e.target.value)}
                className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" placeholder="0" />
            </div>
            <div className="flex items-center gap-2 pt-2">
              <Switch checked={logScale} onCheckedChange={setLogScale} />
              <Label className="text-xs text-[#8b8b93]">Logarithmic Scale</Label>
            </div>
          </CardContent>
        </Card>

        {/* Chart */}
        <Card className="bg-[#121216] border-[#27272f] rounded-sm lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-heading tracking-[0.1em] uppercase text-[#8b8b93]">Growth Projection</CardTitle>
          </CardHeader>
          <CardContent>
            {data.chart.length > 0 ? (
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={data.chart}>
                  <XAxis dataKey="period" tick={{ fill: '#8b8b93', fontSize: 10 }} label={{ value: freqLabel, fill: '#8b8b93', fontSize: 10, position: 'insideBottom', offset: -5 }} />
                  <YAxis
                    scale={logScale ? "log" : "auto"} domain={logScale ? ['auto', 'auto'] : [0, 'auto']}
                    tick={{ fill: '#8b8b93', fontSize: 10 }}
                    tickFormatter={v => v >= 1000000 ? `$${(v/1000000).toFixed(1)}M` : v >= 1000 ? `$${(v/1000).toFixed(0)}K` : `$${v}`}
                  />
                  <Tooltip
                    contentStyle={{ background: '#1c1c22', border: '1px solid #27272f', borderRadius: '2px', color: '#fff', fontSize: 12 }}
                    formatter={(v) => [`$${v.toLocaleString()}`, '']}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="conservative" stroke="#8b8b93" strokeWidth={1.5} dot={false} name="Conservative" />
                  <Line type="monotone" dataKey="base" stroke="#00e676" strokeWidth={2} dot={false} name="Base" />
                  <Line type="monotone" dataKey="aggressive" stroke="#00b0ff" strokeWidth={1.5} dot={false} name="Aggressive" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-64 text-[#8b8b93] text-sm">Enter values to see projection</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Scenario Summary */}
      {data.scenarios.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.scenarios.map((sc) => {
            const final = sc.data[sc.data.length - 1];
            return (
              <Card key={sc.name} className="bg-[#121216] border-[#27272f] rounded-sm">
                <CardContent className="pt-4">
                  <p className="text-xs tracking-[0.15em] uppercase text-[#8b8b93] font-bold mb-2">
                    {sc.name} ({sc.rate.toFixed(1)}% per {freqLabel.toLowerCase()})
                  </p>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-[#8b8b93]">Final Balance</span>
                      <span className="font-mono text-sm text-[#00e676] font-semibold">${final?.balance.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-[#8b8b93]">Total Profit</span>
                      <span className="font-mono text-sm text-white">${final?.totalProfit.toLocaleString()}</span>
                    </div>
                    {final?.totalWithdrawn > 0 && (
                      <div className="flex justify-between">
                        <span className="text-sm text-[#8b8b93]">Total Withdrawn</span>
                        <span className="font-mono text-sm text-[#ffc400]">${final?.totalWithdrawn.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
