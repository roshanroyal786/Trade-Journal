import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../lib/api";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Badge } from "../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Plus, Search, Download, Filter, Archive, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";

const SESSIONS = ["London", "New York", "Asian", "Sydney", "Overlap"];
const RESULTS = ["Win", "Loss", "Break Even"];

export default function TradeJournalPage() {
  const navigate = useNavigate();
  const [trades, setTrades] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ instrument: "", result: "", session: "", search: "" });
  const [showFilters, setShowFilters] = useState(false);

  const fetchTrades = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 25 });
      if (filters.instrument) params.set("instrument", filters.instrument);
      if (filters.result) params.set("result", filters.result);
      if (filters.session) params.set("session", filters.session);
      const { data } = await API.get(`/trades?${params}`);
      setTrades(data.trades);
      setTotal(data.total);
    } catch { toast.error("Failed to load trades"); }
    finally { setLoading(false); }
  }, [page, filters]);

  useEffect(() => { fetchTrades(); }, [fetchTrades]);

  const handleArchive = async (id, e) => {
    e.stopPropagation();
    try {
      await API.put(`/trades/${id}/archive`);
      toast.success("Trade archived");
      fetchTrades();
    } catch { toast.error("Failed to archive trade"); }
  };

  const handleExport = async (format) => {
    try {
      const res = await API.get(`/export/${format}`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `forgejournal.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`${format.toUpperCase()} exported`);
    } catch { toast.error(`Export failed`); }
  };

  const totalPages = Math.ceil(total / 25);
  const filtered = trades.filter(t =>
    !filters.search || t.instrument?.toLowerCase().includes(filters.search.toLowerCase()) ||
    t.strategy_tags?.some(s => s.toLowerCase().includes(filters.search.toLowerCase()))
  );

  return (
    <div data-testid="trade-journal-page" className="p-6 space-y-4 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-white tracking-tight">Trade Journal</h1>
          <p className="text-sm text-[#8b8b93] mt-0.5">{total} trade{total !== 1 ? "s" : ""} logged</p>
        </div>
        <div className="flex gap-2">
          <Button
            data-testid="export-csv-btn"
            variant="outline" size="sm" onClick={() => handleExport("csv")}
            className="border-[#27272f] text-[#8b8b93] hover:text-white hover:bg-[#1c1c22] gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </Button>
          <Button
            data-testid="export-pdf-btn"
            variant="outline" size="sm" onClick={() => handleExport("pdf")}
            className="border-[#27272f] text-[#8b8b93] hover:text-white hover:bg-[#1c1c22] gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </Button>
          <Link to="/journal/new">
            <Button data-testid="new-trade-btn" size="sm" className="bg-[#00e676] text-black hover:bg-[#00c853] gap-1.5 font-semibold">
              <Plus className="w-3.5 h-3.5" /> New Trade
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 items-center flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8b8b93]" />
          <Input
            data-testid="trade-search"
            placeholder="Search instrument or strategy..."
            value={filters.search} onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
            className="pl-9 bg-[#121216] border-[#27272f] text-white text-sm"
          />
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)}
          className="border-[#27272f] text-[#8b8b93] hover:text-white gap-1.5">
          <Filter className="w-3.5 h-3.5" /> Filters
        </Button>
      </div>

      {showFilters && (
        <div className="flex gap-3 flex-wrap animate-fade-in">
          <Select value={filters.result} onValueChange={v => setFilters(f => ({ ...f, result: v === "all" ? "" : v }))}>
            <SelectTrigger className="w-32 bg-[#121216] border-[#27272f] text-white text-sm">
              <SelectValue placeholder="Result" />
            </SelectTrigger>
            <SelectContent className="bg-[#121216] border-[#27272f]">
              <SelectItem value="all" className="text-white">All Results</SelectItem>
              {RESULTS.map(r => <SelectItem key={r} value={r} className="text-white">{r}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filters.session} onValueChange={v => setFilters(f => ({ ...f, session: v === "all" ? "" : v }))}>
            <SelectTrigger className="w-32 bg-[#121216] border-[#27272f] text-white text-sm">
              <SelectValue placeholder="Session" />
            </SelectTrigger>
            <SelectContent className="bg-[#121216] border-[#27272f]">
              <SelectItem value="all" className="text-white">All Sessions</SelectItem>
              {SESSIONS.map(s => <SelectItem key={s} value={s} className="text-white">{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="ghost" size="sm" onClick={() => setFilters({ instrument: "", result: "", session: "", search: "" })}
            className="text-[#8b8b93] hover:text-white text-xs">
            Clear Filters
          </Button>
        </div>
      )}

      {/* Trades Table */}
      <div className="border border-[#27272f] rounded-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-[#27272f] bg-[#0d0d11] hover:bg-[#0d0d11]">
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider">#</TableHead>
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider">Date</TableHead>
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider">Instrument</TableHead>
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider">Dir</TableHead>
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider">Lots</TableHead>
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider text-right">Pips</TableHead>
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider text-right">P&L</TableHead>
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider text-right">R:R</TableHead>
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider">Result</TableHead>
              <TableHead className="text-[#8b8b93] text-xs font-bold tracking-wider w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i} className="border-b border-[#27272f]">
                  {[...Array(10)].map((_, j) => (
                    <TableCell key={j}><div className="h-4 bg-[#1c1c22] rounded animate-pulse w-16" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : filtered.length === 0 ? (
              <TableRow className="border-b border-[#27272f]">
                <TableCell colSpan={10} className="text-center py-12 text-[#8b8b93]">
                  No trades found.{" "}
                  <Link to="/journal/new" className="text-[#00b0ff] hover:text-[#00e676]">Log your first trade</Link>
                </TableCell>
              </TableRow>
            ) : filtered.map((t) => (
              <TableRow
                key={t.id}
                data-testid={`trade-row-${t.trade_number}`}
                onClick={() => navigate(`/journal/${t.id}`)}
                className="border-b border-[#27272f] cursor-pointer hover:bg-[#1c1c22] transition-colors"
              >
                <TableCell className="font-mono text-xs text-[#8b8b93]">{t.trade_number}</TableCell>
                <TableCell className="font-mono text-xs text-white">{(t.date_entry || "").slice(0, 10)}</TableCell>
                <TableCell className="text-sm text-white font-medium">{t.instrument}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={`text-xs ${t.direction === "Long" ? "border-[#00e676]/40 text-[#00e676]" : "border-[#ff1744]/40 text-[#ff1744]"}`}>
                    {t.direction}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono text-xs text-white">{t.lot_size}</TableCell>
                <TableCell className={`font-mono text-xs text-right ${(t.pips || 0) >= 0 ? "text-[#00e676]" : "text-[#ff1744]"}`}>
                  {(t.pips || 0).toFixed(1)}
                </TableCell>
                <TableCell className={`font-mono text-xs text-right font-semibold ${(t.net_pnl || 0) >= 0 ? "text-[#00e676]" : "text-[#ff1744]"}`}>
                  ${(t.net_pnl || 0).toFixed(2)}
                </TableCell>
                <TableCell className="font-mono text-xs text-right text-white">
                  {t.risk_reward ? `1:${t.risk_reward}` : "-"}
                </TableCell>
                <TableCell>
                  <Badge className={`text-xs ${
                    t.result === "Win" ? "bg-[#00e676]/10 text-[#00e676] border-[#00e676]/20" :
                    t.result === "Loss" ? "bg-[#ff1744]/10 text-[#ff1744] border-[#ff1744]/20" :
                    "bg-[#ffc400]/10 text-[#ffc400] border-[#ffc400]/20"
                  }`}>
                    {t.result}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" className="w-7 h-7 text-[#8b8b93] hover:text-[#ffc400]"
                    onClick={(e) => handleArchive(t.id, e)} title="Archive trade">
                    <Archive className="w-3.5 h-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-[#8b8b93]">Page {page} of {totalPages}</p>
          <div className="flex gap-1">
            <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage(p => p - 1)}
              className="w-8 h-8 border-[#27272f] text-[#8b8b93]">
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <Button variant="outline" size="icon" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}
              className="w-8 h-8 border-[#27272f] text-[#8b8b93]">
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
