import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronDown,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Network,
  Repeat,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import ApiStatus from "./components/ApiStatus";
import { AppProvider, useAppContext } from "./lib/AppContext";
import AssessmentsPage from "./pages/AssessmentsPage";
import DashboardPage from "./pages/DashboardPage";
import FacultyPage from "./pages/FacultyPage";
import LoginPage from "./pages/LoginPage";
import RoadmapPage from "./pages/RoadmapPage";
import SkillProfilePage from "./pages/SkillProfilePage";
import TargetRolesPage from "./pages/TargetRolesPage";

const studentNav = [
  { to: "/", label: "Home", icon: LayoutDashboard, end: true },
  { to: "/skills", label: "My Skills", icon: Network },
  { to: "/roles", label: "Job Roles", icon: BriefcaseBusiness },
  { to: "/roadmap", label: "Study Plan", icon: BookOpen },
  { to: "/assessments", label: "Quick Tests", icon: Award },
];

const facultyNav = [
  { to: "/faculty", label: "Class & Syllabus", icon: ChartNoAxesCombined, end: true },
  { to: "/roles", label: "Job Roles", icon: BriefcaseBusiness },
];

function Shell() {
  const { user, logoutUser, quickSwitchRole, roles, activeRoleId, setActiveRoleId } = useAppContext();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) {
    return <LoginPage />;
  }

  const nav = user.role === "faculty" ? facultyNav : studentNav;
  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
  const otherRole = user.role === "faculty" ? "student" : "faculty";

  const handleQuickSwitch = async () => {
    setMenuOpen(false);
    await quickSwitchRole(otherRole);
    navigate(otherRole === "faculty" ? "/faculty" : "/");
  };

  const handleLogout = () => {
    setMenuOpen(false);
    logoutUser();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      <aside className="w-full border-b border-slate-200 bg-white md:min-h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <GraduationCap size={22} />
          </div>
          <div>
            <p className="font-bold leading-tight text-slate-950">DnyanSetu</p>
            <p className="text-xs text-slate-500">
              {user.role === "faculty" ? "Teacher View" : "Student View"}
            </p>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100"
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur md:px-8">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>Target Job:</span>
            <select
              value={activeRoleId}
              onChange={(e) => setActiveRoleId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none"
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

          <div className="flex items-center gap-3">
            <ApiStatus />

            {/* Subtle fast-switch menu tucked into the top-right corner */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
                title="Account & quick switch"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                  {initials || "U"}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline">{user.name}</span>
                <ChevronDown size={13} className="text-slate-400" />
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-xs font-bold text-slate-900">{user.name}</p>
                      <p className="text-[11px] text-slate-500">
                        Signed in as {user.role === "faculty" ? "Teacher" : "Student"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleQuickSwitch}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <Repeat size={14} />
                      Switch to {otherRole === "faculty" ? "Teacher" : "Student"} view
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <LogOut size={14} />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-7xl p-5 md:p-8">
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
                <Route path="/roles" element={<TargetRolesPage />} />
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
