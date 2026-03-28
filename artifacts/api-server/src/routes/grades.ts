import { Router } from "express";
import { db, gradesTable, coursesTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { authenticate, requireRole, AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(authenticate);

// GET /api/grades  — role-scoped, filterable by ?courseId= &studentId=
router.get("/", async (req: AuthRequest, res) => {
  const user = req.user!;
  const { courseId, studentId } = req.query as { courseId?: string; studentId?: string };
  try {
    let query = db.select({ id: gradesTable.id, courseId: gradesTable.courseId, courseName: coursesTable.name, studentId: gradesTable.studentId, studentName: usersTable.name, grade: gradesTable.grade, score: gradesTable.score, remarks: gradesTable.remarks, createdAt: gradesTable.createdAt, updatedAt: gradesTable.updatedAt }).from(gradesTable).innerJoin(coursesTable, eq(gradesTable.courseId, coursesTable.id)).innerJoin(usersTable, eq(gradesTable.studentId, usersTable.id)).$dynamic();
    if (user.role === "student") query = query.where(eq(gradesTable.studentId, user.id));
    else if (user.role === "professor") query = query.where(eq(coursesTable.professorId, user.id));
    if (courseId) query = query.where(eq(gradesTable.courseId, parseInt(courseId)));
    if (studentId) query = query.where(eq(gradesTable.studentId, parseInt(studentId)));
    res.json(await query);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// POST /api/grades  — upserts by (courseId, studentId)
router.post("/", requireRole("professor", "admin"), async (req: AuthRequest, res) => {
  const { courseId, studentId, grade, score, remarks } = req.body;
  if (!courseId || !studentId || !grade) { res.status(400).json({ error: "Bad Request", message: "courseId, studentId, grade required" }); return; }
  try {
    const [existing] = await db.select().from(gradesTable).where(and(eq(gradesTable.courseId, courseId), eq(gradesTable.studentId, studentId)));
    let record;
    if (existing) {
      [record] = await db.update(gradesTable).set({ grade, score: score?.toString() || null, remarks: remarks || null, updatedAt: new Date() }).where(eq(gradesTable.id, existing.id)).returning();
    } else {
      [record] = await db.insert(gradesTable).values({ courseId, studentId, grade, score: score?.toString() || null, remarks: remarks || null }).returning();
    }
    const [full] = await db.select({ id: gradesTable.id, courseId: gradesTable.courseId, courseName: coursesTable.name, studentId: gradesTable.studentId, studentName: usersTable.name, grade: gradesTable.grade, score: gradesTable.score, remarks: gradesTable.remarks, createdAt: gradesTable.createdAt, updatedAt: gradesTable.updatedAt }).from(gradesTable).innerJoin(coursesTable, eq(gradesTable.courseId, coursesTable.id)).innerJoin(usersTable, eq(gradesTable.studentId, usersTable.id)).where(eq(gradesTable.id, record.id));
    res.json(full);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

export default router;