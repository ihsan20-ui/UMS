import { useAuth } from "../../hooks/use-auth";
import AdminDashboard from "./admin";
import ProfessorDashboard from "./professor";
import StudentDashboard from "./student";
import { PageLoader } from "../../components/ui/spinner";

export default function DashboardRouter() {
  const { user, isLoading } = useAuth();

  if (isLoading || !user) {
    return <div className="min-h-screen flex items-center justify-center"><PageLoader /></div>;
  }

  switch (user.role) {
    case "admin":     return <AdminDashboard />;
    case "professor": return <ProfessorDashboard />;
    case "student":   return <StudentDashboard />;
    default:          return <div>Invalid Role</div>;
  }
}