import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronDown,
  Home,
  LogOut,
  Network,
  Plus,
  Search,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import ApiStatus from "./components/ApiStatus";
import BrandMark from "./components/BrandMark";
import { AppProvider, useAppContext } from "./lib/AppContext";
import AssessmentsPage from "./pages/AssessmentsPage";
import DashboardPage from "./pages/DashboardPage";
import FacultyPage from "./pages/FacultyPage";
import LoginPage from "./pages/LoginPage";
import RoadmapPage from "./pages/RoadmapPage";
import SkillProfilePage from "./pages/SkillProfilePage";
import TargetRolesPage from "./pages/TargetRolesPage";

const studentNav = [
  { to: "/", label: "Home", icon: Home, end: true, activeClass: "bg-brand-soft text-brand-deep border-brand-border" },
  { to: "/skills", label: "Skills", icon: Network, activeClass: "bg-brand-plum-soft text-brand-plum-ink border-brand-plum-border" },
  { to: "/roadmap", label: "Plan", icon: BookOpen, activeClass: "bg-brand-warm-soft text-brand-warm-ink border-brand-warm-border" },
  { to: "/assessments", label: "Verify", icon: Award, activeClass: "bg-brand-ok-soft text-brand-ok border-brand-ok-border" },
];

const facultyNav = [
  { to: "/faculty", label: "Class", icon: ChartNoAxesCombined, end: true, activeClass: "bg-brand-soft text-brand-deep border-brand-border" },
  { to: "/roles", label: "Roles", icon: BriefcaseBusiness, activeClass: "bg-brand-warm-soft text-brand-warm-ink border-brand-warm-border" },
];

function Shell() {
  const { user, logoutUser, roles, activeRoleId, setActiveRoleId } = useAppContext();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  const nav = user.role === "faculty" ? facultyNav : studentNav;
  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  const handleLogout = () => {
    setProfileOpen(false);
    logoutUser();
    navigate("/");
  };

  const quickAction = () => {
    navigate(user.role === "faculty" ? "/roles" : "/skills");
  };

  return (
    <div className="flex min-h-screen flex-col bg-brand-canvas text-brand-ink md:flex-row">
      {/* Slim Left Icon Rail Navigation Panel */}
      <aside className="hidden w-[82px] shrink-0 flex-col items-center justify-between border-r border-brand-line bg-white py-5 shadow-sm md:sticky md:top-0 md:flex md:h-screen">
        <div className="flex flex-col items-center gap-5">
          <button
            type="button"
            onClick={() => navigate(user.role === "faculty" ? "/faculty" : "/")}
            title="DnyanSetu"
            className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-white shadow-sm transition hover:bg-brand-hover"
          >
            <BrandMark className="h-5 w-7 text-[#F5EDE1]" />
          </button>

          <button
            type="button"
            onClick={quickAction}
            title={user.role === "faculty" ? "Add Job Posting" : "Add Skills & Proof"}
            className="grid h-10 w-10 place-items-center rounded-full bg-brand-warm text-white shadow-sm transition hover:scale-105 hover:bg-brand-warm-hover"
          >
            <Plus size={19} strokeWidth={2.4} />
          </button>

          <nav className="mt-1 flex flex-col items-center gap-2">
            {nav.map(({ to, label, icon: Icon, end, activeClass }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex w-[62px] flex-col items-center gap-1 rounded-xl border py-2 text-[10.5px] font-bold transition ${
                    isActive
                      ? activeClass
                      : "border-transparent text-brand-muted hover:bg-brand-canvas hover:text-brand-ink"
                  }`
                }
              >
                <Icon size={18} strokeWidth={2} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          title="Sign out"
          className="flex w-[62px] flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] font-bold text-brand-muted transition hover:bg-brand-rose-soft hover:text-brand-rose-ink"
        >
          <LogOut size={17} strokeWidth={2} />
          <span>Exit</span>
        </button>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-x-hidden">
        <div className="flex h-[3.5px] w-full" aria-hidden="true">
          <span className="flex-1 bg-brand" />
          <span className="flex-1 bg-brand-plum" />
          <span className="flex-1 bg-brand-warm" />
        </div>

        {/* Crisp solid-white sticky top bar */}
        <header className="sticky top-0 z-20 flex flex-col gap-2.5 border-b border-brand-line bg-white/95 px-4 py-3 shadow-sm backdrop-blur-md md:flex-row md:items-center md:justify-between md:px-8">
          <div className="flex w-full min-w-0 items-center justify-between gap-3">
            <label className="flex min-w-0 flex-1 max-w-md items-center gap-2.5 rounded-full border border-brand-line bg-brand-canvas px-4 py-2 text-xs text-brand-muted transition focus-within:border-brand focus-within:bg-white">
              <Search size={14} className="shrink-0 text-brand" />
              <span className="hidden shrink-0 font-semibold text-brand-muted sm:inline">Target Role:</span>
              <select
                value={activeRoleId}
                onChange={(e) => setActiveRoleId(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-xs font-bold text-brand-ink focus:outline-none"
              >
                {roles.length === 0 ? (
                  <option value="role-backend">Backend Developer</option>
                ) : (
                  roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))
                )}
              </select>
            </label>

            <div className="flex shrink-0 items-center gap-2.5">
              <div className="hidden sm:block">
                <ApiStatus />
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full border border-brand-line bg-white py-1 pl-1 pr-2.5 text-xs font-semibold text-brand-ink transition hover:border-brand-border"
                  title="Account"
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                      user.role === "faculty"
                        ? "bg-brand-plum-soft text-brand-plum-ink"
                        : "bg-brand-soft text-brand-deep"
                    }`}
                  >
                    {initials || "U"}
                  </span>
                  <span className="hidden max-w-[110px] truncate lg:inline">{user.name}</span>
                  <ChevronDown size={13} className="text-brand-muted" />
                </button>

                {profileOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                    <div className="absolute right-0 z-20 mt-2 w-56 rounded-2xl border border-brand-line bg-white p-1.5 shadow-xl">
                      <div className="border-b border-brand-line px-3 py-2.5">
                        <p className="truncate text-xs font-bold text-brand-ink">{user.name}</p>
                        <p className="truncate text-[11px] text-brand-muted">{user.email}</p>
                        <p
                          className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            user.role === "faculty"
                              ? "bg-brand-plum-soft text-brand-plum-ink"
                              : "bg-brand-soft text-brand-deep"
                          }`}
                        >
                          {user.role === "faculty" ? "Teacher" : "Student"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-brand-rose-ink hover:bg-brand-rose-soft"
                      >
                        <LogOut size={14} />
                        Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <nav className="flex gap-1.5 overflow-x-auto pb-0.5 md:hidden">
            {nav.map(({ to, label, icon: Icon, end, activeClass }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    isActive ? activeClass : "border-brand-line bg-white text-brand-muted"
                  }`
                }
              >
                <Icon size={13} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </header>

        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:px-8 md:py-8">
          <Routes>
            {user.role === "faculty" ? (
              <>
                <Route path="/faculty" element={<FacultyPage />} />
                <Route path="/roles" element={<TargetRolesPage />} />
                <Route path="*" element={<Navigate to="/faculty" replace />} />
              </>
            ) : (
              <>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/skills" element={<SkillProfilePage />} />
                <Route path="/roadmap" element={<RoadmapPage />} />
                <Route path="/assessments" element={<AssessmentsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </>
            )}
          </Routes>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
