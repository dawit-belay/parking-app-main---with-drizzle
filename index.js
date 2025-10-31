import 'dotenv/config';
import express from 'express';
import cors from "cors";

import carRoutes from './routes/cars.routes.js'
import priceRanges  from './routes/price.routes.js';

const app = express();

app.use(cors());
const port = process.env.PORT || 8000;

app.use(express.json());

app.get('/',(req,res) =>{
    return res.json({status: 'server is up and running...'})
});


app.use('/', carRoutes);
app.use('/', priceRanges);

app.listen(port,"0.0.0.0", () => {
    console.log(`Server is running on http://localhost:${port}`);
});