import 'dotenv/config';
import { buildServer } from './index.js';
const app=await buildServer({root:process.env.NAAZ_PROJECT_ROOT??process.cwd(),databasePath:process.env.NAAZ_DATABASE??'.naaz/naaz.sqlite'});
const port=Number(process.env.PORT??4317);const host=process.env.HOST??'127.0.0.1';await app.listen({port,host});
