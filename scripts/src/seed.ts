import {
  db,
  usersTable,
  coursesTable,
  enrollmentsTable,
  attendanceTable,
  gradesTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import bcrypt from "bcryptjs";

// ─── helpers ────────────────────────────────────────────────────────────────

async function hashPw(pw: string) {
  return bcrypt.hash(pw, 10);
}

/** Upsert a user by email; returns the row id. */
async function upsertUser(data: {
  name: string;
  email: string;
  password: string;
  role: "admin" | "professor" | "student";
  studentId?: string;
  department?: string;
}) {
  const [existing] = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.email, data.email));

  if (existing) {
    console.log(`  ↳ user already exists: ${data.email}`);
    return existing.id;
  }

  const [row] = await db
    .insert(usersTable)
    .values({ ...data, password: await hashPw(data.password) })
    .returning({ id: usersTable.id });

  console.log(`  ✓ created ${data.role}: ${data.email}`);
  return row.id;
}

/** Upsert a course by code; returns the row id. */
async function upsertCourse(data: {
  name: string;
  code: string;
  description?: string;
  credits: number;
  professorId?: number | null;
}) {
  const [existing] = await db
    .select({ id: coursesTable.id })
    .from(coursesTable)
    .where(eq(coursesTable.code, data.code));

  if (existing) {
    await db
      .update(coursesTable)
      .set({ professorId: data.professorId ?? null })
      .where(eq(coursesTable.id, existing.id));
    console.log(`  ↳ course already exists: ${data.code}`);
    return existing.id;
  }

  const [row] = await db
    .insert(coursesTable)
    .values({ ...data, professorId: data.professorId ?? null })
    .returning({ id: coursesTable.id });

  console.log(`  ✓ created course: ${data.code} — ${data.name}`);
  return row.id;
}

/** Enroll a student in a course (idempotent). */
async function enroll(courseId: number, studentId: number) {
  const [existing] = await db
    .select({ id: enrollmentsTable.id })
    .from(enrollmentsTable)
    .where(
      and(
        eq(enrollmentsTable.courseId, courseId),
        eq(enrollmentsTable.studentId, studentId),
      ),
    );

  if (!existing) {
    await db.insert(enrollmentsTable).values({ courseId, studentId });
  }
}

/** Upsert an attendance record. */
async function markAttendance(
  courseId: number,
  studentId: number,
  date: string,
  status: "present" | "absent" | "late",
) {
  const [existing] = await db
    .select({ id: attendanceTable.id })
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.courseId, courseId),
        eq(attendanceTable.studentId, studentId),
        eq(attendanceTable.date, date),
      ),
    );

  if (existing) {
    await db
      .update(attendanceTable)
      .set({ status })
      .where(eq(attendanceTable.id, existing.id));
  } else {
    await db
      .insert(attendanceTable)
      .values({ courseId, studentId, date, status });
  }
}

/** Upsert a grade record. */
async function setGrade(
  courseId: number,
  studentId: number,
  grade: string,
  score: number,
  remarks: string,
) {
  const [existing] = await db
    .select({ id: gradesTable.id })
    .from(gradesTable)
    .where(
      and(
        eq(gradesTable.courseId, courseId),
        eq(gradesTable.studentId, studentId),
      ),
    );

  if (existing) {
    await db
      .update(gradesTable)
      .set({ grade, score: score.toString(), remarks, updatedAt: new Date() })
      .where(eq(gradesTable.id, existing.id));
  } else {
    await db
      .insert(gradesTable)
      .values({ courseId, studentId, grade, score: score.toString(), remarks });
  }
}

// ─── seed data ──────────────────────────────────────────────────────────────

