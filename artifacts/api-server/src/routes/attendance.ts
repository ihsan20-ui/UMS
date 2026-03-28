import { Router } from "express";
import { db, attendanceTable, coursesTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { authenticate, requireRole, AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(authenticate);

// GET /api/attendance  — role-scoped, filterable by ?courseId= &studentId=
router.get("/", async (req: AuthRequest, res) => {
  const user = req.user!;
  const { courseId, studentId } = req.query as { courseId?: string; studentId?: string };
  try {
    let query = db.select({ id: attendanceTable.id, courseId: attendanceTable.courseId, courseName: coursesTable.name, studentId: attendanceTable.studentId, studentName: usersTable.name, date: attendanceTable.date, status: attendanceTable.status, createdAt: attendanceTable.createdAt }).from(attendanceTable).innerJoin(coursesTable, eq(attendanceTable.courseId, coursesTable.id)).innerJoin(usersTable, eq(attendanceTable.studentId, usersTable.id)).$dynamic();
    if (user.role === "student") query = query.where(eq(attendanceTable.studentId, user.id));
    else if (user.role === "professor") query = query.where(eq(coursesTable.professorId, user.id));
    if (courseId) query = query.where(eq(attendanceTable.courseId, parseInt(courseId)));
    if (studentId) query = query.where(eq(attendanceTable.studentId, parseInt(studentId)));
    res.json(await query);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// POST /api/attendance  — upserts by (courseId, studentId, date)
router.post("/", requireRole("professor", "admin"), async (req: AuthRequest, res) => {
  const { courseId, studentId, date, status } = req.body;
  if (!courseId || !studentId || !date || !status) { res.status(400).json({ error: "Bad Request", message: "courseId, studentId, date, status required" }); return; }
  if (!["present", "absent", "late"].includes(status)) { res.status(400).json({ error: "Bad Request", message: "status must be present, absent, or late" }); return; }
  try {
    const [existing] = await db.select().from(attendanceTable).where(and(eq(attendanceTable.courseId, courseId), eq(attendanceTable.studentId, studentId), eq(attendanceTable.date, date)));
    let record;
    if (existing) {
      [record] = await db.update(attendanceTable).set({ status }).where(eq(attendanceTable.id, existing.id)).returning();
    } else {
      [record] = await db.insert(attendanceTable).values({ courseId, studentId, date, status }).returning();
    }
    const [full] = await db.select({ id: attendanceTable.id, courseId: attendanceTable.courseId, courseName: coursesTable.name, studentId: attendanceTable.studentId, studentName: usersTable.name, date: attendanceTable.date, status: attendanceTable.status, createdAt: attendanceTable.createdAt }).from(attendanceTable).innerJoin(coursesTable, eq(attendanceTable.courseId, coursesTable.id)).innerJoin(usersTable, eq(attendanceTable.studentId, usersTable.id)).where(eq(attendanceTable.id, record.id));
    res.json(full);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

export default router;