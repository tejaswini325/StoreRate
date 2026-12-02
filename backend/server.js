import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { body, validationResult } from "express-validator";
import pool from "./db.js";
import { authenticate, allowRoles } from "./middleware.js";
import { validName, validPassword, validEmail, validAddress } from "./validators.js";

dotenv.config();
const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

const errorIfInvalid = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ message: errors.array()[0].msg });
    return true;
  }
  return false;
};

app.get("/", (req, res) => res.json({ message: "Store Rating API is running" }));

// Public registration is always for normal users.
// Public registration for normal users and store owners.
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { name, email, address, password, role } = req.body;
    
    // Validate name
    if (!validName(name)) {
      return res.status(400).json({
        message: "Name must be 20–60 characters."
      });
    }

    // Validate email
    if (!validEmail(email)) {
      return res.status(400).json({
        message: "Enter a valid email."
      });
    }

    // Validate address
    if (!validAddress(address)) {
      return res.status(400).json({
        message: "Address is required and must be at most 400 characters."
      });
    }

    // Validate password
    if (!validPassword(password)) {
      return res.status(400).json({
        message: "Password must be 8–16 characters with an uppercase letter and a special character."
      });
    }

    // Only allow normal users and store owners to register publicly.
    if (!["NORMAL_USER", "STORE_OWNER"].includes(role)) {
      return res.status(400).json({
        message: "Please select a valid account type."
      });
    }

    const hash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, email, address, password, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, address, role`,
      [
        name.trim(),
        email.trim().toLowerCase(),
        address.trim(),
        hash,
        role
      ]
    );

    res.status(201).json({
      message: "Account created successfully. Please log in.",
      user: result.rows[0]
    });

  } catch (e) {
    console.error("Signup error:", e);

    if (e.code === "23505") {
      return res.status(409).json({
        message: "Email is already registered."
      });
    }

    res.status(500).json({
      message: "Could not create account."
    });
  }
});
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await pool.query("SELECT * FROM users WHERE email=$1", [(email || "").toLowerCase()]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password || "", user.password))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }
    const token = jwt.sign(
      { id: user.id, role: user.role, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, address: user.address, role: user.role }
    });
  } catch {
    res.status(500).json({ message: "Login failed." });
  }
});

app.put("/api/auth/password", authenticate, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!validPassword(newPassword)) return res.status(400).json({ message: "New password must be 8–16 characters with an uppercase letter and a special character." });
  const result = await pool.query("SELECT password FROM users WHERE id=$1", [req.user.id]);
  if (!result.rows[0] || !(await bcrypt.compare(currentPassword || "", result.rows[0].password))) {
    return res.status(400).json({ message: "Current password is incorrect." });
  }
  const hash = await bcrypt.hash(newPassword, 10);
  await pool.query("UPDATE users SET password=$1 WHERE id=$2", [hash, req.user.id]);
  res.json({ message: "Password updated successfully." });
});

// Admin summary
app.get("/api/admin/dashboard", authenticate, allowRoles("SYSTEM_ADMIN"), async (req, res) => {
  const result = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM users)::int AS users,
      (SELECT COUNT(*) FROM stores)::int AS stores,
      (SELECT COUNT(*) FROM ratings)::int AS ratings
  `);
  res.json(result.rows[0]);
});

// Admin: list users, optional search and sorting.
app.get("/api/admin/users", authenticate, allowRoles("SYSTEM_ADMIN"), async (req, res) => {
  const { search = "", role = "", sort = "name", direction = "ASC" } = req.query;
  const allowedSort = ["name", "email", "address", "role"];
  const sortBy = allowedSort.includes(sort) ? sort : "name";
  const dir = direction.toUpperCase() === "DESC" ? "DESC" : "ASC";
  const result = await pool.query(
    `SELECT id,name,email,address,role FROM users
     WHERE (name ILIKE $1 OR email ILIKE $1 OR address ILIKE $1)
     AND ($2 = '' OR role = $2)
     ORDER BY ${sortBy} ${dir}`,
    [`%${search}%`, role]
  );
  res.json(result.rows);
});