async function seed() {
  console.log("\n🌱  Seeding Nexus UMS database...\n");

  // ── 1. Admin ────────────────────────────────────────────────────────────
  console.log("── Admins");
  await upsertUser({
    name: "System Admin",
    email: "admin@university.edu",
    password: "admin123",
    role: "admin",
  });

  // ── 2. Professors ───────────────────────────────────────────────────────
  console.log("\n── Professors");
  const profIds = {
    alice: await upsertUser({
      name: "Dr. Alice Carter",
      email: "alice.carter@university.edu",
      password: "prof123",
      role: "professor",
      department: "Computer Science",
    }),
    bob: await upsertUser({
      name: "Prof. Bob Nguyen",
      email: "bob.nguyen@university.edu",
      password: "prof123",
      role: "professor",
      department: "Mathematics",
    }),
    clara: await upsertUser({
      name: "Dr. Clara Osei",
      email: "clara.osei@university.edu",
      password: "prof123",
      role: "professor",
      department: "Physics",
    }),
    david: await upsertUser({
      name: "Prof. David Romero",
      email: "david.romero@university.edu",
      password: "prof123",
      role: "professor",
      department: "Business Administration",
    }),
  };

  // ── 3. Students ─────────────────────────────────────────────────────────
  console.log("\n── Students");
  const stuIds = {
    emma: await upsertUser({
      name: "Emma Johnson",
      email: "emma.johnson@student.edu",
      password: "student123",
      role: "student",
      studentId: "STU-001",
      department: "Computer Science",
    }),
    liam: await upsertUser({
      name: "Liam Patel",
      email: "liam.patel@student.edu",
      password: "student123",
      role: "student",
      studentId: "STU-002",
      department: "Computer Science",
    }),
    sophia: await upsertUser({
      name: "Sophia Chen",
      email: "sophia.chen@student.edu",
      password: "student123",
      role: "student",
      studentId: "STU-003",
      department: "Mathematics",
    }),
    james: await upsertUser({
      name: "James Okafor",
      email: "james.okafor@student.edu",
      password: "student123",
      role: "student",
      studentId: "STU-004",
      department: "Physics",
    }),
    mia: await upsertUser({
      name: "Mia Williams",
      email: "mia.williams@student.edu",
      password: "student123",
      role: "student",
      studentId: "STU-005",
      department: "Business Administration",
    }),
    noah: await upsertUser({
      name: "Noah Adeyemi",
      email: "noah.adeyemi@student.edu",
      password: "student123",
      role: "student",
      studentId: "STU-006",
      department: "Computer Science",
    }),
    ava: await upsertUser({
      name: "Ava Martinez",
      email: "ava.martinez@student.edu",
      password: "student123",
      role: "student",
      studentId: "STU-007",
      department: "Mathematics",
    }),
    ethan: await upsertUser({
      name: "Ethan Brown",
      email: "ethan.brown@student.edu",
      password: "student123",
      role: "student",
      studentId: "STU-008",
      department: "Physics",
    }),
  };

  // ── 4. Courses ──────────────────────────────────────────────────────────
  console.log("\n── Courses");
  const courseIds = {
    cs101: await upsertCourse({
      name: "Introduction to Computer Science",
      code: "CS101",
      description:
        "Foundational concepts in computing: algorithms, data structures, and problem-solving using Python.",
      credits: 3,
      professorId: profIds.alice,
    }),
    cs301: await upsertCourse({
      name: "Data Structures & Algorithms",
      code: "CS301",
      description:
        "In-depth study of arrays, linked lists, trees, graphs, sorting algorithms, and complexity analysis.",
      credits: 4,
      professorId: profIds.alice,
    }),
    math201: await upsertCourse({
      name: "Calculus II",
      code: "MATH201",
      description:
        "Integration techniques, sequences and series, polar coordinates, and applications of integrals.",
      credits: 4,
      professorId: profIds.bob,
    }),
    math301: await upsertCourse({
      name: "Linear Algebra",
      code: "MATH301",
      description:
        "Vectors, matrices, eigenvalues, linear transformations, and applications in science and engineering.",
      credits: 3,
      professorId: profIds.bob,
    }),
    phys101: await upsertCourse({
      name: "Physics I — Mechanics",
      code: "PHYS101",
      description:
        "Newton's laws, kinematics, energy, momentum, rotational motion, and gravitation.",
      credits: 4,
      professorId: profIds.clara,
    }),
    phys201: await upsertCourse({
      name: "Electromagnetism",
      code: "PHYS201",
      description:
        "Electrostatics, magnetism, Maxwell's equations, electromagnetic waves, and circuits.",
      credits: 4,
      professorId: profIds.clara,
    }),
    biz101: await upsertCourse({
      name: "Business Fundamentals",
      code: "BIZ101",
      description:
        "Overview of business operations, marketing, finance, and management in modern organizations.",
      credits: 3,
      professorId: profIds.david,
    }),
    biz301: await upsertCourse({
      name: "Financial Accounting",
      code: "BIZ301",
      description:
        "Double-entry bookkeeping, financial statements, assets, liabilities, and GAAP principles.",
      credits: 3,
      professorId: profIds.david,
    }),
  };

  // ── 5. Enrollments ──────────────────────────────────────────────────────
  console.log("\n── Enrollments");

  // CS students
  for (const stuId of [stuIds.emma, stuIds.liam, stuIds.noah]) {
    await enroll(courseIds.cs101, stuId);
    await enroll(courseIds.cs301, stuId);
    await enroll(courseIds.math201, stuId);
  }

  // Math students
  for (const stuId of [stuIds.sophia, stuIds.ava]) {
    await enroll(courseIds.math201, stuId);
    await enroll(courseIds.math301, stuId);
    await enroll(courseIds.phys101, stuId);
  }

  // Physics students
  for (const stuId of [stuIds.james, stuIds.ethan]) {
    await enroll(courseIds.phys101, stuId);
    await enroll(courseIds.phys201, stuId);
    await enroll(courseIds.math301, stuId);
  }

  // Business student
  await enroll(courseIds.biz101, stuIds.mia);
  await enroll(courseIds.biz301, stuIds.mia);
  await enroll(courseIds.cs101, stuIds.mia);

  // Cross-department extras
  await enroll(courseIds.biz101, stuIds.emma);
  await enroll(courseIds.phys101, stuIds.liam);

  console.log("  ✓ enrollments created");

  // ── 6. Attendance ───────────────────────────────────────────────────────
  console.log("\n── Attendance records");

  // Dates for the last 4 weeks (Mon/Wed/Fri)
  const classDates: string[] = [];
  const today = new Date("2026-03-27");
  for (let week = 4; week >= 1; week--) {
    for (const dayOffset of [0, 2, 4]) {
      const d = new Date(today);
      d.setDate(today.getDate() - week * 7 + dayOffset);
      classDates.push(d.toISOString().split("T")[0]);
    }
  }

  // Helper: weighted random status
  function attendanceStatus(presentWeight = 0.75): "present" | "absent" | "late" {
    const r = Math.random();
    if (r < presentWeight) return "present";
    if (r < presentWeight + 0.15) return "late";
    return "absent";
  }

  // CS101
  for (const stuId of [stuIds.emma, stuIds.liam, stuIds.noah, stuIds.mia]) {
    for (const date of classDates) {
      await markAttendance(
        courseIds.cs101,
        stuId,
        date,
        stuId === stuIds.emma ? "present" : attendanceStatus(0.8),
      );
    }
  }

  // CS301
  for (const stuId of [stuIds.emma, stuIds.liam, stuIds.noah]) {
    for (const date of classDates) {
      await markAttendance(courseIds.cs301, stuId, date, attendanceStatus(0.85));
    }
  }

  // MATH201
  for (const stuId of [stuIds.emma, stuIds.liam, stuIds.noah, stuIds.sophia, stuIds.ava]) {
    for (const date of classDates) {
      await markAttendance(courseIds.math201, stuId, date, attendanceStatus(0.7));
    }
  }

  // MATH301
  for (const stuId of [stuIds.sophia, stuIds.ava, stuIds.james, stuIds.ethan]) {
    for (const date of classDates) {
      await markAttendance(courseIds.math301, stuId, date, attendanceStatus(0.75));
    }
  }

  // PHYS101
  for (const stuId of [stuIds.sophia, stuIds.ava, stuIds.james, stuIds.ethan, stuIds.liam]) {
    for (const date of classDates) {
      await markAttendance(courseIds.phys101, stuId, date, attendanceStatus(0.78));
    }
  }

  // PHYS201
  for (const stuId of [stuIds.james, stuIds.ethan]) {
    for (const date of classDates) {
      await markAttendance(courseIds.phys201, stuId, date, attendanceStatus(0.82));
    }
  }

  // BIZ101
  for (const stuId of [stuIds.mia, stuIds.emma]) {
    for (const date of classDates) {
      await markAttendance(courseIds.biz101, stuId, date, attendanceStatus(0.9));
    }
  }

  // BIZ301
  for (const date of classDates) {
    await markAttendance(courseIds.biz301, stuIds.mia, date, attendanceStatus(0.88));
  }

  console.log("  ✓ attendance records created");

  // ── 7. Grades ───────────────────────────────────────────────────────────
  console.log("\n── Grades");

  // CS101
  await setGrade(courseIds.cs101, stuIds.emma, "A",  96, "Outstanding performance throughout the semester.");
  await setGrade(courseIds.cs101, stuIds.liam, "B+", 88, "Strong understanding of core concepts.");
  await setGrade(courseIds.cs101, stuIds.noah, "A-", 92, "Excellent work on all assignments.");
  await setGrade(courseIds.cs101, stuIds.mia,  "B",  83, "Good effort, solid grasp of fundamentals.");

  // CS301
  await setGrade(courseIds.cs301, stuIds.emma, "A+", 99, "Near-perfect. Exceptional algorithmic thinking.");
  await setGrade(courseIds.cs301, stuIds.liam, "A-", 91, "Very strong problem-solving skills.");
  await setGrade(courseIds.cs301, stuIds.noah, "B+", 87, "Solid performance, minor gaps in graph theory.");

  // MATH201
  await setGrade(courseIds.math201, stuIds.emma,   "B+", 88, "Good calculus intuition, strong integration work.");
  await setGrade(courseIds.math201, stuIds.liam,   "B",  82, "Consistent effort throughout.");
  await setGrade(courseIds.math201, stuIds.noah,   "B-", 78, "Needs improvement in series convergence tests.");
  await setGrade(courseIds.math201, stuIds.sophia, "A",  94, "Excellent analytical skills.");
  await setGrade(courseIds.math201, stuIds.ava,    "A-", 90, "Strong performance on all tests.");

  // MATH301
  await setGrade(courseIds.math301, stuIds.sophia, "A",  95, "Perfect grasp of linear transformations.");
  await setGrade(courseIds.math301, stuIds.ava,    "A+", 98, "Best in class — exceptional work.");
  await setGrade(courseIds.math301, stuIds.james,  "B+", 86, "Good understanding of eigenvalues.");
  await setGrade(courseIds.math301, stuIds.ethan,  "B",  81, "Solid foundational understanding.");

  // PHYS101
  await setGrade(courseIds.phys101, stuIds.sophia, "A-", 91, "Excellent grasp of Newtonian mechanics.");
  await setGrade(courseIds.phys101, stuIds.ava,    "B+", 87, "Good application of conservation laws.");
  await setGrade(courseIds.phys101, stuIds.james,  "A",  93, "Outstanding performance on lab reports.");
  await setGrade(courseIds.phys101, stuIds.ethan,  "A-", 90, "Strong conceptual understanding.");
  await setGrade(courseIds.phys101, stuIds.liam,   "B",  84, "Steady improvement across the semester.");

  // PHYS201
  await setGrade(courseIds.phys201, stuIds.james,  "B+", 88, "Great work on Maxwell's equations module.");
  await setGrade(courseIds.phys201, stuIds.ethan,  "A-", 92, "Excellent circuit analysis and EM wave work.");

  // BIZ101
  await setGrade(courseIds.biz101, stuIds.mia,   "A",  94, "Natural business acumen and leadership thinking.");
  await setGrade(courseIds.biz101, stuIds.emma,  "B+", 87, "Strong analytical writing, solid case study work.");

  // BIZ301
  await setGrade(courseIds.biz301, stuIds.mia, "A-", 91, "Excellent financial statement analysis.");

  console.log("  ✓ grades created");

  // ── Done ────────────────────────────────────────────────────────────────
  console.log("\n✅  Seed complete!\n");
  console.log("─────────────────────────────────────────────────────");
  console.log("  Admin      : admin@university.edu       / admin123");
  console.log("  Professors : alice.carter@university.edu / prof123");
  console.log("               bob.nguyen@university.edu   / prof123");
  console.log("               clara.osei@university.edu   / prof123");
  console.log("               david.romero@university.edu / prof123");
  console.log("  Students   : emma.johnson@student.edu   / student123");
  console.log("               liam.patel@student.edu     / student123");
  console.log("               sophia.chen@student.edu    / student123");
  console.log("               james.okafor@student.edu   / student123");
  console.log("               mia.williams@student.edu   / student123");
  console.log("               noah.adeyemi@student.edu   / student123");
  console.log("               ava.martinez@student.edu   / student123");
  console.log("               ethan.brown@student.edu    / student123");
  console.log("─────────────────────────────────────────────────────\n");

  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
