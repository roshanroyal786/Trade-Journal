import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  LayoutDashboard, BookOpen, Calculator, Settings, LogOut, TrendingUp, ChevronLeft, ChevronRight
} from "lucide-react";
import { Button } from "../components/ui/button";
import { useState } from "react";

const navItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/journal", icon: BookOpen, label: "Trade Journal" },
  { to: "/compound-calculator", icon: Calculator, label: "Compound Calc" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      data-testid="sidebar"
      className={`flex flex-col bg-[#0d0d11] border-r border-[#27272f] transition-all duration-200 ${collapsed ? "w-16" : "w-56"} min-h-screen`}
    >
      <div className="flex items-center gap-2.5 p-4 border-b border-[#27272f]">
        <div className="w-8 h-8 bg-[#00e676] rounded-sm flex items-center justify-center flex-shrink-0">
          <TrendingUp className="w-4 h-4 text-black" />
        </div>
        {!collapsed && (
          <span className="text-lg font-heading font-bold tracking-tight text-white truncate">
            ForgeJournal
          </span>
        )}
      </div>

      <nav className="flex-1 py-3 px-2 space-y-0.5">
        {navItems.map(({ to, icon: Icon, label }) => {
          const active = location.pathname === to || (to === "/journal" && location.pathname.startsWith("/journal"));
          return (
            <NavLink
              key={to} to={to}
              data-testid={`nav-${label.toLowerCase().replace(/\s+/g, "-")}`}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm transition-colors duration-150
                ${active
                  ? "bg-[#00e676]/10 text-[#00e676] border border-[#00e676]/20"
                  : "text-[#8b8b93] hover:text-white hover:bg-[#1c1c22] border border-transparent"
                }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#27272f]">
        {!collapsed && user && (
          <div className="mb-3 px-2">
            <p className="text-xs text-white truncate font-medium">{user.name || user.email}</p>
            <p className="text-xs text-[#8b8b93] truncate">{user.email}</p>
          </div>
        )}
        <div className="flex items-center gap-1">
          <Button
            data-testid="logout-button"
            variant="ghost" size="sm"
            onClick={logout}
            className="flex-1 justify-start gap-2 text-[#8b8b93] hover:text-[#ff1744] hover:bg-[#ff1744]/10"
          >
            <LogOut className="w-4 h-4" />
            {!collapsed && "Logout"}
          </Button>
          <Button
            variant="ghost" size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className="text-[#8b8b93] hover:text-white w-8 h-8"
          >
            {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
          </Button>
        </div>
      </div>
    </aside>
  );
}
