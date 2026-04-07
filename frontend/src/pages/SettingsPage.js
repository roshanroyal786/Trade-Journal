import { useState, useEffect } from "react";
import API from "../lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Button } from "../components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Badge } from "../components/ui/badge";
import { Separator } from "../components/ui/separator";
import { toast } from "sonner";
import { Settings, Save, Plus, X } from "lucide-react";

const ACCOUNT_TYPES = ["Live", "Demo", "Prop Firm"];
const CURRENCIES = ["USD", "EUR", "GBP", "AUD", "CAD", "CHF", "JPY"];
const LEVERAGES = ["1:1", "1:10", "1:30", "1:50", "1:100", "1:200", "1:500"];
const TIMEZONES = [
  "UTC", "US/Eastern", "US/Central", "US/Pacific", "Europe/London",
  "Europe/Berlin", "Europe/Paris", "Asia/Tokyo", "Asia/Shanghai",
  "Asia/Singapore", "Asia/Dubai", "Australia/Sydney"
];

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newInstrument, setNewInstrument] = useState("");
  const [newTag, setNewTag] = useState("");

  useEffect(() => {
    API.get("/settings").then(r => setSettings(r.data)).catch(() => toast.error("Failed to load settings"))
      .finally(() => setLoading(false));
  }, []);

  const set = (key, value) => setSettings(s => ({ ...s, [key]: value }));

  const addInstrument = () => {
    if (newInstrument.trim() && !settings.preferred_instruments.includes(newInstrument.trim())) {
      set("preferred_instruments", [...settings.preferred_instruments, newInstrument.trim()]);
      setNewInstrument("");
    }
  };

  const removeInstrument = (inst) => {
    set("preferred_instruments", settings.preferred_instruments.filter(i => i !== inst));
  };

  const addTag = () => {
    if (newTag.trim() && !settings.custom_strategy_tags.includes(newTag.trim())) {
      set("custom_strategy_tags", [...settings.custom_strategy_tags, newTag.trim()]);
      setNewTag("");
    }
  };

  const removeTag = (tag) => {
    set("custom_strategy_tags", settings.custom_strategy_tags.filter(t => t !== tag));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await API.put("/settings", settings);
      toast.success("Settings saved");
    } catch { toast.error("Failed to save settings"); }
    setSaving(false);
  };

  if (loading || !settings) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-2 border-[#00e676] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div data-testid="settings-page" className="p-6 max-w-3xl animate-fade-in space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-heading font-bold text-white tracking-tight flex items-center gap-3">
          <Settings className="w-7 h-7 text-[#8b8b93]" />
          Settings
        </h1>
        <p className="text-sm text-[#8b8b93] mt-0.5">Configure your trading account</p>
      </div>

      {/* Account Info */}
      <Card className="bg-[#121216] border-[#27272f] rounded-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-heading tracking-[0.1em] uppercase text-[#8b8b93]">Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Starting Capital ($)</Label>
              <Input data-testid="settings-capital" type="number" value={settings.starting_capital}
                onChange={e => set("starting_capital", parseFloat(e.target.value) || 0)}
                className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Current Balance ($)</Label>
              <Input type="number" value={settings.current_balance}
                onChange={e => set("current_balance", parseFloat(e.target.value) || 0)}
                className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Broker Name</Label>
              <Input data-testid="settings-broker" value={settings.broker_name}
                onChange={e => set("broker_name", e.target.value)}
                className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white" placeholder="e.g., IC Markets" />
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Account Type</Label>
              <Select value={settings.account_type} onValueChange={v => set("account_type", v)}>
                <SelectTrigger className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-[#121216] border-[#27272f]">
                  {ACCOUNT_TYPES.map(t => <SelectItem key={t} value={t} className="text-white">{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Account Currency</Label>
              <Select value={settings.account_currency} onValueChange={v => set("account_currency", v)}>
                <SelectTrigger className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-[#121216] border-[#27272f]">
                  {CURRENCIES.map(c => <SelectItem key={c} value={c} className="text-white">{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Leverage</Label>
              <Select value={settings.leverage} onValueChange={v => set("leverage", v)}>
                <SelectTrigger className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-[#121216] border-[#27272f]">
                  {LEVERAGES.map(l => <SelectItem key={l} value={l} className="text-white">{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Risk Settings */}
      <Card className="bg-[#121216] border-[#27272f] rounded-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-heading tracking-[0.1em] uppercase text-[#8b8b93]">Risk & Alerts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Default Risk % Per Trade</Label>
              <Input type="number" step="0.1" value={settings.default_risk_percent}
                onChange={e => set("default_risk_percent", parseFloat(e.target.value) || 0)}
                className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
            </div>
            <div>
              <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Overtrading Threshold (max trades/day)</Label>
              <Input data-testid="settings-overtrading" type="number" value={settings.overtrading_threshold}
                onChange={e => set("overtrading_threshold", parseInt(e.target.value) || 0)}
                className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white font-mono" />
            </div>
          </div>
          <div>
            <Label className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Timezone</Label>
            <Select value={settings.timezone} onValueChange={v => set("timezone", v)}>
              <SelectTrigger className="mt-1 bg-[#0a0a0c] border-[#27272f] text-white w-64"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-[#121216] border-[#27272f]">
                {TIMEZONES.map(tz => <SelectItem key={tz} value={tz} className="text-white">{tz}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Preferred Instruments */}
      <Card className="bg-[#121216] border-[#27272f] rounded-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-heading tracking-[0.1em] uppercase text-[#8b8b93]">Preferred Instruments</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-3">
            {(settings.preferred_instruments || []).map(inst => (
              <Badge key={inst} variant="outline" className="text-xs text-white border-[#27272f] gap-1 pr-1">
                {inst}
                <button onClick={() => removeInstrument(inst)} className="text-[#8b8b93] hover:text-[#ff1744] ml-1">
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-2">
            <Input placeholder="Add instrument (e.g. EUR/CHF)" value={newInstrument}
              onChange={e => setNewInstrument(e.target.value)}
              className="bg-[#0a0a0c] border-[#27272f] text-white text-sm flex-1"
              onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addInstrument())} />
            <Button size="sm" variant="outline" onClick={addInstrument} className="border-[#27272f] text-[#8b8b93] gap-1">
              <Plus className="w-3 h-3" /> Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Strategy Tags */}
      <Card className="bg-[#121216] border-[#27272f] rounded-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-heading tracking-[0.1em] uppercase text-[#8b8b93]">Custom Strategy Tags</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2 mb-3">
            {(settings.custom_strategy_tags || []).map(tag => (
              <Badge key={tag} variant="outline" className="text-xs text-[#00b0ff] border-[#00b0ff]/30 gap-1 pr-1">
                {tag}
                <button onClick={() => removeTag(tag)} className="text-[#8b8b93] hover:text-[#ff1744] ml-1">
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
          <div className="flex gap-2">
            <Input placeholder="Add strategy tag" value={newTag}
              onChange={e => setNewTag(e.target.value)}
              className="bg-[#0a0a0c] border-[#27272f] text-white text-sm flex-1"
              onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag())} />
            <Button size="sm" variant="outline" onClick={addTag} className="border-[#27272f] text-[#8b8b93] gap-1">
              <Plus className="w-3 h-3" /> Add
            </Button>
          </div>
        </CardContent>
      </Card>

      <Separator className="bg-[#27272f]" />

      <Button
        data-testid="save-settings-button"
        onClick={handleSave} disabled={saving}
        className="bg-[#00e676] text-black font-semibold hover:bg-[#00c853] gap-2 px-6"
      >
        <Save className="w-4 h-4" />
        {saving ? "Saving..." : "Save Settings"}
      </Button>
    </div>
  );
}
