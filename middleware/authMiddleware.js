// middleware/auth.js
import jwt from "jsonwebtoken";
import 'dotenv/config';

export function verifyToken(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Access denied. No token provided." });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // console.log("✅ Token decoded successfully:", decoded);
    req.user = decoded; // contains { id, email, role }
    next();
  } catch (err) {
    console.error("❌ Token verification failed:", err.message);
    return res.status(403).json({ message: "Invalid token." });
  }
}

export function verifyAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Access forbidden. Admins only." });
  }
  next();
}

// Middleware for read-only access (allows admin, officer, and demo users)
export function verifyReadAccess(req, res, next) {
  const allowedRoles = ["admin", "officer", "demo"];
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ message: "Access forbidden." });
  }
  next();
}

// Middleware to block demo users from write operations
export function blockDemoWrite(req, res, next) {
  if (req.user.role === "demo") {
    return res.status(403).json({ 
      message: "Demo account cannot make changes. Please login with an admin account.",
      requiresLogin: true 
    });
  }
  next();
}

export function verifyOfficer(req, res, next) {
  if (req.user.role !== "officer") {
    return res.status(403).json({ message: "Access forbidden. Parking officers only." });
  }
  next();
}
