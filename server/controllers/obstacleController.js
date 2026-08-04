import db from '../config/db.js';

export const getObstacles = (req, res) => {
  const now = Date.now();
  db.all(`SELECT * FROM obstacles WHERE expiresAt > ?`, [now], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(rows);
  });
};

export const getMyObstacles = (req, res) => {
  const now = Date.now();
  db.all(
    `SELECT * FROM obstacles WHERE userId = ? AND expiresAt > ? ORDER BY createdAt DESC`,
    [req.user.id, now],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.json(rows);
    }
  );
};

export const createObstacle = (req, res) => {
  const { id, type, severity, lat, lng, radius, createdAt, expiresAt } = req.body;
  
  db.run(`
    INSERT INTO obstacles (id, type, severity, lat, lng, radius, createdAt, expiresAt, userId)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [id, type, severity, lat, lng, radius, createdAt, expiresAt, req.user.id], function(err) {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ success: true });
  });
};

export const updateObstacle = (req, res) => {
  const { type, severity } = req.body;
  if (!type || !severity) return res.status(400).json({ error: 'Type and severity required' });

  db.run(
    `UPDATE obstacles SET type = ?, severity = ? WHERE id = ? AND userId = ?`,
    [type, severity, req.params.id, req.user.id],
    function(err) {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (this.changes === 0) return res.status(403).json({ error: 'Not authorized or not found' });
      res.json({ success: true });
    }
  );
};

export const deleteObstacle = (req, res) => {
  db.run(`DELETE FROM obstacles WHERE id = ? AND userId = ?`, [req.params.id, req.user.id], function(err) {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (this.changes === 0) return res.status(403).json({ error: 'Not authorized or not found' });
    res.json({ success: true });
  });
};
