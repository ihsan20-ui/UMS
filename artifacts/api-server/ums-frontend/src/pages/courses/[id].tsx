import { useState } from "react";
import { useParams } from "wouter";
import {
  useGetCourseById, useGetCourseStudents, useGetAttendance, useGetGrades,
  useEnrollStudent, useAssignProfessor, useGetUsers, useMarkAttendance, useEnterGrade,
  getGetCourseByIdQueryKey, getGetCourseStudentsQueryKey, getGetCoursesQueryKey,
  getGetAttendanceQueryKey, getGetGradesQueryKey,
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageLoader } from "@/components/ui/spinner";
import { Dialog } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { Users, UserPlus, CheckCircle, AlertCircle, Clock, FileEdit, BookOpen } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

export default function CourseDetail() {
  const { id: idStr } = useParams();
  const id = parseInt(idStr || "0");
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"overview" | "students" | "attendance" | "grades">("overview");
  const [isEnrollOpen, setIsEnrollOpen] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split("T")[0]);
  const [gradeModalState, setGradeModalState] = useState<{ isOpen: boolean; studentId: number | null }>({ isOpen: false, studentId: null });

  const { data: course, isLoading: loadingCourse } = useGetCourseById(id);
  const { data: students, isLoading: loadingStudents } = useGetCourseStudents(id, {
    query: { enabled: activeTab === "students" || activeTab === "attendance" || activeTab === "grades" },
  });

  const isStudent = user?.role === "student";
  const isProfessorOrAdmin = user?.role === "admin" || user?.role === "professor";

  const { data: attendanceParams } = useGetAttendance(
    isStudent ? { courseId: id, studentId: user.id } : { courseId: id },
    { query: { enabled: activeTab === "attendance" } }
  );

  const { data: gradesParams } = useGetGrades(
    isStudent ? { courseId: id, studentId: user.id } : { courseId: id },
    { query: { enabled: activeTab === "grades" } }
  );

  const { data: allStudents } = useGetUsers({ role: "student" }, { query: { enabled: isEnrollOpen && user?.role === "admin" } });
  const { data: allProfessors } = useGetUsers({ role: "professor" }, { query: { enabled: isAssignOpen && user?.role === "admin" } });

  const enrollMutation = useEnrollStudent({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCourseStudentsQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetCourseByIdQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetCoursesQueryKey() });
        setIsEnrollOpen(false);
        toast({ title: "Student enrolled successfully" });
      },
      onError: (err: any) => toast({ title: "Enrollment failed", description: err.message, variant: "destructive" }),
    },
  });

  const assignMutation = useAssignProfessor({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCourseByIdQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetCoursesQueryKey() });
        setIsAssignOpen(false);
        toast({ title: "Professor assigned successfully" });
      },
      onError: (err: any) => toast({ title: "Assignment failed", description: err.message, variant: "destructive" }),
    },
  });

  const markAttendanceMutation = useMarkAttendance({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/attendance"] });
        queryClient.invalidateQueries({ queryKey: getGetAttendanceQueryKey({ courseId: id }) });
        queryClient.invalidateQueries({ queryKey: getGetAttendanceQueryKey({ courseId: id, studentId: user?.id }) });
        toast({ title: "Attendance saved" });
      },
      onError: (err: any) => toast({ title: "Failed to save attendance", description: err.message, variant: "destructive" }),
    },
  });

  const enterGradeMutation = useEnterGrade({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/grades"] });
        queryClient.invalidateQueries({ queryKey: getGetGradesQueryKey({ courseId: id }) });
        queryClient.invalidateQueries({ queryKey: getGetGradesQueryKey({ courseId: id, studentId: user?.id }) });
        setGradeModalState({ isOpen: false, studentId: null });
        toast({ title: "Grade saved successfully" });
      },
      onError: (err: any) => toast({ title: "Failed to save grade", description: err.message, variant: "destructive" }),
    },
  });

  const gradeSchema = z.object({
    grade: z.string().min(1),
    score: z.coerce.number().min(0).max(100).optional().nullable(),
    remarks: z.string().optional().nullable(),
  });
  const gradeForm = useForm<z.infer<typeof gradeSchema>>({ resolver: zodResolver(gradeSchema) });

  const handleEnroll = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const studentId = Number(formData.get("studentId"));
    if (studentId) enrollMutation.mutate({ id, data: { studentId } });
  };

  const handleAssign = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const professorId = Number(formData.get("professorId"));
    assignMutation.mutate({ id, data: { professorId } });
  };

  const handleMarkAttendance = (studentId: number, status: "present" | "absent" | "late") => {
    markAttendanceMutation.mutate({ data: { courseId: id, studentId, date: attendanceDate, status } });
  };

  const handleGradeSubmit = (data: z.infer<typeof gradeSchema>) => {
    if (gradeModalState.studentId) {
      enterGradeMutation.mutate({ data: { courseId: id, studentId: gradeModalState.studentId, ...data } });
    }
  };

  if (loadingCourse) return <AppLayout title="Course Details"><PageLoader /></AppLayout>;
  if (!course) return <AppLayout title="Course Not Found"><div>Course not found</div></AppLayout>;

  return (
    <AppLayout title={`Course: ${course.code}`}>
      {/* Course Header */}
      <div className="bg-card border border-border rounded-2xl p-6 md:p-8 mb-8 shadow-sm">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="bg-primary/10 text-primary px-3 py-1 rounded-lg font-mono font-bold text-sm border border-primary/20">{course.code}</span>
              <span className="text-sm font-medium bg-muted px-2 py-1 rounded-md text-muted-foreground">{course.credits} Credits</span>
            </div>
            <h1 className="text-3xl font-bold text-foreground">{course.name}</h1>
          </div>
          {user?.role === "admin" && (
            <div className="flex gap-3">
              <button onClick={() => setIsAssignOpen(true)} className="px-4 py-2 border border-border hover:bg-muted rounded-xl text-sm font-medium transition-colors">
                Assign Professor
              </button>
            </div>
          )}
        </div>
        <p className="text-muted-foreground max-w-3xl leading-relaxed mb-6">
          {course.description || "No detailed description available for this course."}
        </p>
        <div className="flex items-center gap-6 border-t border-border pt-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-secondary-foreground font-bold">
              {course.professorName ? getInitials(course.professorName) : "?"}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Professor</p>
              <p className="text-sm text-muted-foreground">{course.professorName || "Unassigned"}</p>
            </div>
          </div>
          <div className="h-10 w-px bg-border" />
          <div>
            <p className="text-sm font-medium text-foreground">Enrolled Students</p>
            <p className="text-sm text-muted-foreground">{course.enrolledCount}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border mb-6 overflow-x-auto">
        {(["overview", "students", "attendance", "grades"] as const).map((tab) => {
          if (isStudent && tab === "students") return null;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-3 font-medium text-sm capitalize whitespace-nowrap border-b-2 transition-colors
                ${activeTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"}`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="bg-card border border-border rounded-2xl min-h-[400px] shadow-sm">

        {activeTab === "overview" && (
          <div className="p-8 flex items-center justify-center text-muted-foreground flex-col">
            <BookOpen size={48} className="mb-4 opacity-20" />
            <p>Select a tab above to view more details.</p>
          </div>
        )}

        {activeTab === "students" && isProfessorOrAdmin && (
          <div>
            <div className="p-6 border-b border-border flex justify-between items-center bg-muted/10">
              <h3 className="font-bold text-lg">Enrolled Roster</h3>
              {user?.role === "admin" && (
                <button onClick={() => setIsEnrollOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90">
                  <UserPlus size={16} /> Enroll Student
                </button>
              )}
            </div>
            {loadingStudents ? <div className="p-8"><PageLoader /></div> : (
              <div className="divide-y border-border">
                {students?.length ? students.map((s) => (
                  <div key={s.id} className="p-4 flex items-center justify-between hover:bg-muted/30">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                        {getInitials(s.name)}
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{s.name}</p>
                        <p className="text-xs text-muted-foreground">{s.email}</p>
                      </div>
                    </div>
                    {s.studentId && <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{s.studentId}</span>}
                  </div>
                )) : <p className="p-8 text-center text-muted-foreground">No students enrolled yet.</p>}
              </div>
            )}
          </div>
        )}

        {activeTab === "attendance" && (
          <div className="p-6">
            {isProfessorOrAdmin && (
              <div className="flex flex-col sm:flex-row gap-4 mb-6 items-start sm:items-center bg-muted/20 p-4 rounded-xl border border-border">
                <label className="font-medium text-sm">Select Date:</label>
                <input type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} className="px-3 py-2 border rounded-lg bg-background" />
              </div>
            )}
            <div className="border border-border rounded-xl overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted text-muted-foreground font-medium">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    {isStudent && <th className="px-4 py-3">Date</th>}
                    <th className="px-4 py-3">Status</th>
                    {isProfessorOrAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isProfessorOrAdmin && students?.map((student) => {
                    const existing = attendanceParams?.find((a) => a.studentId === student.id && a.date === attendanceDate);
                    return (
                      <tr key={student.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">{student.name}</td>
                        <td className="px-4 py-3">
                          {existing ? (
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium capitalize
                              ${existing.status === "present" ? "bg-emerald-100 text-emerald-800" : existing.status === "absent" ? "bg-destructive/10 text-destructive" : "bg-amber-100 text-amber-800"}`}>
                              {existing.status}
                            </span>
                          ) : <span className="text-muted-foreground text-xs italic">Not marked</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex bg-muted p-1 rounded-lg">
                            <button onClick={() => handleMarkAttendance(student.id, "present")} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${existing?.status === "present" ? "bg-emerald-500 text-white shadow-sm" : "hover:bg-background"}`}>Present</button>
                            <button onClick={() => handleMarkAttendance(student.id, "late")} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${existing?.status === "late" ? "bg-amber-500 text-white shadow-sm" : "hover:bg-background"}`}>Late</button>
                            <button onClick={() => handleMarkAttendance(student.id, "absent")} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${existing?.status === "absent" ? "bg-destructive text-white shadow-sm" : "hover:bg-background"}`}>Absent</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {isStudent && attendanceParams?.map((record) => (
                    <tr key={record.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">{record.studentName}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(record.date)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium capitalize
                          ${record.status === "present" ? "bg-emerald-100 text-emerald-800" : record.status === "absent" ? "bg-destructive/10 text-destructive" : "bg-amber-100 text-amber-800"}`}>
                          {record.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {isStudent && attendanceParams?.length === 0 && (
                    <tr><td colSpan={3} className="p-8 text-center text-muted-foreground">No attendance records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "grades" && (
          <div className="p-6">
            <div className="border border-border rounded-xl overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted text-muted-foreground font-medium">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Grade</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Remarks</th>
                    {isProfessorOrAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {isProfessorOrAdmin && students?.map((student) => {
                    const gradeRecord = gradesParams?.find((g) => g.studentId === student.id);
                    return (
                      <tr key={student.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">{student.name}</td>
                        <td className="px-4 py-3">
                          {gradeRecord ? <span className="font-bold text-lg">{gradeRecord.grade}</span> : <span className="text-muted-foreground text-xs italic">-</span>}
                        </td>
                        <td className="px-4 py-3">{gradeRecord?.score ?? "-"}</td>
                        <td className="px-4 py-3 text-muted-foreground truncate max-w-[200px]">{gradeRecord?.remarks || "-"}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => { gradeForm.reset(gradeRecord || { grade: "", score: null, remarks: "" }); setGradeModalState({ isOpen: true, studentId: student.id }); }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary rounded-md hover:bg-primary hover:text-white transition-colors text-xs font-medium"
                          >
                            <FileEdit size={14} /> {gradeRecord ? "Edit" : "Enter"} Grade
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {isStudent && gradesParams?.map((record) => (
                    <tr key={record.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">{record.studentName}</td>
                      <td className="px-4 py-3 font-bold text-lg text-primary">{record.grade}</td>
                      <td className="px-4 py-3">{record.score ?? "-"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{record.remarks || "-"}</td>
                    </tr>
                  ))}
                  {isStudent && gradesParams?.length === 0 && (
                    <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No grades posted yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Admin: Enroll Student Modal */}
      <Dialog isOpen={isEnrollOpen} onClose={() => setIsEnrollOpen(false)} title="Enroll Student">
        <form onSubmit={handleEnroll} className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Select Student</label>
            <select name="studentId" className="w-full p-3 border rounded-xl bg-background" required>
              <option value="">-- Choose student --</option>
              {allStudents?.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
            </select>
          </div>
          <div className="pt-4 flex justify-end gap-3 border-t">
            <button type="submit" disabled={enrollMutation.isPending} className="px-6 py-2 bg-primary text-white rounded-xl font-medium">
              {enrollMutation.isPending ? "Enrolling..." : "Enroll"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* Admin: Assign Professor Modal */}
      <Dialog isOpen={isAssignOpen} onClose={() => setIsAssignOpen(false)} title="Assign Professor">
        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Select Professor</label>
            <select name="professorId" className="w-full p-3 border rounded-xl bg-background" required>
              <option value="">-- Choose professor --</option>
              {allProfessors?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="pt-4 flex justify-end gap-3 border-t">
            <button type="submit" disabled={assignMutation.isPending} className="px-6 py-2 bg-primary text-white rounded-xl font-medium">
              {assignMutation.isPending ? "Assigning..." : "Assign"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* Professor/Admin: Grade Entry Modal */}
      <Dialog isOpen={gradeModalState.isOpen} onClose={() => setGradeModalState({ isOpen: false, studentId: null })} title="Enter Grade">
        <form onSubmit={gradeForm.handleSubmit(handleGradeSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Letter Grade</label>
              <select {...gradeForm.register("grade")} className="w-full p-3 border rounded-xl bg-background" required>
                <option value="">Select...</option>
                {["A+","A","A-","B+","B","B-","C+","C","C-","D","F"].map(g => <option key={g} value={g}>{g}</option>)}
              </select>
              {gradeForm.formState.errors.grade && <p className="text-xs text-destructive">{gradeForm.formState.errors.grade.message}</p>}
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Score (0–100) <span className="text-muted-foreground font-normal">Optional</span></label>
              <input type="number" {...gradeForm.register("score")} className="w-full p-3 border rounded-xl bg-background" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Remarks <span className="text-muted-foreground font-normal">Optional</span></label>
            <textarea {...gradeForm.register("remarks")} rows={2} className="w-full p-3 border rounded-xl bg-background" />
          </div>
          <div className="pt-4 flex justify-end gap-3 border-t">
            <button type="submit" disabled={enterGradeMutation.isPending} className="px-6 py-2 bg-primary text-white rounded-xl font-medium">
              {enterGradeMutation.isPending ? "Saving..." : "Save Grade"}
            </button>
          </div>
        </form>
      </Dialog>
    </AppLayout>
  );
}

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
}