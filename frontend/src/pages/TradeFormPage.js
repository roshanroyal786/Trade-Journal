import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import API from "../lib/api";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../components/ui/accordion";
import { Badge } from "../components/ui/badge";
import { Checkbox } from "../components/ui/checkbox";
import { Slider } from "../components/ui/slider";
import { toast } from "sonner";
import { Save, ArrowLeft, Upload, X, Image as ImageIcon } from "lucide-react";

const SESSIONS = ["London", "New York", "Asian", "Sydney", "Overlap"];
const ASSET_CLASSES = ["Forex", "Futures", "Indices", "Commodities", "Crypto"];
const DIRECTIONS = ["Long", "Short"];
const TRADE_TYPES = ["Scalp", "Day Trade", "Swing", "Position"];
const SETUP_TYPES = ["Trend Continuation", "Counter-Trend", "Range Break", "News Play", "Breakout", "Pullback"];
const TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1", "W1"];
const RESULTS = ["Win", "Loss", "Break Even"];
const FOLLOWED_PLAN = ["Yes", "No", "Partially"];
const PRE_EMOTIONS = ["Confident", "Calm", "Anxious", "Excited", "Fearful", "Impatient", "Revenge-Seeking", "Uncertain", "Neutral", "Focused"];
const POST_EMOTIONS = ["Satisfied", "Relieved", "Disappointed", "Frustrated", "Overconfident", "Regretful", "Calm", "Motivated", "Detached", "Angry"];
const PHYSICAL_STATES = ["Well-rested", "Tired", "Stressed", "Sick", "Distracted", "Focused", "Caffeinated"];
const MISTAKES = ["Overtraded", "Moved SL", "Entered early", "FOMO", "Revenge trade", "Ignored news", "Sized too large", "No clear setup", "None"];
const SCREENSHOT_LABELS = ["Pre-entry chart", "Entry confirmation", "Exit", "Post-trade review", "Higher timeframe", "Custom"];
const INSTRUMENTS = [
  "EUR/USD","GBP/USD","AUD/USD","NZD/USD","USD/CHF","USD/CAD","EUR/GBP","EUR/AUD","GBP/AUD",
  "USD/JPY","EUR/JPY","GBP/JPY","AUD/JPY","CAD/JPY","CHF/JPY",
  "XAU/USD","XAG/USD","NQ","ES","CL","GC","BTC/USD","ETH/USD"
];

const defaultForm = {
  date_entry: "", date_exit: "", session: "", instrument: "", asset_class: "Forex",
  direction: "Long", lot_size: "", entry_price: "", stop_loss: "", take_profits: [""],
  exit_price: "", commission: "", trade_type: "", strategy_tags: [], setup_type: "",
  timeframe: "", result: "", quality_rating: 5, followed_plan: "",
  pre_emotion: "", post_emotion: "", physical_state: "", mindset_score: 5, mistakes: [],
  pre_trade_notes: "", in_trade_notes: "", post_trade_notes: "",
};

