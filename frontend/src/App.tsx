import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import StudentLayout from "./layouts/StudentLayout";
import FacultyLayout from "./layouts/FacultyLayout";
import StudentDashboardPage from "./pages/student/StudentDashboardPage";
import StudentSkillsPage from "./pages/student/StudentSkillsPage";
import StudentRolesPage from "./pages/student/StudentRolesPage";
import StudentRoadmapPage from "./pages/student/StudentRoadmapPage";
import StudentAssessmentsPage from "./pages/student/StudentAssessmentsPage";
import StudentProfilePage from "./pages/student/StudentProfilePage";
import FacultyDashboardPage from "./pages/faculty/FacultyDashboardPage";
import FacultyStudentsPage from "./pages/faculty/FacultyStudentsPage";
import FacultyEvidencePage from "./pages/faculty/FacultyEvidencePage";
import FacultyCatalogPage from "./pages/faculty/FacultyCatalogPage";
import EscoGapDashboardPage from "./pages/EscoGapDashboardPage";

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center gap-2.5 bg-[#FAF9F6] text-sm text-[#57534E]">
      <LoaderCircle size={18} className="animate-spin text-[#15803D]" />
      Loading DnyanSetu AI…
    </div>
  );
}

function HomeGate() {
  const { session, loading, isFacultyRole } = useAuth();
  if (loading) return <LoadingScreen />;
  if (session) return <Navigate to={isFacultyRole ? "/faculty" : "/student"} replace />;
  return <LandingPage />;
}

function RequireStudent({ children }: { children: ReactNode }) {
  const { session, loading, isFacultyRole } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!session) return <Navigate to="/login/student" replace />;
  if (isFacultyRole) return <Navigate to="/faculty" replace />;
  return <>{children}</>;
}

function RequireFaculty({ children }: { children: ReactNode }) {
  const { session, loading, isFacultyRole } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!session) return <Navigate to="/login/faculty" replace />;
  if (!isFacultyRole) return <Navigate to="/student" replace />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { session, loading, isFacultyRole } = useAuth();
  if (loading) return <LoadingScreen />;
  if (session) return <Navigate to={isFacultyRole ? "/faculty" : "/student"} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<HomeGate />} />
        <Route path="/landing" element={<LandingPage />} />

        <Route
          path="/login"
          element={
            <PublicOnly>
              <LoginPage key="student-default" initialPortal="student" />
            </PublicOnly>
          }
        />
        <Route
          path="/login/student"
          element={
            <PublicOnly>
              <LoginPage key="student-default" initialPortal="student" />
            </PublicOnly>
          }
        />
        <Route
          path="/login/faculty"
          element={
            <PublicOnly>
              <LoginPage key="faculty" initialPortal="faculty" />
            </PublicOnly>
          }
        />

        {/* Student Portal */}
        <Route
          path="/student"
          element={
            <RequireStudent>
              <StudentLayout />
            </RequireStudent>
          }
        >
          <Route index element={<StudentDashboardPage />} />
          <Route path="esco" element={<EscoGapDashboardPage mode="student" />} />
          <Route path="skills" element={<StudentSkillsPage />} />
          <Route path="roles" element={<StudentRolesPage />} />
          <Route path="roadmap" element={<StudentRoadmapPage />} />
          <Route path="assessments" element={<StudentAssessmentsPage />} />
          <Route path="profile" element={<StudentProfilePage />} />
        </Route>

        {/* HOD & Faculty Portal */}
        <Route
          path="/faculty"
          element={
            <RequireFaculty>
              <FacultyLayout />
            </RequireFaculty>
          }
        >
          <Route index element={<FacultyDashboardPage />} />
          <Route path="esco" element={<EscoGapDashboardPage mode="faculty" />} />
          <Route path="students" element={<FacultyStudentsPage />} />
          <Route path="evidence" element={<FacultyEvidencePage />} />
          <Route path="catalog" element={<FacultyCatalogPage />} />
        </Route>

        <Route path="*" element={<HomeGate />} />
      </Routes>
    </AuthProvider>
  );
}
