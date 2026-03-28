import { Router } from "express";
import { db, coursesTable, enrollmentsTable, usersTable } from "@workspace/db";
import { eq, count, and } from "drizzle-orm";
import { authenticate, requireRole, AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(authenticate);

async function getCourseWithMeta(courseId: number) {
  const [course] = await db.select().from(coursesTable).where(eq(coursesTable.id, courseId));
  if (!course) return null;
  let professorName: string | null = null;
  if (course.professorId) {
    const [prof] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, course.professorId));
    professorName = prof?.name ?? null;
  }
  const [{ value: enrolledCount }] = await db.select({ value: count() }).from(enrollmentsTable).where(eq(enrollmentsTable.courseId, courseId));
  return { ...course, professorName, enrolledCount: Number(enrolledCount) };
}

// GET /api/courses — role-filtered
router.get("/", async (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    let courseIds: number[];
    if (user.role === "student") {
      courseIds = (await db.select({ courseId: enrollmentsTable.courseId }).from(enrollmentsTable).where(eq(enrollmentsTable.studentId, user.id))).map(e => e.courseId);
    } else if (user.role === "professor") {
      courseIds = (await db.select({ id: coursesTable.id }).from(coursesTable).where(eq(coursesTable.professorId, user.id))).map(c => c.id);
    } else {
      courseIds = (await db.select({ id: coursesTable.id }).from(coursesTable)).map(c => c.id);
    }
    res.json((await Promise.all(courseIds.map(id => getCourseWithMeta(id)))).filter(Boolean));
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// POST /api/courses  (admin only)
router.post("/", requireRole("admin"), async (req: AuthRequest, res) => {
  const { name, code, description, credits, professorId } = req.body;
  if (!name || !code || !credits) { res.status(400).json({ error: "Bad Request", message: "name, code, credits are required" }); return; }
  try {
    const [course] = await db.insert(coursesTable).values({ name, code, description: description || null, credits, professorId: professorId || null }).returning();
    res.status(201).json(await getCourseWithMeta(course.id));
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// GET /api/courses/:id
router.get("/:id", async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    const course = await getCourseWithMeta(id);
    if (!course) { res.status(404).json({ error: "Not Found" }); return; }
    res.json(course);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// PUT /api/courses/:id  (admin only)
router.put("/:id", requireRole("admin"), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const { name, code, description, credits, professorId } = req.body;
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (code !== undefined) updates.code = code;
  if (description !== undefined) updates.description = description;
  if (credits !== undefined) updates.credits = credits;
  if (professorId !== undefined) updates.professorId = professorId;
  try {
    await db.update(coursesTable).set(updates).where(eq(coursesTable.id, id));
    const course = await getCourseWithMeta(id);
    if (!course) { res.status(404).json({ error: "Not Found" }); return; }
    res.json(course);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// DELETE /api/courses/:id  (admin only)
router.delete("/:id", requireRole("admin"), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    const [c] = await db.delete(coursesTable).where(eq(coursesTable.id, id)).returning();
    if (!c) { res.status(404).json({ error: "Not Found" }); return; }
    res.json({ message: "Course deleted successfully" });
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// POST /api/courses/:id/enroll  (admin only)
router.post("/:id/enroll", requireRole("admin"), async (req: AuthRequest, res) => {
  const courseId = parseInt(req.params.id);
  const { studentId } = req.body;
  if (!studentId) { res.status(400).json({ error: "Bad Request", message: "studentId is required" }); return; }
  try {
    const [existing] = await db.select().from(enrollmentsTable).where(and(eq(enrollmentsTable.courseId, courseId), eq(enrollmentsTable.studentId, studentId)));
    if (existing) { res.status(400).json({ error: "Bad Request", message: "Student already enrolled" }); return; }
    await db.insert(enrollmentsTable).values({ courseId, studentId });
    res.json({ message: "Student enrolled successfully" });
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// POST /api/courses/:id/unenroll  (admin only)
router.post("/:id/unenroll", requireRole("admin"), async (req: AuthRequest, res) => {
  const courseId = parseInt(req.params.id);
  const { studentId } = req.body;
  if (!studentId) { res.status(400).json({ error: "Bad Request", message: "studentId is required" }); return; }
  try {
    await db.delete(enrollmentsTable).where(and(eq(enrollmentsTable.courseId, courseId), eq(enrollmentsTable.studentId, studentId)));
    res.json({ message: "Student unenrolled successfully" });
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// GET /api/courses/:id/students
router.get("/:id/students", async (req: AuthRequest, res) => {
  const courseId = parseInt(req.params.id);
  try {
    const students = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role, studentId: usersTable.studentId, department: usersTable.department, createdAt: usersTable.createdAt }).from(enrollmentsTable).innerJoin(usersTable, eq(enrollmentsTable.studentId, usersTable.id)).where(eq(enrollmentsTable.courseId, courseId));
    res.json(students);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// POST /api/courses/:id/assign-professor  (admin only)
router.post("/:id/assign-professor", requireRole("admin"), async (req: AuthRequest, res) => {
  const courseId = parseInt(req.params.id);
  const { professorId } = req.body;
  try {
    await db.update(coursesTable).set({ professorId: professorId || null }).where(eq(coursesTable.id, courseId));
    res.json({ message: "Professor assigned successfully" });
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

export default router;