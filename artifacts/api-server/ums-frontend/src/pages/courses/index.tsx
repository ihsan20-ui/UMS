import { useState } from "react";
import { Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  useGetCourses, useCreateCourse, useDeleteCourse, useGetUsers,
  useEnrollStudent, useAssignProfessor,
  getGetCoursesQueryKey, getGetCourseByIdQueryKey,
  type CreateCourseRequest,
} from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Dialog } from "@/components/ui/dialog";
import { PageLoader } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/use-auth";
import { BookOpen, Plus, Trash2, Users, UserCog, GraduationCap, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";

const courseSchema = z.object({
  name: z.string().min(3, "Course name is required"),
  code: z.string().min(2, "Course code is required"),
  description: z.string().optional(),
  credits: z.coerce.number().min(1).max(10),
  professorId: z.coerce.number().nullable().optional(),
});

const enrollSchema = z.object({
  studentId: z.coerce.number().min(1, "Select a student"),
});

const assignSchema = z.object({
  professorId: z.coerce.number().nullable().optional(),
});

export default function Courses() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isStudent = user?.role === "student";
  const { data: courses, isLoading } = useGetCourses();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [enrollCourseId, setEnrollCourseId] = useState<number | null>(null);
  const [assignCourseId, setAssignCourseId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: professors } = useGetUsers(
    { role: "professor" },
    { query: { enabled: isAdmin } }
  );
  const { data: students } = useGetUsers(
    { role: "student" },
    { query: { enabled: isAdmin && enrollCourseId !== null } }
  );

  const createMutation = useCreateCourse({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCoursesQueryKey() });
        setIsAddOpen(false);
        toast({ title: "Course created successfully" });
        reset();
      },
      onError: (err: any) => {
        toast({ title: "Error creating course", description: err.message, variant: "destructive" });
      },
    },
  });

  const deleteMutation = useDeleteCourse({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetCoursesQueryKey() });
        toast({ title: "Course deleted" });
      },
    },
  });

  const enrollMutation = useEnrollStudent({
    mutation: {
      onSuccess: () => {
        if (enrollCourseId) {
          queryClient.invalidateQueries({ queryKey: getGetCourseByIdQueryKey(enrollCourseId) });
          queryClient.invalidateQueries({ queryKey: getGetCoursesQueryKey() });
        }
        setEnrollCourseId(null);
        enrollForm.reset();
        toast({ title: "Student enrolled successfully" });
      },
      onError: (err: any) => {
        toast({ title: "Enrollment failed", description: err.message, variant: "destructive" });
      },
    },
  });

  const assignMutation = useAssignProfessor({
    mutation: {
      onSuccess: () => {
        if (assignCourseId) {
          queryClient.invalidateQueries({ queryKey: getGetCourseByIdQueryKey(assignCourseId) });
          queryClient.invalidateQueries({ queryKey: getGetCoursesQueryKey() });
        }
        setAssignCourseId(null);
        assignForm.reset();
        toast({ title: "Professor assigned successfully" });
      },
      onError: (err: any) => {
        toast({ title: "Assignment failed", description: err.message, variant: "destructive" });
      },
    },
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<z.infer<typeof courseSchema>>({
    resolver: zodResolver(courseSchema),
    defaultValues: { credits: 3, professorId: null },
  });

  const enrollForm = useForm<z.infer<typeof enrollSchema>>({
    resolver: zodResolver(enrollSchema),
  });

  const assignForm = useForm<z.infer<typeof assignSchema>>({
    resolver: zodResolver(assignSchema),
  });

  const onSubmit = (data: z.infer<typeof courseSchema>) => {
    createMutation.mutate({ data: { ...data, professorId: data.professorId || null } as CreateCourseRequest });
  };

  const onEnroll = (data: z.infer<typeof enrollSchema>) => {
    if (enrollCourseId) enrollMutation.mutate({ id: enrollCourseId, data: { studentId: data.studentId } });
  };

  const onAssign = (data: z.infer<typeof assignSchema>) => {
    if (assignCourseId) assignMutation.mutate({ id: assignCourseId, data: { professorId: data.professorId ?? null } });
  };

  if (isLoading) return <AppLayout title="Courses"><PageLoader /></AppLayout>;

  return (
    <AppLayout title="Course Catalog">
      <div className="flex justify-between items-center mb-6">
        <p className="text-muted-foreground">
          {isAdmin ? "Create and manage all university courses."
            : isStudent ? "Your currently enrolled courses."
            : "Courses you are assigned to teach."}
        </p>
        {isAdmin && (
          <button
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground font-medium rounded-xl hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus size={18} /> Add Course
          </button>
        )}
      </div>

      {isStudent && (
        <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl p-4 mb-6">
          <Info size={18} className="mt-0.5 shrink-0" />
          <p className="text-sm">
            Course enrollment is managed by the administrator. Contact your admin to be enrolled in a course.
          </p>
        </div>
      )}

      {courses && courses.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-4">
          <BookOpen size={48} className="opacity-20" />
          <p className="text-lg font-medium">No courses found</p>
          {isStudent && <p className="text-sm">You are not enrolled in any courses yet.</p>}
          {isAdmin && (
            <button onClick={() => setIsAddOpen(true)} className="mt-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-medium">
              Create your first course
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {courses?.map((course, i) => (
            <motion.div
              key={course.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.05 }}
              className="bg-card rounded-2xl border border-border shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden group"
            >
              <div className="p-6 flex-1">
                <div className="flex justify-between items-start mb-4">
                  <span className="inline-block px-3 py-1 bg-primary/10 text-primary rounded-lg text-sm font-bold font-mono border border-primary/20">
                    {course.code}
                  </span>
                  {isAdmin && (
                    <button
                      onClick={() => { if (confirm("Delete this course?")) deleteMutation.mutate({ id: course.id }); }}
                      className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <Link href={`/courses/${course.id}`}>
                  <h3 className="font-bold text-xl text-foreground mb-2 hover:text-primary transition-colors cursor-pointer">
                    {course.name}
                  </h3>
                </Link>
                <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                  {course.description || "No description provided."}
                </p>
                <div className="flex items-center gap-2 text-sm">
                  <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center">
                    <UserCog size={12} className="text-secondary-foreground" />
                  </div>
                  <span>
                    {course.professorName
                      ? `Prof. ${course.professorName}`
                      : <span className="text-amber-600 font-medium">Unassigned</span>}
                  </span>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-border bg-muted/20 flex flex-wrap gap-2 justify-between items-center text-sm font-medium">
                <div className="flex items-center gap-3 text-muted-foreground">
                  <span className="flex items-center gap-1"><Users size={14} /> {course.enrolledCount} enrolled</span>
                  <span>{course.credits} credits</span>
                </div>
                {isAdmin && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setAssignCourseId(course.id); assignForm.setValue("professorId", course.professorId ?? null); }}
                      className="flex items-center gap-1 text-xs px-2.5 py-1.5 border border-border rounded-lg hover:bg-muted transition-colors"
                    >
                      <UserCog size={13} /> Assign Prof
                    </button>
                    <button
                      onClick={() => setEnrollCourseId(course.id)}
                      className="flex items-center gap-1 text-xs px-2.5 py-1.5 bg-primary/10 text-primary rounded-lg hover:bg-primary hover:text-white transition-colors font-medium"
                    >
                      <GraduationCap size={13} /> Enroll Student
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Create Course Dialog */}
      <Dialog isOpen={isAddOpen} onClose={() => { setIsAddOpen(false); reset(); }} title="Create New Course">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Course Name</label>
            <input {...register("name")} className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" placeholder="e.g. Introduction to Computer Science" />
            {errors.name && <p className="text-sm text-destructive mt-1">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Course Code</label>
              <input {...register("code")} className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" placeholder="CS101" />
              {errors.code && <p className="text-sm text-destructive mt-1">{errors.code.message}</p>}
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Credits</label>
              <input type="number" {...register("credits")} className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" placeholder="3" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Assign Professor <span className="text-muted-foreground font-normal">(Optional)</span></label>
            <select {...register("professorId")} className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary">
              <option value="">-- Assign later --</option>
              {professors?.map((p) => (
                <option key={p.id} value={p.id}>{p.name}{p.department ? ` — ${p.department}` : ""}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Description <span className="text-muted-foreground font-normal">(Optional)</span></label>
            <textarea {...register("description")} rows={3} className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary" placeholder="Course overview..." />
          </div>
          <div className="pt-4 flex justify-end gap-3 border-t">
            <button type="button" onClick={() => { setIsAddOpen(false); reset(); }} className="px-4 py-2 hover:bg-muted rounded-xl font-medium">Cancel</button>
            <button type="submit" disabled={createMutation.isPending} className="px-6 py-2 bg-primary text-white rounded-xl font-medium shadow-md hover:bg-primary/90 disabled:opacity-50">
              {createMutation.isPending ? "Creating..." : "Create Course"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* Enroll Student Dialog */}
      <Dialog isOpen={enrollCourseId !== null} onClose={() => { setEnrollCourseId(null); enrollForm.reset(); }} title="Enroll Student in Course">
        <form onSubmit={enrollForm.handleSubmit(onEnroll)} className="space-y-4">
          <p className="text-sm text-muted-foreground">Select a student to enroll. Only the admin can manage course enrollment.</p>
          <div>
            <label className="text-sm font-medium mb-1 block">Select Student</label>
            <select {...enrollForm.register("studentId")} className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary">
              <option value="">-- Choose a student --</option>
              {students?.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.email}){s.studentId ? ` — ID: ${s.studentId}` : ""}</option>
              ))}
            </select>
            {enrollForm.formState.errors.studentId && <p className="text-sm text-destructive mt-1">{enrollForm.formState.errors.studentId.message}</p>}
          </div>
          <div className="pt-4 flex justify-end gap-3 border-t">
            <button type="button" onClick={() => { setEnrollCourseId(null); enrollForm.reset(); }} className="px-4 py-2 hover:bg-muted rounded-xl font-medium">Cancel</button>
            <button type="submit" disabled={enrollMutation.isPending} className="px-6 py-2 bg-primary text-white rounded-xl font-medium disabled:opacity-50">
              {enrollMutation.isPending ? "Enrolling..." : "Enroll Student"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* Assign Professor Dialog */}
      <Dialog isOpen={assignCourseId !== null} onClose={() => { setAssignCourseId(null); assignForm.reset(); }} title="Assign Professor to Course">
        <form onSubmit={assignForm.handleSubmit(onAssign)} className="space-y-4">
          <p className="text-sm text-muted-foreground">The professor will be able to manage attendance and grades for this course.</p>
          <div>
            <label className="text-sm font-medium mb-1 block">Select Professor</label>
            <select {...assignForm.register("professorId")} className="w-full p-3 border rounded-xl bg-background focus:outline-none focus:border-primary">
              <option value="">-- Remove professor --</option>
              {professors?.map((p) => (
                <option key={p.id} value={p.id}>{p.name}{p.department ? ` — ${p.department}` : ""}</option>
              ))}
            </select>
          </div>
          <div className="pt-4 flex justify-end gap-3 border-t">
            <button type="button" onClick={() => { setAssignCourseId(null); assignForm.reset(); }} className="px-4 py-2 hover:bg-muted rounded-xl font-medium">Cancel</button>
            <button type="submit" disabled={assignMutation.isPending} className="px-6 py-2 bg-primary text-white rounded-xl font-medium disabled:opacity-50">
              {assignMutation.isPending ? "Assigning..." : "Assign Professor"}
            </button>
          </div>
        </form>
      </Dialog>
    </AppLayout>
  );
}