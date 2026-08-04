import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import obstacleRoutes from './routes/obstacleRoutes.js';

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api', authRoutes);
app.use('/api/obstacles', obstacleRoutes);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
