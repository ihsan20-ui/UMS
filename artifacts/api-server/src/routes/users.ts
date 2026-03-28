import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { authenticate, requireRole, AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(authenticate);

// GET /api/users  (admin only, optional ?role= filter)
router.get("/", requireRole("admin"), async (req: AuthRequest, res) => {
  const { role } = req.query as { role?: string };
  try {
    const query = db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role, studentId: usersTable.studentId, department: usersTable.department, createdAt: usersTable.createdAt }).from(usersTable);
    const users = role ? await query.where(eq(usersTable.role, role as any)) : await query;
    res.json(users);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// POST /api/users  (admin only — creates student or professor)
router.post("/", requireRole("admin"), async (req: AuthRequest, res) => {
  const { name, email, password, role, studentId, department } = req.body;
  if (!name || !email || !password || !role) { res.status(400).json({ error: "Bad Request", message: "name, email, password, role are required" }); return; }
  if (!["student", "professor"].includes(role)) { res.status(400).json({ error: "Bad Request", message: "Role must be student or professor" }); return; }
  try {
    const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email));
    if (existing) { res.status(400).json({ error: "Bad Request", message: "Email already in use" }); return; }
    const hashed = await bcrypt.hash(password, 10);
    const [user] = await db.insert(usersTable).values({ name, email, password: hashed, role, studentId: studentId || null, department: department || null }).returning({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role, studentId: usersTable.studentId, department: usersTable.department, createdAt: usersTable.createdAt });
    res.status(201).json(user);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// GET /api/users/:id
router.get("/:id", async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  if (req.user!.role !== "admin" && req.user!.id !== id) { res.status(403).json({ error: "Forbidden" }); return; }
  try {
    const [user] = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role, studentId: usersTable.studentId, department: usersTable.department, createdAt: usersTable.createdAt }).from(usersTable).where(eq(usersTable.id, id));
    if (!user) { res.status(404).json({ error: "Not Found" }); return; }
    res.json(user);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// PUT /api/users/:id
router.put("/:id", async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  if (req.user!.role !== "admin" && req.user!.id !== id) { res.status(403).json({ error: "Forbidden" }); return; }
  const { name, email, password, studentId, department } = req.body;
  const updates: Record<string, unknown> = {};
  if (name) updates.name = name;
  if (email) updates.email = email;
  if (password) updates.password = await bcrypt.hash(password, 10);
  if (studentId !== undefined) updates.studentId = studentId;
  if (department !== undefined) updates.department = department;
  try {
    const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, id)).returning({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role, studentId: usersTable.studentId, department: usersTable.department, createdAt: usersTable.createdAt });
    if (!user) { res.status(404).json({ error: "Not Found" }); return; }
    res.json(user);
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

// DELETE /api/users/:id  (admin only)
router.delete("/:id", requireRole("admin"), async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    const [user] = await db.delete(usersTable).where(eq(usersTable.id, id)).returning();
    if (!user) { res.status(404).json({ error: "Not Found" }); return; }
    res.json({ message: "User deleted successfully" });
  } catch (err) { res.status(500).json({ error: "Internal Server Error" }); }
});

export default router;