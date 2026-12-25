import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronDown,
  Github,
  Home,
  LogOut,
  Network,
  Search,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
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
  { to: "/", label: "Overview", icon: Home, end: true },
  { to: "/skills", label: "Skill Gap", icon: Network },
  { to: "/roadmap", label: "AI Roadmap", icon: BookOpen },
  { to: "/assessments", label: "Assessments", icon: Award },
  { to: "/#market-fit", label: "Market Fit", icon: ChartNoAxesCombined },
];

const facultyNav = [
  { to: "/faculty", label: "Class", icon: ChartNoAxesCombined, end: true },
  { to: "/roles", label: "Roles", icon: BriefcaseBusiness },
];

function isNavItemActive(label: string, isActive: boolean, hash: string) {
  if (label === "Market Fit") return isActive && hash === "#market-fit";
  if (label === "Overview") return isActive && hash !== "#market-fit";
  return isActive;
}

function Shell() {
  const { user, logoutUser, roles, activeRoleId, setActiveRoleId } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();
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
    .map((part) => part[0].toUpperCase())
    .join("");
  const pageTitle =
    location.pathname === "/skills"
      ? "Skill Gap"
      : location.pathname === "/roadmap"
        ? "AI Roadmap"
        : location.pathname === "/assessments"
          ? "Assessments"
          : location.pathname === "/faculty"
            ? "Class"
            : location.pathname === "/roles"
              ? "Roles"
              : location.hash === "#market-fit"
                ? "Market Fit"
                : "Overview";

  const handleLogout = () => {
    setProfileOpen(false);
    logoutUser();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 lg:pl-[240px]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col border-r border-slate-200 bg-white lg:flex">
        <button
          type="button"
          onClick={() => navigate(user.role === "faculty" ? "/faculty" : "/")}
          className="flex h-[76px] items-center gap-3 border-b border-slate-100 px-6 text-left"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white">
            <BrandMark className="h-5 w-7" color="#FFFFFF" />
          </span>
          <span className="text-[15px] font-bold tracking-tight text-slate-900">
            Dnyan<span className="text-blue-600">Setu</span>
          </span>
        </button>

        <div className="px-4 pt-7">
          <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Workspace</p>
          <nav className="space-y-1">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={label}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${
                    isNavItemActive(label, isActive, location.hash)
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`
                }
              >
                {({ isActive }) => {
                  const active = isNavItemActive(label, isActive, location.hash);
                  return (
                    <>
                      <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                      <span className="flex-1">{label}</span>
                      {active && <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />}
                    </>
                  );
                }}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-auto border-t border-slate-100 p-4">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
              {initials || "U"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-slate-800">{user.name || "Alex Chen"}</span>
              <span className="mt-0.5 block text-[10px] text-slate-500">
                {user.role === "faculty" ? "Faculty Edition" : "Student Edition"}
              </span>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex min-h-[72px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 xl:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-600 text-white lg:hidden">
                <BrandMark className="h-5 w-7" color="#FFFFFF" />
              </span>
              <div className="min-w-0">
                <p className="hidden truncate text-[11px] font-medium text-slate-400 sm:block">
                  DnyanSetu <span className="mx-1.5">/</span>
                  <span className="text-slate-600">{pageTitle}</span>
                </p>
                <div className="sm:hidden">
                  <p className="truncate text-sm font-semibold text-slate-900">DnyanSetu</p>
                  <p className="truncate text-[10px] font-medium text-slate-500">{pageTitle}</p>
                </div>
              </div>
            </div>

            <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
              {user.role === "student" && (
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 sm:w-[280px] sm:flex-none">
                  <Search size={14} className="shrink-0 text-slate-400" />
                  <span className="hidden shrink-0 text-[11px] font-medium text-slate-500 md:inline">Target Role</span>
                  <select
                    value={activeRoleId}
                    onChange={(event) => setActiveRoleId(event.target.value)}
                    className="min-w-0 flex-1 truncate bg-transparent text-xs font-semibold text-slate-800 outline-none"
                    aria-label="Target Role"
                  >
                    {roles.length === 0 ? (
                      <option value={activeRoleId}>Full-Stack Software Engineer</option>
                    ) : (
                      roles.map((role) => (
                        <option key={role.id} value={role.id}>
                          {role.title === "Full-Stack Developer" ? "Full-Stack Software Engineer" : role.title}
                        </option>
                      ))
                    )}
                  </select>
                </label>
              )}

              {user.role === "student" && (
                <button
                  type="button"
                  onClick={() => navigate("/skills")}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:px-4"
                >
                  <Github size={15} />
                  <span className="hidden sm:inline">Sync GitHub &amp; Resume</span>
                  <span className="sm:hidden">Sync</span>
                </button>
              )}

              <div className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  title="Account"
                >
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                    {initials || "U"}
                  </span>
                  <span className="hidden max-w-[100px] truncate lg:inline">{user.name}</span>
                  <ChevronDown size={13} className="text-slate-400" />
                </button>
                {profileOpen && (
                  <>
                    <button
                      type="button"
                      aria-label="Close account menu"
                      className="fixed inset-0 z-10 cursor-default"
                      onClick={() => setProfileOpen(false)}
                    />
                    <div className="absolute right-0 z-20 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                      <div className="border-b border-slate-100 px-2 pb-2">
                        <p className="truncate text-xs font-semibold text-slate-800">{user.name}</p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">{user.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut size={14} /> Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
          <nav className="mobile-nav-scroll flex gap-1.5 overflow-x-auto px-4 pb-3 lg:hidden">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={label}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                    isNavItemActive(label, isActive, location.hash)
                      ? "bg-blue-50 text-blue-700"
                      : "bg-slate-50 text-slate-500"
                  }`
                }
              >
                <Icon size={13} />
                {label}
              </NavLink>
            ))}
          </nav>
        </header>

        <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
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
