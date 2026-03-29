import { useGetProfessorDashboard } from "@workspace/api-client-react";
import { AppLayout } from "../../components/layout/AppLayout";
import { StatCard } from "../../components/ui/stat-card";
import { PageLoader } from "../../components/ui/spinner";
import { Users, BookOpen, CheckCircle, Clock } from "lucide-react";
import { formatDate } from "../../lib/utils";
import { motion } from "framer-motion";
import { Link } from "wouter";

export default function ProfessorDashboard() {
  const { data, isLoading } = useGetProfessorDashboard();

  if (isLoading) return <AppLayout title="Professor Dashboard"><PageLoader /></AppLayout>;
  if (!data) return null;

  return (
    <AppLayout title="My Schedule & Overview">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <StatCard 
          title="My Courses" 
          value={data.teachingCourses.length} 
          icon={<BookOpen size={24} />} 
        />
        <StatCard 
          title="Total Students" 
          value={data.totalStudents} 
          icon={<Users size={24} />} 
          delay={0.1}
        />
        <StatCard 
          title="Recent Classes" 
          value={data.recentAttendance.length > 0 ? new Set(data.recentAttendance.map(a => a.date)).size : 0} 
          icon={<Clock size={24} />} 
          delay={0.2}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Classes List */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="p-6 border-b border-border">
            <h3 className="font-display font-bold text-lg">My Teaching Schedule</h3>
          </div>
          <div className="divide-y border-border">
            {data.teachingCourses.length > 0 ? data.teachingCourses.map((course) => (
              <div key={course.id} className="p-6 hover:bg-muted/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded font-mono font-bold">{course.code}</span>
                    <h4 className="font-bold text-lg text-foreground">{course.name}</h4>
                  </div>
                  <p className="text-sm text-muted-foreground flex items-center gap-1">
                    <Users size={14}/> {course.enrolledCount} Students Enrolled
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/courses/${course.id}?tab=attendance`}>
                    <button className="px-4 py-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-lg text-sm font-medium transition-colors">
                      Attendance
                    </button>
                  </Link>
                  <Link href={`/courses/${course.id}?tab=grades`}>
                    <button className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg text-sm font-medium transition-colors shadow-sm">
                      Grades
                    </button>
                  </Link>
                </div>
              </div>
            )) : (
              <div className="p-12 text-center flex flex-col items-center justify-center">
                <BookOpen size={48} className="text-muted-foreground/30 mb-4" />
                <p className="text-lg font-medium text-foreground">No courses assigned</p>
                <p className="text-muted-foreground mt-1">You are not currently assigned to any courses.</p>
              </div>
            )}
          </div>
        </motion.div>

        {/* Recent Activity */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="p-6 border-b border-border">
            <h3 className="font-display font-bold text-lg">Recent Attendance Marks</h3>
          </div>
          <div className="p-4 space-y-4">
            {data.recentAttendance.length > 0 ? data.recentAttendance.slice(0, 5).map((record) => (
              <div key={record.id} className="flex gap-3">
                <div className="mt-0.5">
                  {record.status === 'present' ? <CheckCircle size={16} className="text-emerald-500" /> :
                   record.status === 'absent' ? <AlertCircle size={16} className="text-destructive" /> :
                   <Clock size={16} className="text-amber-500" />}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">
                    <span className="font-semibold">{record.studentName}</span> marked <span className="capitalize">{record.status}</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {record.courseName} • {formatDate(record.date)}
                  </p>
                </div>
              </div>
            )) : (
              <p className="text-center text-sm text-muted-foreground py-4">No recent records.</p>
            )}
          </div>
        </motion.div>
      </div>
    </AppLayout>
  );
}
