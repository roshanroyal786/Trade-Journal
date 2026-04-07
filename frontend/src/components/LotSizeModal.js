import { useState, useEffect, useMemo } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "../components/ui/sheet";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Calculator, AlertTriangle } from "lucide-react";
import API from "../lib/api";

const INSTRUMENTS = [
  "EUR/USD","GBP/USD","AUD/USD","NZD/USD","USD/CHF","USD/CAD","EUR/GBP",
  "USD/JPY","EUR/JPY","GBP/JPY","XAU/USD","NQ","ES","CL","BTC/USD","ETH/USD"
];

export default function LotSizeModal() {
  const [open, setOpen] = useState(false);
  const [pipValues, setPipValues] = useState({});
  const [balance, setBalance] = useState("10000");
  const [riskPct, setRiskPct] = useState("1");
  const [slPips, setSlPips] = useState("30");
  const [instrument, setInstrument] = useState("EUR/USD");
  const [tpPips, setTpPips] = useState("");
  const [customPipValue, setCustomPipValue] = useState("");

  useEffect(() => {
    API.get("/pip-values").then(r => setPipValues(r.data)).catch(() => {});
  }, []);

  const calc = useMemo(() => {
    const bal = parseFloat(balance) || 0;
    const risk = parseFloat(riskPct) || 0;
    const sl = parseFloat(slPips) || 0;
    const tp = parseFloat(tpPips) || 0;
    const dollarRisk = bal * (risk / 100);
    const pv = parseFloat(customPipValue) || pipValues[instrument]?.pip_value || 10;

    if (!sl || !pv) return { lots: 0, mini: 0, micro: 0, dollarRisk, dollarReward: 0, rr: 0, highRisk: false, belowMin: false };

    const lots = Math.floor((dollarRisk / (sl * pv)) * 100) / 100;
    const mini = Math.floor(lots * 10 * 100) / 100;
    const micro = Math.floor(lots * 100 * 100) / 100;
    const dollarReward = tp ? tp * pv * lots : 0;
    const rr = tp && sl ? (tp / sl) : 0;
    const highRisk = risk > 5;
    const belowMin = lots < 0.01 && lots > 0;

    return { lots, mini, micro, dollarRisk: Math.round(dollarRisk * 100) / 100, dollarReward: Math.round(dollarReward * 100) / 100, rr: Math.round(rr * 100) / 100, highRisk, belowMin };
  }, [balance, riskPct, slPips, instrument, tpPips, customPipValue, pipValues]);

  // Listen for global shortcut
  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener("open-lot-calculator", handler);
    return () => window.removeEventListener("open-lot-calculator", handler);
  }, []);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          data-testid="lot-size-calc-trigger"
          className="fixed bottom-6 left-64 z-[9999] bg-[#00e676] text-black hover:bg-[#00c853] shadow-lg shadow-[#00e676]/20 rounded-sm px-4 py-3 font-semibold gap-2"
        >
          <Calculator className="w-4 h-4" /> Lot Size
        </Button>
      </SheetTrigger>
      <SheetContent className="bg-[#121216] border-l border-[#27272f] w-[380px] sm:w-[420px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="text-white font-heading text-lg">Lot Size Calculator</SheetTitle>
        </SheetHeader>
        <div className="mt-6 space-y-4">
          <div>
            <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Account Balance ($)</Label>
            <Input data-testid="calc-balance" value={balance} onChange={e => setBalance(e.target.value)}
              className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" type="number" />
          </div>
          <div>
            <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Risk %</Label>
            <Input data-testid="calc-risk-pct" value={riskPct} onChange={e => setRiskPct(e.target.value)}
              className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" type="number" step="0.1" />
          </div>
          <div>
            <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Instrument</Label>
            <Select value={instrument} onValueChange={setInstrument}>
              <SelectTrigger data-testid="calc-instrument" className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-[#121216] border-[#27272f]">
                {INSTRUMENTS.map(i => <SelectItem key={i} value={i} className="text-white">{i}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Stop Loss (Pips/Points)</Label>
            <Input data-testid="calc-sl-pips" value={slPips} onChange={e => setSlPips(e.target.value)}
              className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" type="number" />
          </div>
          <div>
            <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Take Profit (Pips) - optional</Label>
            <Input data-testid="calc-tp-pips" value={tpPips} onChange={e => setTpPips(e.target.value)}
              className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" type="number" placeholder="Optional" />
          </div>
          <div>
            <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Custom Pip Value (override)</Label>
            <Input value={customPipValue} onChange={e => setCustomPipValue(e.target.value)}
              className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" type="number" placeholder={`Default: ${pipValues[instrument]?.pip_value || 10}`} />
          </div>

          <div className="border-t border-[#27272f] pt-4 space-y-3">
            <h3 className="text-xs tracking-[0.15em] uppercase text-[#8b8b93] font-bold">Results</h3>
            <div className="grid grid-cols-2 gap-3">
              <ResultCard label="Dollar Risk" value={`$${calc.dollarRisk}`} />
              <ResultCard label="Standard Lots" value={calc.lots.toFixed(2)} accent />
              <ResultCard label="Mini Lots" value={calc.mini.toFixed(2)} />
              <ResultCard label="Micro Lots" value={calc.micro.toFixed(2)} />
              {calc.dollarReward > 0 && <ResultCard label="Dollar Reward" value={`$${calc.dollarReward}`} />}
              {calc.rr > 0 && <ResultCard label="R:R Ratio" value={`1:${calc.rr}`} />}
            </div>
            {calc.highRisk && (
              <div data-testid="high-risk-warning" className="flex items-center gap-2 p-3 bg-[#ff1744]/10 border border-[#ff1744]/30 rounded-sm text-sm text-[#ff1744]">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                High Risk: This trade risks more than 5% of your account.
              </div>
            )}
            {calc.belowMin && (
              <div className="flex items-center gap-2 p-3 bg-[#ffc400]/10 border border-[#ffc400]/30 rounded-sm text-sm text-[#ffc400]">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                Lot size below minimum (0.01). Consider reducing SL or accepting higher risk %.
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ResultCard({ label, value, accent }) {
  return (
    <div className="bg-[#0a0a0c] border border-[#27272f] rounded-sm p-3">
      <p className="text-xs text-[#8b8b93] mb-1">{label}</p>
      <p className={`font-mono text-lg font-semibold ${accent ? "text-[#00e676]" : "text-white"}`}>{value}</p>
    </div>
  );
}
