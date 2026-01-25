import 'dotenv/config';
import express from 'express';
import cors from "cors";

import authRoutes from './routes/auth.routes.js';
import carRoutes from './routes/cars.routes.js'
import priceRanges  from './routes/price.routes.js';
import adminRoutes from './routes/admin.routes.js';
import officerRoutes from './routes/officer.routes.js';
import { initializeParkingRates } from './utils/parkingFee.js';

const app = express();

app.use(cors());
const port = process.env.PORT || 8000;

app.use(express.json());

app.get('/',(req,res) =>{
    return res.json({status: 'server is up and running...'})
});

app.use('/', authRoutes);
app.use('/', carRoutes);
app.use('/', priceRanges);
app.use('/', adminRoutes);
app.use('/', officerRoutes);

// Initialize default parking rates on server startup
initializeParkingRates();

app.listen(port,"0.0.0.0", () => {
    console.log(`Server is running on http://localhost:${port}`);
});