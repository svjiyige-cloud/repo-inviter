import { neon } from "@neondatabase/serverless";
import { schema, rateSchema } from "../src/lib/team/store";

if (!process.env.TEAM_DATABASE_URL) throw new Error("Missing TEAM_DATABASE_URL");
const db = neon(process.env.TEAM_DATABASE_URL);
db.transaction([db.query(schema), db.query(rateSchema)])
  .then(() => console.log("Invitation tables ready"));
