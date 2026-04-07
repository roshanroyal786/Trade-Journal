import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import API from "../lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Badge } from "../components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import {
  TrendingUp, TrendingDown, Target, Activity, Flame, AlertTriangle, BarChart3, ArrowRight
} from "lucide-react";

export default function DashboardPage() {
  const [period, setPeriod] = useState("all");
  const [summary, setSummary] = useState(null);
  const [dailyPnl, setDailyPnl] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      API.get(`/analytics/summary?period=${period}`),
      API.get("/analytics/daily-pnl?days=30"),
    ]).then(([s, d]) => {
      setSummary(s.data);
      setDailyPnl(d.data);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [period]);

  if (loading) {
    return (
      <div className="p-6 animate-fade-in">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-28 bg-[#121216] border border-[#27272f] rounded-sm animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const s = summary || {};
  const streakWins = s.max_consecutive_wins || 0;
  const streakLosses = s.max_consecutive_losses || 0;

  return (
    <div data-testid="dashboard-page" className="p-6 space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-white tracking-tight">Dashboard</h1>
          <p className="text-sm text-[#8b8b93] mt-0.5">Performance overview</p>
        </div>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger data-testid="period-select" className="w-36 bg-[#121216] border-[#27272f] text-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#121216] border-[#27272f]">
            <SelectItem value="today" className="text-white">Today</SelectItem>
            <SelectItem value="week" className="text-white">This Week</SelectItem>
            <SelectItem value="month" className="text-white">This Month</SelectItem>
            <SelectItem value="year" className="text-white">This Year</SelectItem>
            <SelectItem value="all" className="text-white">All Time</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Streak Banner */}
      {(streakWins >= 3 || streakLosses >= 3) && (
        <div className={`flex items-center gap-2 p-3 rounded-sm border ${
          streakWins >= 3 ? "bg-[#00e676]/5 border-[#00e676]/20 text-[#00e676]" : "bg-[#ff1744]/5 border-[#ff1744]/20 text-[#ff1744]"
        }`}>
          {streakWins >= 3 ? <Flame className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span className="text-sm font-medium">
            {streakWins >= 3 ? `${streakWins} winning trades in a row` : `${streakLosses} losses in a row - consider pausing`}
          </span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Activity} label="Total Trades" value={s.total_trades} />
        <StatCard icon={Target} label="Win Rate" value={`${s.win_rate}%`}
          color={s.win_rate >= 50 ? "#00e676" : "#ff1744"} />
        <StatCard icon={s.total_pnl >= 0 ? TrendingUp : TrendingDown} label="Net P&L"
          value={`$${(s.total_pnl || 0).toFixed(2)}`}
          color={s.total_pnl >= 0 ? "#00e676" : "#ff1744"} />
        <StatCard icon={BarChart3} label="Total Pips" value={(s.total_pips || 0).toFixed(1)}
          color={s.total_pips >= 0 ? "#00e676" : "#ff1744"} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Wins" value={s.wins} color="#00e676" small />
        <StatCard label="Losses" value={s.losses} color="#ff1744" small />
        <StatCard label="Largest Win" value={`$${(s.largest_win || 0).toFixed(2)}`} color="#00e676" small />
        <StatCard label="Largest Loss" value={`$${(s.largest_loss || 0).toFixed(2)}`} color="#ff1744" small />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Avg R:R (Winners)" value={(s.avg_rr_winners || 0).toFixed(2)} small />
        <StatCard label="Profit Factor" value={(s.profit_factor || 0).toFixed(2)} small />
        <StatCard label="Expectancy" value={`$${(s.expectancy || 0).toFixed(2)}`}
          color={s.expectancy >= 0 ? "#00e676" : "#ff1744"} small />
        <StatCard label="Max Drawdown" value={`$${(s.max_drawdown || 0).toFixed(2)}`} color="#ff1744" small />
      </div>

      {/* Daily P&L Chart */}
      <Card className="bg-[#121216] border-[#27272f] rounded-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-heading tracking-[0.1em] uppercase text-[#8b8b93]">
            Daily P&L (Last 30 Days)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {dailyPnl.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={dailyPnl}>
                <XAxis dataKey="date" tick={{ fill: '#8b8b93', fontSize: 10 }} tickFormatter={d => d.slice(5)} />
                <YAxis tick={{ fill: '#8b8b93', fontSize: 10 }} tickFormatter={v => `$${v}`} />
                <Tooltip
                  contentStyle={{ background: '#1c1c22', border: '1px solid #27272f', borderRadius: '2px', color: '#fff', fontSize: 12 }}
                  formatter={(v) => [`$${v.toFixed(2)}`, 'P&L']}
                />
                <Bar dataKey="pnl" radius={[2, 2, 0, 0]}>
                  {dailyPnl.map((entry, i) => (
                    <Cell key={i} fill={entry.pnl >= 0 ? '#00e676' : '#ff1744'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState />
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="flex gap-3">
        <Link to="/journal/new"
          data-testid="quick-new-trade"
          className="flex items-center gap-2 px-4 py-2.5 bg-[#00e676] text-black rounded-sm font-semibold text-sm hover:bg-[#00c853] transition-colors"
        >
          Log Trade <ArrowRight className="w-4 h-4" />
        </Link>
        <Link to="/journal"
          data-testid="quick-view-journal"
          className="flex items-center gap-2 px-4 py-2.5 bg-[#1c1c22] text-white rounded-sm font-medium text-sm border border-[#27272f] hover:bg-[#27272f] transition-colors"
        >
          View Journal
        </Link>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color, small }) {
  return (
    <div className="bg-[#121216] border border-[#27272f] rounded-sm p-4 card-hover">
      <div className="flex items-center gap-2 mb-1">
        {Icon && <Icon className="w-3.5 h-3.5 text-[#8b8b93]" />}
        <span className="text-xs tracking-[0.1em] uppercase text-[#8b8b93]">{label}</span>
      </div>
      <p className={`font-mono font-semibold ${small ? "text-lg" : "text-2xl"}`} style={{ color: color || '#fff' }}>
        {value}
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <BarChart3 className="w-10 h-10 text-[#27272f] mb-3" />
      <p className="text-sm text-[#8b8b93]">No trading data yet</p>
      <Link to="/journal/new" className="text-sm text-[#00b0ff] hover:text-[#00e676] mt-1 transition-colors">
        Log your first trade
      </Link>
    </div>
  );
}
