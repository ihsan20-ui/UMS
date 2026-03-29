import { useGetAdminDashboard } from "@workspace/api-client-react";
import { AppLayout } from "../../components/layout/AppLayout";
import { StatCard } from "../../components/ui/stat-card";
import { PageLoader } from "../../components/ui/spinner";
import { Users, BookOpen, UserCog, AlertCircle } from "lucide-react";
import { formatDate } from "../../lib/utils";
import { motion } from "framer-motion";
import { Link } from "wouter";

export default function AdminDashboard() {
  const { data, isLoading, error } = useGetAdminDashboard();

  if (isLoading) return <AppLayout title="Admin Dashboard"><PageLoader /></AppLayout>;
  
  if (error || !data) return (
    <AppLayout title="Admin Dashboard">
      <div className="p-6 bg-destructive/10 text-destructive rounded-xl flex items-center gap-3 border border-destructive/20">
        <AlertCircle />
        <div>
          <h3 className="font-bold">Failed to load dashboard</h3>
          <p className="text-sm">Please try refreshing the page.</p>
        </div>
      </div>
    </AppLayout>
  );

  return (
    <AppLayout title="Overview">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <StatCard 
          title="Total Students" 
          value={data.totalStudents} 
          icon={<Users size={24} />} 
          delay={0.1}
        />
        <StatCard 
          title="Active Professors" 
          value={data.totalProfessors} 
          icon={<UserCog size={24} />} 
          delay={0.2}
        />
        <StatCard 
          title="Total Courses" 
          value={data.totalCourses} 
          icon={<BookOpen size={24} />} 
          delay={0.3}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Users */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="p-6 border-b border-border flex justify-between items-center">
            <h3 className="font-display font-bold text-lg">Recently Added Users</h3>
            <Link href="/users" className="text-sm text-primary hover:underline font-medium">View All</Link>
          </div>
          <div className="divide-y border-border">
            {data.recentUsers.length > 0 ? data.recentUsers.map((user) => (
              <div key={user.id} className="p-4 hover:bg-muted/50 transition-colors flex items-center justify-between">
                <div>
                  <p className="font-semibold text-foreground">{user.name}</p>
                  <p className="text-sm text-muted-foreground">{user.email}</p>
                </div>
                <div className="text-right">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                    ${user.role === 'admin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300' : 
                      user.role === 'professor' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' : 
                      'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'}`}
                  >
                    {user.role}
                  </span>
                  <p className="text-xs text-muted-foreground mt-1">{formatDate(user.createdAt)}</p>
                </div>
              </div>
            )) : (
              <div className="p-8 text-center text-muted-foreground">No recent users found.</div>
            )}
          </div>
        </motion.div>

        {/* Recent Courses */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.5 }}
          className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="p-6 border-b border-border flex justify-between items-center">
            <h3 className="font-display font-bold text-lg">Active Courses</h3>
            <Link href="/courses" className="text-sm text-primary hover:underline font-medium">Manage</Link>
          </div>
          <div className="divide-y border-border">
            {data.recentCourses.length > 0 ? data.recentCourses.map((course) => (
              <Link key={course.id} href={`/courses/${course.id}`}>
                <div className="p-4 hover:bg-muted/50 transition-colors flex items-center justify-between cursor-pointer group">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-foreground group-hover:text-primary transition-colors">{course.name}</p>
                      <span className="text-xs bg-secondary px-2 py-0.5 rounded font-mono text-secondary-foreground">{course.code}</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">Prof. {course.professorName || 'Unassigned'}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-foreground">{course.enrolledCount}</p>
                    <p className="text-xs text-muted-foreground">Enrolled</p>
                  </div>
                </div>
              </Link>
            )) : (
              <div className="p-8 text-center text-muted-foreground">No courses found.</div>
            )}
          </div>
        </motion.div>
      </div>
    </AppLayout>
  );
}