app.post("/api/admin/users", authenticate, allowRoles("SYSTEM_ADMIN"), async (req, res) => {
  const { name, email, address, password, role } = req.body;
  if (!validName(name) || !validEmail(email) || !validAddress(address) || !validPassword(password)) {
    return res.status(400).json({ message: "Check name, email, address and password requirements." });
  }
  if (!["NORMAL_USER", "SYSTEM_ADMIN", "STORE_OWNER"].includes(role)) {
    return res.status(400).json({ message: "Invalid role." });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users(name,email,address,password,role) VALUES($1,$2,$3,$4,$5)
       RETURNING id,name,email,address,role`,
      [name.trim(), email.toLowerCase(), address.trim(), hash, role]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "Email already exists." });
    res.status(500).json({ message: "Could not add user." });
  }
});

app.get("/api/admin/stores", authenticate, allowRoles("SYSTEM_ADMIN"), async (req, res) => {
  const { search = "", sort = "name", direction = "ASC" } = req.query;
  const allowedSort = ["name", "email", "address"];
  const sortBy = allowedSort.includes(sort) ? sort : "name";
  const dir = direction.toUpperCase() === "DESC" ? "DESC" : "ASC";
  const result = await pool.query(
    `SELECT s.id,s.name,s.email,s.address,
      COALESCE(ROUND(AVG(r.rating)::numeric,2),0) AS average_rating
     FROM stores s LEFT JOIN ratings r ON r.store_id=s.id
     WHERE s.name ILIKE $1 OR s.email ILIKE $1 OR s.address ILIKE $1
     GROUP BY s.id ORDER BY ${sortBy} ${dir}`,
    [`%${search}%`]
  );
  res.json(result.rows);
});

app.post("/api/admin/stores", authenticate, allowRoles("SYSTEM_ADMIN"), async (req, res) => {
  const { name, email, address, ownerId } = req.body;
  if (!name?.trim() || !validEmail(email) || !validAddress(address)) {
    return res.status(400).json({ message: "Store name, valid email and address are required." });
  }
  try {
    if (ownerId) {
      const owner = await pool.query("SELECT id FROM users WHERE id=$1 AND role='STORE_OWNER'", [ownerId]);
      if (!owner.rows.length) return res.status(400).json({ message: "Select a valid store-owner account." });
    }
    const result = await pool.query(
      `INSERT INTO stores(name,email,address,owner_id) VALUES($1,$2,$3,$4) RETURNING *`,
      [name.trim(), email.toLowerCase(), address.trim(), ownerId || null]
    );
    res.status(201).json(result.rows[0]);
  } catch {
    res.status(500).json({ message: "Could not add store." });
  }
});

app.get("/api/admin/users/:id", authenticate, allowRoles("SYSTEM_ADMIN"), async (req, res) => {
  const result = await pool.query(
    `SELECT u.id,u.name,u.email,u.address,u.role,
      CASE WHEN u.role='STORE_OWNER' THEN
        (SELECT COALESCE(ROUND(AVG(r.rating)::numeric,2),0)
         FROM stores s LEFT JOIN ratings r ON r.store_id=s.id WHERE s.owner_id=u.id)
      ELSE NULL END AS average_rating
     FROM users u WHERE u.id=$1`,
    [req.params.id]
  );
  if (!result.rows.length) return res.status(404).json({ message: "User not found." });
  res.json(result.rows[0]);
});

// Public-to-authenticated store directory.
app.get("/api/stores", authenticate, allowRoles("NORMAL_USER"), async (req, res) => {
  const search = req.query.search || "";
  const result = await pool.query(
    `SELECT s.id,s.name,s.address,
      COALESCE(ROUND(AVG(r.rating)::numeric,2),0) AS average_rating,
      mine.rating AS my_rating
     FROM stores s
     LEFT JOIN ratings r ON r.store_id=s.id
     LEFT JOIN ratings mine ON mine.store_id=s.id AND mine.user_id=$2
     WHERE s.name ILIKE $1 OR s.address ILIKE $1
     GROUP BY s.id,mine.rating ORDER BY s.name ASC`,
    [`%${search}%`, req.user.id]
  );
  res.json(result.rows);
});

app.post("/api/ratings", authenticate, allowRoles("NORMAL_USER"), async (req, res) => {
  const rating = Number(req.body.rating);
  const storeId = Number(req.body.storeId);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: "Rating must be a whole number from 1 to 5." });
  }
  if (!Number.isInteger(storeId)) return res.status(400).json({ message: "Invalid store." });
  try {
    const result = await pool.query(
      `INSERT INTO ratings(user_id,store_id,rating) VALUES($1,$2,$3)
       ON CONFLICT(user_id,store_id)
       DO UPDATE SET rating=EXCLUDED.rating, updated_at=CURRENT_TIMESTAMP
       RETURNING *`,
      [req.user.id, storeId, rating]
    );
    res.json({ message: "Rating saved.", rating: result.rows[0] });
  } catch {
    res.status(500).json({ message: "Could not save rating. Check that the store exists." });
  }
});

app.get("/api/owner/dashboard", authenticate, allowRoles("STORE_OWNER"), async (req, res) => {
  const result = await pool.query(
    `SELECT s.id,s.name,
      COALESCE(ROUND(AVG(r.rating)::numeric,2),0) AS average_rating,
      COUNT(r.id)::int AS total_ratings
     FROM stores s LEFT JOIN ratings r ON r.store_id=s.id
     WHERE s.owner_id=$1 GROUP BY s.id ORDER BY s.name`,
    [req.user.id]
  );
  res.json(result.rows);
});

app.get("/api/owner/ratings", authenticate, allowRoles("STORE_OWNER"), async (req, res) => {
  const result = await pool.query(
    `SELECT s.name AS store_name,u.name AS user_name,u.email,r.rating,r.updated_at
     FROM ratings r
     JOIN stores s ON s.id=r.store_id
     JOIN users u ON u.id=r.user_id
     WHERE s.owner_id=$1 ORDER BY r.updated_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "Unexpected server error." });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Server running at http://localhost:${port}`));