export default function TradeFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;
  const [form, setForm] = useState({ ...defaultForm });
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [screenshots, setScreenshots] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [customTag, setCustomTag] = useState("");
  const draftTimer = useRef(null);

  // Load settings and trade data
  useEffect(() => {
    API.get("/settings").then(r => setSettings(r.data)).catch(() => {});
    if (isEdit) {
      setLoading(true);
      API.get(`/trades/${id}`).then(r => {
        const t = r.data;
        setForm({
          ...defaultForm, ...t,
          take_profits: t.take_profits?.length ? t.take_profits : [""],
        });
        setScreenshots(t.screenshots || []);
      }).catch(() => toast.error("Failed to load trade")).finally(() => setLoading(false));
    } else {
      // Restore draft from localStorage
      const draft = localStorage.getItem("trade_draft");
      if (draft) {
        try { setForm(JSON.parse(draft)); } catch {}
      }
    }
  }, [id, isEdit]);

  // Auto-save draft every 30s for new trades
  useEffect(() => {
    if (isEdit) return;
    draftTimer.current = setInterval(() => {
      localStorage.setItem("trade_draft", JSON.stringify(form));
    }, 30000);
    return () => clearInterval(draftTimer.current);
  }, [form, isEdit]);

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const handleMistakeToggle = (mistake) => {
    setForm(f => ({
      ...f,
      mistakes: f.mistakes.includes(mistake) ? f.mistakes.filter(m => m !== mistake) : [...f.mistakes, mistake]
    }));
  };

  const handleTagToggle = (tag) => {
    setForm(f => ({
      ...f,
      strategy_tags: f.strategy_tags.includes(tag) ? f.strategy_tags.filter(t => t !== tag) : [...f.strategy_tags, tag]
    }));
  };

  const addCustomTag = () => {
    if (customTag.trim() && !form.strategy_tags.includes(customTag.trim())) {
      set("strategy_tags", [...form.strategy_tags, customTag.trim()]);
      setCustomTag("");
    }
  };

  const handleScreenshotUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length || !isEdit) return;
    if (screenshots.length + files.length > 6) {
      toast.error("Maximum 6 screenshots per trade");
      return;
    }
    setUploading(true);
    for (const file of files) {
      try {
        const formData = new FormData();
        formData.append("file", file);
        const { data } = await API.post(
          `/trades/${id}/screenshots?label=Custom&annotation=`,
          formData, { headers: { "Content-Type": "multipart/form-data" } }
        );
        setScreenshots(prev => [...prev, data]);
        toast.success(`Uploaded ${file.name}`);
      } catch { toast.error(`Failed to upload ${file.name}`); }
    }
    setUploading(false);
  };

  const handleSubmit = async () => {
    // Validation
    if (!form.instrument) { toast.error("Instrument is required"); return; }
    if (!form.direction) { toast.error("Direction is required"); return; }
    if (!form.entry_price) { toast.error("Entry price is required"); return; }
    if (!form.exit_price) { toast.error("Exit price is required"); return; }
    if (!form.date_entry) { toast.error("Entry date is required"); return; }
    if (!form.date_exit) { toast.error("Exit date is required"); return; }
    if (!form.stop_loss) { toast.error("Stop loss is required"); return; }
    if (!form.session) { toast.error("Session is required"); return; }
    if (!form.lot_size) { toast.error("Lot size is required"); return; }
    if (!form.asset_class) { toast.error("Asset class is required"); return; }
    if (!form.pre_emotion) { toast.error("Pre-trade emotion is required"); return; }

    const payload = {
      ...form,
      take_profits: form.take_profits.filter(tp => tp !== "" && tp !== null),
    };

    setSaving(true);
    try {
      if (isEdit) {
        await API.put(`/trades/${id}`, payload);
        toast.success("Trade updated");
      } else {
        await API.post("/trades", payload);
        localStorage.removeItem("trade_draft");
        toast.success("Trade saved");
      }
      navigate("/journal");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to save trade");
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-2 border-[#00e676] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const availableTags = settings?.custom_strategy_tags || ["SMC Break of Structure", "VWAP Reclaim", "Supply/Demand", "ICT Silver Bullet"];

  return (
    <div data-testid="trade-form-page" className="p-6 max-w-4xl animate-fade-in">
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" onClick={() => navigate("/journal")} className="text-[#8b8b93] hover:text-white">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-heading font-bold text-white">{isEdit ? "Edit Trade" : "Log New Trade"}</h1>
          <p className="text-sm text-[#8b8b93]">{isEdit ? "Update trade details" : "Fill in your trade details below"}</p>
        </div>
      </div>

      <Accordion type="multiple" defaultValue={["trade-details", "position", "classification", "psychology", "notes"]} className="space-y-2">
        {/* Trade Details */}
        <AccordionItem value="trade-details" className="border border-[#27272f] rounded-sm bg-[#121216]">
          <AccordionTrigger className="px-4 py-3 text-sm font-heading font-semibold text-white hover:no-underline">
            Trade Details
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Entry Date & Time" required>
                <Input data-testid="field-date-entry" type="datetime-local" value={form.date_entry}
                  onChange={e => set("date_entry", e.target.value)}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
              </Field>
              <Field label="Exit Date & Time" required>
                <Input data-testid="field-date-exit" type="datetime-local" value={form.date_exit}
                  onChange={e => set("date_exit", e.target.value)}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
              </Field>
              <Field label="Session" required>
                <Select value={form.session} onValueChange={v => set("session", v)}>
                  <SelectTrigger data-testid="field-session" className="bg-[#0a0a0c] border-[#27272f] text-white">
                    <SelectValue placeholder="Select session" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {SESSIONS.map(s => <SelectItem key={s} value={s} className="text-white">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Instrument" required>
                <Select value={form.instrument} onValueChange={v => set("instrument", v)}>
                  <SelectTrigger data-testid="field-instrument" className="bg-[#0a0a0c] border-[#27272f] text-white">
                    <SelectValue placeholder="Select pair" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {INSTRUMENTS.map(i => <SelectItem key={i} value={i} className="text-white">{i}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Asset Class" required>
                <Select value={form.asset_class} onValueChange={v => set("asset_class", v)}>
                  <SelectTrigger data-testid="field-asset-class" className="bg-[#0a0a0c] border-[#27272f] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {ASSET_CLASSES.map(a => <SelectItem key={a} value={a} className="text-white">{a}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Direction" required>
                <Select value={form.direction} onValueChange={v => set("direction", v)}>
                  <SelectTrigger data-testid="field-direction" className="bg-[#0a0a0c] border-[#27272f] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {DIRECTIONS.map(d => <SelectItem key={d} value={d} className="text-white">{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Position & P&L */}
        <AccordionItem value="position" className="border border-[#27272f] rounded-sm bg-[#121216]">
          <AccordionTrigger className="px-4 py-3 text-sm font-heading font-semibold text-white hover:no-underline">
            Position & P&L
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Field label="Lot Size" required>
                <Input data-testid="field-lot-size" type="number" step="0.01" value={form.lot_size}
                  onChange={e => set("lot_size", e.target.value)}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" placeholder="0.10" />
              </Field>
              <Field label="Entry Price" required>
                <Input data-testid="field-entry-price" type="number" step="any" value={form.entry_price}
                  onChange={e => set("entry_price", e.target.value)}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
              </Field>
              <Field label="Stop Loss" required>
                <Input data-testid="field-stop-loss" type="number" step="any" value={form.stop_loss}
                  onChange={e => set("stop_loss", e.target.value)}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
              </Field>
              <Field label="Exit Price" required>
                <Input data-testid="field-exit-price" type="number" step="any" value={form.exit_price}
                  onChange={e => set("exit_price", e.target.value)}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
              </Field>
              <Field label="TP1">
                <Input type="number" step="any" value={form.take_profits[0] || ""}
                  onChange={e => { const tps = [...form.take_profits]; tps[0] = e.target.value; set("take_profits", tps); }}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
              </Field>
              <Field label="TP2">
                <Input type="number" step="any" value={form.take_profits[1] || ""}
                  onChange={e => { const tps = [...form.take_profits]; tps[1] = e.target.value; set("take_profits", tps); }}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
              </Field>
              <Field label="TP3">
                <Input type="number" step="any" value={form.take_profits[2] || ""}
                  onChange={e => { const tps = [...form.take_profits]; tps[2] = e.target.value; set("take_profits", tps); }}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
              </Field>
              <Field label="Commission">
                <Input type="number" step="0.01" value={form.commission}
                  onChange={e => set("commission", e.target.value)}
                  className="bg-[#0a0a0c] border-[#27272f] text-white font-mono" placeholder="0.00" />
              </Field>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Classification */}
        <AccordionItem value="classification" className="border border-[#27272f] rounded-sm bg-[#121216]">
          <AccordionTrigger className="px-4 py-3 text-sm font-heading font-semibold text-white hover:no-underline">
            Classification
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Field label="Trade Type">
                <Select value={form.trade_type} onValueChange={v => set("trade_type", v)}>
                  <SelectTrigger className="bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {TRADE_TYPES.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Setup Type">
                <Select value={form.setup_type} onValueChange={v => set("setup_type", v)}>
                  <SelectTrigger className="bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {SETUP_TYPES.map(s => <SelectItem key={s} value={s} className="text-white">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Timeframe">
                <Select value={form.timeframe} onValueChange={v => set("timeframe", v)}>
                  <SelectTrigger className="bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {TIMEFRAMES.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Result" required>
                <Select value={form.result} onValueChange={v => set("result", v)}>
                  <SelectTrigger data-testid="field-result" className="bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {RESULTS.map(r => <SelectItem key={r} value={r} className="text-white">{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="mt-4">
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93] block mb-2">Strategy Tags</Label>
              <div className="flex flex-wrap gap-2 mb-2">
                {availableTags.map(tag => (
                  <Badge key={tag} variant="outline"
                    className={`cursor-pointer text-xs transition-colors ${
                      form.strategy_tags.includes(tag)
                        ? "bg-[#00b0ff]/10 text-[#00b0ff] border-[#00b0ff]/40"
                        : "text-[#8b8b93] border-[#27272f] hover:text-white"
                    }`}
                    onClick={() => handleTagToggle(tag)}>
                    {tag}
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input placeholder="Custom tag" value={customTag} onChange={e => setCustomTag(e.target.value)}
                  className="bg-[#0a0a0c] border-[#27272f] text-white text-xs flex-1" onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addCustomTag())} />
                <Button size="sm" variant="outline" onClick={addCustomTag} className="border-[#27272f] text-[#8b8b93]">Add</Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-4">
              <Field label="Quality Rating (1-10)">
                <div className="flex items-center gap-3">
                  <Slider value={[form.quality_rating]} onValueChange={v => set("quality_rating", v[0])}
                    min={1} max={10} step={1} className="flex-1" />
                  <span className="font-mono text-sm text-white w-6 text-right">{form.quality_rating}</span>
                </div>
              </Field>
              <Field label="Followed Plan">
                <Select value={form.followed_plan} onValueChange={v => set("followed_plan", v)}>
                  <SelectTrigger className="bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {FOLLOWED_PLAN.map(f => <SelectItem key={f} value={f} className="text-white">{f}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Psychology */}
        <AccordionItem value="psychology" className="border border-[#27272f] rounded-sm bg-[#121216]">
          <AccordionTrigger className="px-4 py-3 text-sm font-heading font-semibold text-white hover:no-underline">
            Psychology & Emotions
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Pre-Trade Emotion" required>
                <Select value={form.pre_emotion} onValueChange={v => set("pre_emotion", v)}>
                  <SelectTrigger data-testid="field-pre-emotion" className="bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue placeholder="How did you feel before?" /></SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {PRE_EMOTIONS.map(e => <SelectItem key={e} value={e} className="text-white">{e}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Post-Trade Emotion">
                <Select value={form.post_emotion} onValueChange={v => set("post_emotion", v)}>
                  <SelectTrigger className="bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue placeholder="How do you feel after?" /></SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {POST_EMOTIONS.map(e => <SelectItem key={e} value={e} className="text-white">{e}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Physical State">
                <Select value={form.physical_state} onValueChange={v => set("physical_state", v)}>
                  <SelectTrigger className="bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue placeholder="Your physical state" /></SelectTrigger>
                  <SelectContent className="bg-[#121216] border-[#27272f]">
                    {PHYSICAL_STATES.map(s => <SelectItem key={s} value={s} className="text-white">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Mindset Score (1-10)">
                <div className="flex items-center gap-3">
                  <Slider value={[form.mindset_score]} onValueChange={v => set("mindset_score", v[0])}
                    min={1} max={10} step={1} className="flex-1" />
                  <span className="font-mono text-sm text-white w-6 text-right">{form.mindset_score}</span>
                </div>
              </Field>
            </div>
            <div className="mt-4">
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93] block mb-2">Mistakes Made</Label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {MISTAKES.map(m => (
                  <label key={m} className="flex items-center gap-2 text-sm text-[#8b8b93] hover:text-white cursor-pointer transition-colors">
                    <Checkbox checked={form.mistakes.includes(m)} onCheckedChange={() => handleMistakeToggle(m)}
                      className="border-[#27272f] data-[state=checked]:bg-[#ff1744] data-[state=checked]:border-[#ff1744]" />
                    {m}
                  </label>
                ))}
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Notes */}
        <AccordionItem value="notes" className="border border-[#27272f] rounded-sm bg-[#121216]">
          <AccordionTrigger className="px-4 py-3 text-sm font-heading font-semibold text-white hover:no-underline">
            Notes & Screenshots
          </AccordionTrigger>
          <AccordionContent className="px-4 pb-4 space-y-4">
            <Field label="Pre-Trade Reasoning">
              <Textarea data-testid="field-pre-notes" value={form.pre_trade_notes}
                onChange={e => set("pre_trade_notes", e.target.value)}
                className="bg-[#0a0a0c] border-[#27272f] text-white min-h-[80px]"
                placeholder="Why did you take this trade? What did you see in the market?" />
            </Field>
            <Field label="In-Trade Notes">
              <Textarea value={form.in_trade_notes}
                onChange={e => set("in_trade_notes", e.target.value)}
                className="bg-[#0a0a0c] border-[#27272f] text-white min-h-[80px]"
                placeholder="Did anything change mid-trade? Did you move SL, add to position?" />
            </Field>
            <Field label="Post-Trade Review">
              <Textarea value={form.post_trade_notes}
                onChange={e => set("post_trade_notes", e.target.value)}
                className="bg-[#0a0a0c] border-[#27272f] text-white min-h-[80px]"
                placeholder="What did you learn from this trade? What would you do differently?" />
            </Field>

            {/* Screenshots - only for saved trades */}
            {isEdit && (
              <div>
                <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93] block mb-2">
                  Screenshots ({screenshots.length}/6)
                </Label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-3">
                  {screenshots.map((ss) => (
                    <div key={ss.id} className="bg-[#0a0a0c] border border-[#27272f] rounded-sm p-2 relative group">
                      <div className="aspect-video bg-[#1c1c22] rounded-sm flex items-center justify-center">
                        <ImageIcon className="w-8 h-8 text-[#27272f]" />
                      </div>
                      <p className="text-xs text-[#8b8b93] mt-1 truncate">{ss.original_filename}</p>
                      <Badge variant="outline" className="text-xs mt-1 border-[#27272f] text-[#8b8b93]">{ss.label}</Badge>
                    </div>
                  ))}
                </div>
                {screenshots.length < 6 && (
                  <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-[#27272f] rounded-sm cursor-pointer hover:border-[#00e676]/30 transition-colors">
                    <Upload className="w-4 h-4 text-[#8b8b93]" />
                    <span className="text-sm text-[#8b8b93]">{uploading ? "Uploading..." : "Upload screenshots (PNG, JPG, WEBP)"}</span>
                    <input type="file" className="hidden" accept="image/png,image/jpeg,image/webp" multiple
                      onChange={handleScreenshotUpload} disabled={uploading} />
                  </label>
                )}
              </div>
            )}
            {!isEdit && (
              <p className="text-xs text-[#8b8b93]">Save the trade first to upload screenshots.</p>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {/* Submit */}
      <div className="mt-6 flex gap-3">
        <Button
          data-testid="save-trade-button"
          onClick={handleSubmit} disabled={saving}
          className="bg-[#00e676] text-black font-semibold hover:bg-[#00c853] gap-2 px-6"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : isEdit ? "Update Trade" : "Save Trade"}
        </Button>
        <Button variant="outline" onClick={() => navigate("/journal")}
          className="border-[#27272f] text-[#8b8b93] hover:text-white">
          Cancel
        </Button>
      </div>
    </div>
  );
}

function Field({ label, required, children }) {
  return (
    <div>
      <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93] mb-1 block">
        {label}{required && <span className="text-[#ff1744] ml-0.5">*</span>}
      </Label>
      {children}
    </div>
  );
}
