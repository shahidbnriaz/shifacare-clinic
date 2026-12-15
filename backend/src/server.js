import app from './app.js';
import { CLINIC } from './config.js';

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`ShifaCare API on http://localhost:${PORT} (clinic date ${CLINIC.today} ${CLINIC.nowTime})`));
