import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { TrendingUp } from "lucide-react";

export default function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) { setError("Password must be at least 6 characters"); return; }
    setLoading(true);
    const res = await register(name, email, password);
    if (!res.success) setError(res.error);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0c] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage: "url(https://images.unsplash.com/photo-1763888450809-4125d93fa56b?w=1920&q=60)",
          backgroundSize: "cover", backgroundPosition: "center",
        }}
      />
      <div className="relative w-full max-w-md animate-fade-in">
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="w-10 h-10 bg-[#00e676] rounded-sm flex items-center justify-center">
            <TrendingUp className="w-6 h-6 text-black" />
          </div>
          <h1 className="text-3xl font-heading font-black tracking-tighter text-white">ForgeJournal</h1>
        </div>
        <div className="bg-[#121216] border border-[#27272f] rounded-sm p-8">
          <h2 className="text-xl font-heading font-semibold text-white mb-1">Create Account</h2>
          <p className="text-sm text-[#8b8b93] mb-6">Start journaling your trades</p>
          {error && (
            <div data-testid="register-error" className="mb-4 p-3 bg-[#ff1744]/10 border border-[#ff1744]/30 rounded-sm text-sm text-[#ff1744]">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Name</Label>
              <Input
                data-testid="register-name-input"
                id="name" value={name} onChange={(e) => setName(e.target.value)}
                className="mt-1.5 bg-[#0a0a0c] border-[#27272f] text-white focus:ring-[#00e676]"
                placeholder="Your name" required
              />
            </div>
            <div>
              <Label htmlFor="email" className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Email</Label>
              <Input
                data-testid="register-email-input"
                id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 bg-[#0a0a0c] border-[#27272f] text-white focus:ring-[#00e676]"
                placeholder="trader@example.com" required
              />
            </div>
            <div>
              <Label htmlFor="password" className="text-xs tracking-[0.15em] uppercase text-[#8b8b93]">Password</Label>
              <Input
                data-testid="register-password-input"
                id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 bg-[#0a0a0c] border-[#27272f] text-white focus:ring-[#00e676]"
                placeholder="Min 6 characters" required
              />
            </div>
            <Button
              data-testid="register-submit-button"
              type="submit" disabled={loading}
              className="w-full bg-[#00e676] text-black font-semibold hover:bg-[#00c853] transition-colors duration-150"
            >
              {loading ? "Creating account..." : "Create Account"}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-[#8b8b93]">
            Already have an account?{" "}
            <Link to="/login" className="text-[#00b0ff] hover:text-[#00e676] transition-colors" data-testid="login-link">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
