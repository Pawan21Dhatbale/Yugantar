import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Award,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  ChevronRight,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  Sparkles,
  UserCircle,
  X,
} from "lucide-react";
import ApiStatus from "../components/ApiStatus";
import { useAuth } from "../context/AuthContext";

const nav = [
  { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/student/esco", label: "Skill Gap Analysis", icon: Sparkles },
  { to: "/student/skills", label: "Skill Verification", icon: ShieldCheck },
  { to: "/student/roles", label: "Industry Intelligence", icon: Compass },
  { to: "/student/roadmap", label: "Learning Roadmap", icon: BookOpen },
  { to: "/student/assessments", label: "Assessments", icon: Award },
  { to: "/student/profile", label: "Student Profile", icon: UserCircle },
];

const ROUTE_TITLES: Record<string, string> = {
  "/student": "Dashboard",
  "/student/esco": "Skill Gap Analysis",
  "/student/skills": "Skill Verification",
  "/student/roles": "Industry Intelligence",
  "/student/roadmap": "Learning Roadmap",
  "/student/assessments": "Assessments",
  "/student/profile": "Student Profile",
};

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || "S").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export default function StudentLayout() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showNotif, setShowNotif] = useState(false);

  const pageTitle = ROUTE_TITLES[location.pathname] ?? "Student Workspace";

  async function handleSignOut() {
    await signOut();
    navigate("/login/student", { replace: true });
  }

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#F4F2EE]">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-[#E7E5E4] px-4">
        <Link to="/student" className="flex items-center gap-3 overflow-hidden">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#15803D] text-white">
            <BriefcaseBusiness size={18} strokeWidth={2.4} />
          </div>
          {!collapsed || isMobile ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#1C1917]">DnyanSetu AI</p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-widest text-[#15803D]">
                Student Portal
              </p>
            </div>
          ) : null}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[#57534E] hover:bg-white hover:text-[#1C1917]"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden rounded-lg p-1.5 text-[#57534E] transition hover:bg-white hover:text-[#1C1917] md:block"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {nav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileOpen(false)}
            title={collapsed && !isMobile ? label : undefined}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? "border border-[#15803D]/40 bg-[#F0FDF4] text-[#1C1917]"
                  : "border border-transparent text-[#57534E] hover:bg-white hover:text-[#1C1917]"
              } ${collapsed && !isMobile ? "justify-center px-2" : ""}`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  size={18}
                  className={isActive ? "shrink-0 text-[#15803D]" : "shrink-0 text-[#57534E] group-hover:text-[#1C1917]"}
                />
                {!collapsed || isMobile ? <span className="truncate">{label}</span> : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom Footer */}
      <div className="border-t border-[#E7E5E4] p-3">
        {!collapsed || isMobile ? (
          <div className="mb-3 rounded-xl border border-[#E7E5E4] bg-white p-3">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#15803D]">
              Real-Data Mode
            </p>
            <p className="mt-1 text-[11px] leading-4 text-[#57534E]">
              Live Supabase &amp; ESCO v1.2.1 data. No fabricated scores.
            </p>
          </div>
        ) : null}

        <button
          type="button"
          onClick={handleSignOut}
          title="Sign out"
          className={`flex w-full items-center justify-center gap-2 rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-xs font-semibold text-[#1C1917] transition hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#B91C1C] ${
            collapsed && !isMobile ? "px-2" : ""
          }`}
        >
          <LogOut size={15} />
          {!collapsed || isMobile ? <span>Sign out</span> : null}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF9F6] text-[#1C1917]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E7E5E4] transition-all duration-200 md:sticky md:top-0 md:block md:h-screen ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[#E7E5E4]">
            {sidebarContent(true)}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#E7E5E4] bg-[#FAF9F6]/90 px-4 backdrop-blur-md md:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-2 text-[#57534E] hover:text-[#1C1917] md:hidden"
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#78716C]">
                <span>Student</span>
                <ChevronRight size={12} />
                <span className="truncate text-[#57534E]">{pageTitle}</span>
              </div>
              <p className="truncate text-sm font-semibold text-[#1C1917]">{pageTitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/student/esco"
              className="hidden items-center gap-2 rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-1.5 text-xs text-[#57534E] transition hover:border-[#15803D]/50 hover:text-[#1C1917] lg:flex"
            >
              <Search size={13} />
              <span>Search ESCO roles…</span>
            </Link>

            <ApiStatus />

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotif((v) => !v)}
                className="relative grid h-9 w-9 place-items-center rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] text-[#57534E] transition hover:border-[#15803D]/50 hover:text-[#1C1917]"
                title="Notifications"
              >
                <Bell size={16} />
              </button>
              {showNotif ? (
                <div className="absolute right-0 top-11 z-30 w-72 rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-xl">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#1C1917]">Notifications</p>
                    <button
                      type="button"
                      onClick={() => setShowNotif(false)}
                      className="text-[11px] text-[#57534E] hover:text-[#1C1917]"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-xs leading-5 text-[#57534E]">
                    No new alerts right now. Evidence verification updates from HOD &amp; Faculty
                    appear inside <strong className="text-[#1C1917]">Skill Verification</strong>.
                  </p>
                </div>
              ) : null}
            </div>

            <Link
              to="/student/profile"
              className="flex items-center gap-2.5 rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] py-1 pl-1 pr-2.5 transition hover:border-[#15803D]/50"
            >
              <div className="grid h-7 w-7 place-items-center rounded-lg bg-[#15803D] text-[11px] font-bold text-white">
                {getInitials(profile?.full_name, profile?.email)}
              </div>
              <div className="hidden text-left sm:block">
                <p className="max-w-[130px] truncate text-xs font-semibold leading-tight text-[#1C1917]">
                  {profile?.full_name || profile?.email || "Student"}
                </p>
                <p className="text-[10px] font-medium text-[#15803D]">
                  {profile?.roll_number ? `Roll ${profile.roll_number}` : "Student"}
                </p>
              </div>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 md:p-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
