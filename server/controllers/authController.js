import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../config/db.js';

const JWT_SECRET = 'super-secret-jwt-key'; // In production, move to .env

export const signup = (req, res) => {
  const { email, password, role } = req.body;
  if (!email || !password || !role) return res.status(400).json({ error: 'Email, password, and role required' });

  const hash = bcrypt.hashSync(password, 10);
  db.run(`INSERT INTO users (email, password, role) VALUES (?, ?, ?)`, [email, hash, role], function(err) {
    if (err) return res.status(400).json({ error: 'Email already exists' });
    
    const token = jwt.sign({ id: this.lastID, email, role }, JWT_SECRET);
    res.json({ token, user: { id: this.lastID, email, role } });
  });
};

export const login = (req, res) => {
  const { email, password } = req.body;
  db.get(`SELECT * FROM users WHERE email = ?`, [email], (err, user) => {
    if (err || !user) return res.status(400).json({ error: 'Invalid credentials' });
    
    const match = bcrypt.compareSync(password, user.password);
    if (!match) return res.status(400).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET);
    res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
  });
};
