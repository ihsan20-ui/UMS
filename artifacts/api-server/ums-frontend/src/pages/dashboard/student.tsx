import { useGetStudentDashboard } from "@workspace/api-client-react";
import { AppLayout } from "../../components/layout/AppLayout";
import { StatCard } from "../../components/ui/stat-card";
import { PageLoader } from "../../components/ui/spinner";
import { BookOpen, GraduationCap, Percent, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";

export default function StudentDashboard() {
  const { data, isLoading } = useGetStudentDashboard();

  if (isLoading) return <AppLayout title="Student Dashboard"><PageLoader /></AppLayout>;
  if (!data) return null;

  // Calculate overall attendance
  const totalClasses = data.attendanceSummary.reduce((sum, item) => sum + item.total, 0);
  const totalPresent = data.attendanceSummary.reduce((sum, item) => sum + item.present, 0);
  const overallAttendance = totalClasses > 0 ? Math.round((totalPresent / totalClasses) * 100) : 0;

  return (
    <AppLayout title="My Progress">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard 
          title="Enrolled Courses" 
          value={data.enrolledCourses.length} 
          icon={<BookOpen size={24} />} 
        />
        <StatCard 
          title="Recent Grades" 
          value={data.recentGrades.length} 
          icon={<GraduationCap size={24} />} 
          delay={0.1}
        />
        <StatCard 
          title="Overall Attendance" 
          value={`${overallAttendance}%`} 
          icon={<Percent size={24} />} 
          trend={overallAttendance >= 75 ? "Good standing" : "Needs attention"}
          trendUp={overallAttendance >= 75}
          delay={0.2}
        />
        <StatCard 
          title="Credits Earned" 
          value={data.enrolledCourses.reduce((sum, c) => sum + c.credits, 0)} 
          icon={<TrendingUp size={24} />} 
          delay={0.3}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Course Overview */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="p-6 border-b border-border">
            <h3 className="font-display font-bold text-lg">My Courses & Attendance</h3>
          </div>
          <div className="p-6 grid gap-6 sm:grid-cols-2">
            {data.attendanceSummary.length > 0 ? data.attendanceSummary.map((summary) => {
              const chartData = [
                { name: 'Present', value: summary.present, color: '#10b981' },
                { name: 'Absent', value: summary.absent, color: '#ef4444' },
                { name: 'Late', value: summary.late, color: '#f59e0b' },
              ].filter(d => d.value > 0);

              return (
                <div key={summary.courseId} className="bg-muted/30 border border-border rounded-xl p-4 flex items-center gap-4">
                  <div className="w-20 h-20 relative">
                    {chartData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={25}
                            outerRadius={35}
                            paddingAngle={2}
                            dataKey="value"
                            stroke="none"
                          >
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}/>
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="w-full h-full rounded-full border-4 border-muted flex items-center justify-center text-xs text-muted-foreground font-medium">0%</div>
                    )}
                    {chartData.length > 0 && (
                      <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
                        <span className="text-xs font-bold">{Math.round(summary.percentage)}%</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link href={`/courses/${summary.courseId}`}>
                      <h4 className="font-bold text-foreground truncate hover:text-primary transition-colors cursor-pointer">{summary.courseName}</h4>
                    </Link>
                    <div className="flex gap-2 mt-2 text-xs font-medium">
                      <span className="text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">{summary.present} P</span>
                      {summary.absent > 0 && <span className="text-destructive bg-destructive/10 px-1.5 py-0.5 rounded">{summary.absent} A</span>}
                      {summary.late > 0 && <span className="text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">{summary.late} L</span>}
                    </div>
                  </div>
                </div>
              );
            }) : (
              <div className="col-span-full py-8 text-center text-muted-foreground">
                You have no attendance records yet.
              </div>
            )}
          </div>
        </motion.div>

        {/* Recent Grades */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.5 }}
          className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="p-6 border-b border-border">
            <h3 className="font-display font-bold text-lg">Recent Grades</h3>
          </div>
          <div className="divide-y border-border">
            {data.recentGrades.length > 0 ? data.recentGrades.map((grade) => (
              <div key={grade.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-foreground text-sm">{grade.courseName}</p>
                  {grade.remarks && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{grade.remarks}</p>}
                </div>
                <div className="flex flex-col items-end ml-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-lg
                    ${['A', 'A+', 'A-'].includes(grade.grade) ? 'bg-emerald-100 text-emerald-700' :
                      ['B', 'B+', 'B-'].includes(grade.grade) ? 'bg-blue-100 text-blue-700' :
                      ['C', 'C+', 'C-'].includes(grade.grade) ? 'bg-amber-100 text-amber-700' :
                      'bg-destructive/10 text-destructive'}`}
                  >
                    {grade.grade}
                  </div>
                  {grade.score !== null && <span className="text-xs font-medium text-muted-foreground mt-1">{grade.score}/100</span>}
                </div>
              </div>
            )) : (
              <div className="p-8 text-center text-muted-foreground">No grades posted yet.</div>
            )}
          </div>
        </motion.div>
      </div>
    </AppLayout>
  );
}
