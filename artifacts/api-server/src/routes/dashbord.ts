import { Router } from "express";
import { db, usersTable, coursesTable, enrollmentsTable, attendanceTable, gradesTable } from "@workspace/db";
import { eq, count, desc, sql } from "drizzle-orm";
import { authenticate, requireRole, AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(authenticate);

// GET /api/dashboard/admin
router.get("/admin", requireRole("admin"), async (req: AuthRequest, res) => {
  try {
    const [{ students }] = await db.select({ students: count() }).from(usersTable).where(eq(usersTable.role, "student"));
    const [{ professors }] = await db.select({ professors: count() }).from(usersTable).where(eq(usersTable.role, "professor"));
    const [{ courses }] = await db.select({ courses: count() }).from(coursesTable);
    const recentUsers = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role, studentId: usersTable.studentId, department: usersTable.department, createdAt: usersTable.createdAt }).from(usersTable).orderBy(desc(usersTable.createdAt)).limit(5);
    const recentCoursesList = await db.select().from(coursesTable).orderBy(desc(coursesTable.createdAt)).limit(5);
    const recentCourses = await Promise.all(recentCoursesList.map(async (c) => {
      let professorName: string | null = null;
      if (c.professorId) {
        const [prof] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, c.professorId));
        professorName = prof?.name ?? null;
      }
      const [{ value }] = await db.select({ value: count() }).from(enrollmentsTable).where(eq(enrollmentsTable.courseId, c.id));
      return { ...c, professorName, enrolledCount: Number(value) };
    }));
    res.json({ totalStudents: Number(students), totalProfessors: Number(professors), totalCourses: Number(courses), recentUsers, recentCourses });
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// GET /api/dashboard/student
router.get("/student", requireRole("student"), async (req: AuthRequest, res) => {
  const studentId = req.user!.id;
  try {
    const enrollments = await db.select({ courseId: enrollmentsTable.courseId }).from(enrollmentsTable).where(eq(enrollmentsTable.studentId, studentId));
    const courseIds = enrollments.map(e => e.courseId);
    const enrolledCourses = (await Promise.all(courseIds.map(async (courseId) => {
      const [c] = await db.select().from(coursesTable).where(eq(coursesTable.id, courseId));
      if (!c) return null;
      let professorName: string | null = null;
      if (c.professorId) {
        const [prof] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, c.professorId));
        professorName = prof?.name ?? null;
      }
      const [{ value }] = await db.select({ value: count() }).from(enrollmentsTable).where(eq(enrollmentsTable.courseId, courseId));
      return { ...c, professorName, enrolledCount: Number(value) };
    }))).filter(Boolean);
    const recentGrades = await db.select({ id: gradesTable.id, courseId: gradesTable.courseId, courseName: coursesTable.name, studentId: gradesTable.studentId, studentName: usersTable.name, grade: gradesTable.grade, score: gradesTable.score, remarks: gradesTable.remarks, createdAt: gradesTable.createdAt, updatedAt: gradesTable.updatedAt }).from(gradesTable).innerJoin(coursesTable, eq(gradesTable.courseId, coursesTable.id)).innerJoin(usersTable, eq(gradesTable.studentId, usersTable.id)).where(eq(gradesTable.studentId, studentId)).orderBy(desc(gradesTable.updatedAt)).limit(5);
    const attendanceSummary = await Promise.all(courseIds.map(async (courseId) => {
      const [course] = await db.select({ name: coursesTable.name }).from(coursesTable).where(eq(coursesTable.id, courseId));
      const records = await db.select({ status: attendanceTable.status }).from(attendanceTable).where(sql`${attendanceTable.courseId} = ${courseId} AND ${attendanceTable.studentId} = ${studentId}`);
      const present = records.filter(r => r.status === "present").length;
      const absent = records.filter(r => r.status === "absent").length;
      const late = records.filter(r => r.status === "late").length;
      const total = records.length;
      return { courseId, courseName: course?.name || "", present, absent, late, total, percentage: total > 0 ? Math.round(((present + late) / total) * 100) : 0 };
    }));
    res.json({ enrolledCourses, recentGrades, attendanceSummary });
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// GET /api/dashboard/professor
router.get("/professor", requireRole("professor"), async (req: AuthRequest, res) => {
  const professorId = req.user!.id;
  try {
    const teachingCoursesList = await db.select().from(coursesTable).where(eq(coursesTable.professorId, professorId));
    const teachingCourses = await Promise.all(teachingCoursesList.map(async (c) => {
      const [{ value }] = await db.select({ value: count() }).from(enrollmentsTable).where(eq(enrollmentsTable.courseId, c.id));
      const [prof] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, professorId));
      return { ...c, professorName: prof?.name ?? null, enrolledCount: Number(value) };
    }));
    let totalStudents = 0;
    for (const c of teachingCoursesList) {
      const [{ value }] = await db.select({ value: count() }).from(enrollmentsTable).where(eq(enrollmentsTable.courseId, c.id));
      totalStudents += Number(value);
    }
    const recentAttendance = await db.select({ id: attendanceTable.id, courseId: attendanceTable.courseId, courseName: coursesTable.name, studentId: attendanceTable.studentId, studentName: usersTable.name, date: attendanceTable.date, status: attendanceTable.status, createdAt: attendanceTable.createdAt }).from(attendanceTable).innerJoin(coursesTable, eq(attendanceTable.courseId, coursesTable.id)).innerJoin(usersTable, eq(attendanceTable.studentId, usersTable.id)).where(eq(coursesTable.professorId, professorId)).orderBy(desc(attendanceTable.createdAt)).limit(10);
    res.json({ teachingCourses, totalStudents, recentAttendance });
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

export default router;